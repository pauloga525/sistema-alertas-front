import { runtimeApiUrl } from './runtime';

// DESARROLLO (ng serve): base de pruebas + selector de usuarios fake (además de Google si está configurado).
export const environment = {
  production: false,
  apiUrl: runtimeApiUrl,
  devLogin: true,
};
