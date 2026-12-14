import { useExtendUserSessionMutation } from '@buerokratt-ria/header';
import axios, { AxiosError, AxiosInstance, InternalAxiosRequestConfig } from 'axios';
import { useLayoutEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { redirectToLogin } from '../../util/unauthorized-handler';

const testCookie = 'bearer ' + (localStorage.getItem('token') ?? 'test');

const api = axios.create({
  baseURL: import.meta.env.REACT_APP_BASE_API_PATH,
  headers: {
    Accept: 'application/json',
    'Content-Type': 'application/json',
    'Cache-Control': 'no-cache, no-store, must-revalidate',
  },
  withCredentials: true,
});

const analyticsApi = axios.create({
  baseURL: import.meta.env.REACT_APP_RUUTER_V2_ANALYTICS_API_URL,
  headers: {
    Accept: 'application/json',
    'Content-Type': 'application/json',
    'Cache-Control': 'no-cache, no-store, must-revalidate',
  },
  withCredentials: true,
});

const notificationApiDev = axios.create({
  baseURL: import.meta.env.REACT_APP_NOTIFICATION_NODE_URL,
  headers: {
    Accept: 'application/json',
    'Content-Type': 'application/json',
    'Cache-Control': 'no-cache, no-store, must-revalidate',
  },
  withCredentials: false,
});

const authApi = axios.create({
  baseURL: import.meta.env.REACT_APP_AUTH_BASE_URL,
  headers: {
    Accept: 'application/json',
    'Content-Type': 'application/json',
    'Cache-Control': 'no-cache, no-store, must-revalidate',
  },
  withCredentials: true,
});

const genericApi = axios.create({
  baseURL: import.meta.env.REACT_APP_RUUTER_PRIVATE_API_URL + '/generic/',
  headers: {
    Accept: 'application/json',
    Testcookie: '',
    'Cache-Control': 'no-cache, no-store, must-revalidate',
  },
  withCredentials: false,
});

const ruuterApi = axios.create({
  baseURL: import.meta.env.REACT_APP_RUUTER_PRIVATE_API_URL,
  headers: {
    Accept: 'application/json',
    'Content-Type': 'application/json',
    'Cache-Control': 'no-cache, no-store, must-revalidate',
  },
  withCredentials: true,
});

const AxiosInterceptor = ({ children }) => {
  const { t } = useTranslation();
  const { mutateAsync: extendSession } = useExtendUserSessionMutation();
  const refreshPromise = useRef<Promise<unknown> | null>(null);

  useLayoutEffect(() => {
    const resInterceptor = (response: any) => {
      import.meta.env.DEBUG_ENABLED && console.debug(response);
      return response;
    };

    const errInterceptor = (error: any) => {
      import.meta.env.DEBUG_ENABLED && console.debug(error);
      const message = t('global.notificationErrorMsg');

      return Promise.reject(
        new Error(t(`errors.${error.response?.data?.response}`, { defaultValue: message }) ?? message),
      );
    };

    const handleUnauthorizedResponse = (client: AxiosInstance) => async (error: AxiosError) => {
      const config = error.config as (InternalAxiosRequestConfig & { _sessionRetried?: boolean }) | undefined;
      const responseBody = (error.response?.data as { response?: { code?: string } } | undefined)?.response;
      if (error.response?.status === 401 && responseBody?.code === 'REFRESH' && config && !config._sessionRetried) {
        config._sessionRetried = true;
        if (!refreshPromise.current) {
          refreshPromise.current = extendSession().finally(() => {
            refreshPromise.current = null;
          });
        }
        await refreshPromise.current;
        return client.request(config);
      }

      if (error.response?.status === 401 && responseBody?.code !== 'REFRESH') {
        redirectToLogin();
      }
      return Promise.reject(error);
    };

    const apiAuthInterceptor = api.interceptors.response.use(undefined, handleUnauthorizedResponse(api));
    const analyticsApiAuthInterceptor = analyticsApi.interceptors.response.use(undefined, handleUnauthorizedResponse(analyticsApi));
    const authApiAuthInterceptor = authApi.interceptors.response.use(undefined, handleUnauthorizedResponse(authApi));
    const ruuterApiAuthInterceptor = ruuterApi.interceptors.response.use(undefined, handleUnauthorizedResponse(ruuterApi));
    const apiInterceptor = api.interceptors.response.use(resInterceptor, errInterceptor);
    const analyticsApiInterceptor = analyticsApi.interceptors.response.use(resInterceptor, errInterceptor);
    const authApiInterceptor = authApi.interceptors.response.use(resInterceptor, errInterceptor);
    const genericInterceptor = genericApi.interceptors.response.use(resInterceptor, errInterceptor);
    const ruuterInterceptor = ruuterApi.interceptors.response.use(resInterceptor, errInterceptor);
    const notificationApiDevInterceptor = notificationApiDev.interceptors.response.use(resInterceptor, errInterceptor);

    return () => {
      api.interceptors.response.eject(apiAuthInterceptor);
      api.interceptors.response.eject(apiInterceptor);
      analyticsApi.interceptors.response.eject(analyticsApiAuthInterceptor);
      analyticsApi.interceptors.response.eject(analyticsApiInterceptor);
      authApi.interceptors.response.eject(authApiAuthInterceptor);
      authApi.interceptors.response.eject(authApiInterceptor);
      genericApi.interceptors.response.eject(genericInterceptor);
      ruuterApi.interceptors.response.eject(ruuterApiAuthInterceptor);
      ruuterApi.interceptors.response.eject(ruuterInterceptor);
      notificationApiDev.interceptors.response.eject(notificationApiDevInterceptor);
    };
  }, [t, extendSession]);

  return children;
};

const handleRequestError = (error: AxiosError) => {
  import.meta.env.DEBUG_ENABLED && console.debug(error);
  return Promise.reject(new Error(error.message));
};

api.interceptors.request.use(
  (axiosRequest) => axiosRequest,
  handleRequestError
);

analyticsApi.interceptors.request.use(
  (axiosRequest) => axiosRequest,
  handleRequestError
);

authApi.interceptors.request.use(
  (axiosRequest) => axiosRequest,
  handleRequestError
);

genericApi.interceptors.request.use(
  (config) => {
    config.headers['Testcookie'] = testCookie;
    return config;
  },
  handleRequestError
);

ruuterApi.interceptors.request.use(
  (axiosRequest) => axiosRequest,
  handleRequestError
);

notificationApiDev.interceptors.request.use(
  (axiosRequest) => axiosRequest,
  handleRequestError
);

export { api, analyticsApi, authApi, genericApi, ruuterApi, notificationApiDev, AxiosInterceptor };
