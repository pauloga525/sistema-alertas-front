// Configuración del sistema en tiempo de ejecución (se puede editar sin recompilar).
// En HostGator lo genera GitHub Actions al desplegar (variable API_URL del repositorio).
window.__env = {
  // Dirección del servidor Python (sin /api al final). Vacío = mismo origen (ng serve con proxy, Docker con nginx).
  // Producción: "https://alertas.190-15-143-91.nip.io" (lo pone GitHub Actions al desplegar).
  API_URL: '',
  // ID de cliente OAuth de Google (no es secreto). Debe coincidir con GOOGLE_CLIENT_ID del backend.
  GOOGLE_CLIENT_ID: '579049993014-2kgtu0631odv746rvkav01ivglcgihh7.apps.googleusercontent.com',
};
