import Cookies from 'js-cookie';

const TOKEN_KEY = 'concert-memoirs-auth-access-token';

export const getAccessToken = () => {
  return Cookies.get(TOKEN_KEY);
};

export const setAccessToken = (val: string) => {
  Cookies.set(TOKEN_KEY, val);
};

export const clearAccessToken = () => {
  Cookies.remove(TOKEN_KEY);
};
