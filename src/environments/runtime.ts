// Dirección del API leída en tiempo de ejecución de public/env.js (window.__env), para poder
// cambiarla en el servidor sin recompilar. Vacío = mismo origen ("/api"): ng serve (proxy) y Docker (nginx).
declare global {
  interface Window {
    __env?: Record<string, string | undefined>;
  }
}

const env = (typeof window !== 'undefined' && window.__env) || {};
const base = (env['API_URL'] || '').trim().replace(/\/+$/, '');

export const runtimeApiUrl = `${base}/api`;

// ID de cliente OAuth de Google (no es secreto: Google lo exige visible en la página de login).
// En producción el login lo toma de aquí, porque /api/auth/config solo responde con sesión iniciada.
export const runtimeGoogleClientId = (env['GOOGLE_CLIENT_ID'] || '').trim();
