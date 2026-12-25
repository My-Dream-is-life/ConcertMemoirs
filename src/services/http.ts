import axios, { AxiosError, AxiosResponse } from 'axios';
import { clearAccessToken, getAccessToken } from '@/lib/token';
import BaseError from './errors/baseError.ts';
import NetworkError from './errors/networkError.ts';
import ServerError from './errors/serverError.ts';
import UnauthorizedError from './errors/unauthorizedError.ts';

const instance = axios.create({
  baseURL: 'https://concert.songcarin.cn',
  timeout: 10000,
});

/** 提取后端 FastAPI 的 detail 文案（字符串或校验错误数组） */
const resolveDetailMessage = (data: unknown): string | undefined => {
  const detail = (data as { detail?: unknown } | undefined)?.detail;

  if (typeof detail === 'string' && detail.trim()) return detail;

  if (Array.isArray(detail)) {
    const messages = detail
      .map((item) => (item as { msg?: unknown })?.msg)
      .filter((msg): msg is string => typeof msg === 'string' && msg.length > 0);
    if (messages.length) return messages.join('；');
  }

  return undefined;
};

const errorHandler = (error: AxiosError) => {
  if (error instanceof BaseError) {
    throw error;
  }

  const { response } = error;

  if (response) {
    const { status } = response;
    const message = resolveDetailMessage(response.data);

    if (status === 401) {
      clearAccessToken();
      throw new UnauthorizedError(message ?? 'Unauthorized');
    }

    if (status >= 500) {
      throw new ServerError(message ?? 'Server error occurs');
    }

    throw new BaseError(message ?? `Request failed (${status})`);
  } else if (error.request) {
    throw new NetworkError();
  } else {
    throw error;
  }
};

// Add a request interceptor
instance.interceptors.request.use(
  (config) => {
    const token = getAccessToken();

    if (token) {
      config.headers.set('Authorization', `Bearer ${token}`);
    } else {
      config.headers.delete('Authorization');
    }

    return config;
  },
  (error: AxiosError) => {
    errorHandler(error);
  }
);

// Add a response interceptor
instance.interceptors.response.use(
  (response: AxiosResponse) => {
    return response;
  },
  (error: AxiosError) => {
    errorHandler(error);
  }
);

export default instance;
