// Configuración del sistema en tiempo de ejecución (se puede editar sin recompilar).
// En HostGator lo genera GitHub Actions al desplegar (variable API_URL del repositorio).
window.__env = {
  // Dirección del servidor Python (sin /api al final). Vacío = mismo origen (ng serve con proxy, Docker con nginx).
  // Ejemplo: "https://api-alertas.uets.edu.ec"
  API_URL: '',
};
