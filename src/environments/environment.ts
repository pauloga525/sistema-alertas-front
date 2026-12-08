import { runtimeApiUrl, runtimeGoogleClientId } from './runtime';

// PRODUCCIÓN (ng build): solo login con Google; el login con usuarios fake no se incluye.
export const environment = {
  production: true,
  apiUrl: runtimeApiUrl,
  googleClientId: runtimeGoogleClientId,
  devLogin: false,
};
