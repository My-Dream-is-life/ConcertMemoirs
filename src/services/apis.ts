import axios from './http';
import { DefaultApi } from './openapis/api.ts';
import { Configuration } from './openapis/configuration.ts';

export const getAuthApi = () => new DefaultApi(new Configuration(), undefined, axios);
