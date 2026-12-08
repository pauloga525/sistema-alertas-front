# Sistema de Alerta Temprana UETS — Frontend

Angular 20 + Angular Material. Backend: [sistema-alertas-back](https://github.com/pauloga525/sistema-alertas-back).

## Desarrollo

```bash
npm install
npm start          # http://localhost:4250 (proxy /api -> http://localhost:8085)
```

La dirección del API se lee en tiempo de ejecución de `public/env.js` (`window.__env.API_URL`).
Vacío = mismo origen (`/api`), que es lo que usan `ng serve` (proxy) y Docker (nginx).

## CI/CD y despliegue en HostGator

El workflow [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml) hace lo mismo que el de
`bingo-system` (consultas.uets.edu.ec):

- **CI** (en cada push y pull request): `npm ci`, formato con Prettier (`npx prettier --check src`) y compilación.
- **CD** (solo al llegar a `main`, o a mano con *Run workflow*): genera `env.js` de producción con la
  dirección del backend y sube el compilado a **https://alertas.uets.edu.ec** por **FTP** con
  FTP-Deploy-Action. Solo se suben los archivos que cambiaron y se borran los que ya no existen.
- **Protección:** antes de subir revisa la carpeta de destino. Si ya contiene otro sitio (un
  `index.html` sin el archivo `alertas-front.txt`), se detiene sin subir nada.

> Se usa FTP sin cifrar porque FTPS falla en el canal de datos del FTP de HostGator
> ("tlsv1 alert decode error"). Use una cuenta FTP exclusiva del sistema, limitada a su carpeta.

### Configuración (una sola vez)

1. **GitHub → repositorio → Settings → Secrets and variables → Actions:**

   | Tipo | Nombre | Valor |
   | --- | --- | --- |
   | Secret | `FTP_SERVER` | Servidor FTP de HostGator (solo el nombre, sin `ftp://`; el mismo que usa bingo-system) |
   | Secret | `FTP_USERNAME` | Cuenta FTP de alertas (`alertas@alertas.uets.edu.ec`) |
   | Secret | `FTP_PASSWORD` | Contraseña de esa cuenta FTP |
   | Variable | `API_URL` | Dirección HTTPS del backend Python, sin `/api` al final (p. ej. `https://api-alertas.uets.edu.ec`). Mientras el backend no exista se puede dejar sin crear: el sitio se publica igual, pero no se podrá iniciar sesión |
   | Variable (opcional) | `FTP_SERVER_DIR` | Carpeta de destino dentro de la cuenta FTP, terminada en `/`. Por defecto `./` |
   | Variable (opcional) | `FRONTEND_BASE_HREF` | `/` por defecto (raíz de alertas.uets.edu.ec) |

   Las contraseñas van en **Secrets**: GitHub las oculta en los registros y nadie puede leerlas después.
2. **Backend:** en su `.env.prod` ponga `CORS_ORIGINS=https://alertas.uets.edu.ec` y reinicie.
   El backend debe estar publicado con **HTTPS** (el navegador no deja que un sitio HTTPS llame a `http://`).
3. **Google Cloud Console:** agregue `https://alertas.uets.edu.ec` en *Orígenes autorizados de JavaScript*.
   El ID de cliente de Google está en `public/env.js` (debe coincidir con `GOOGLE_CLIENT_ID` del backend).
   Si cambia, edítelo ahí o cree la variable `GOOGLE_CLIENT_ID` en GitHub.

En producción el backend solo responde sin sesión en `/api/health` (`{"ok": true}`) y en el login con
Google; todo lo demás, incluido `/api/auth/config`, exige haber iniciado sesión.

El despliegue usa el *environment* `hostgator` de GitHub. Si quiere aprobar cada despliegue a mano,
active *Required reviewers* en Settings → Environments → hostgator.

`public/.htaccess` (va dentro del compilado) hace que las rutas de Angular funcionen al recargar en
Apache, evita que el navegador guarde en caché `index.html` y `env.js`, y permite la ventana de
"Iniciar sesión con Google".

## Docker

`Dockerfile` + `nginx.conf` siguen disponibles para servir el frontend junto al backend (ver
`docker-compose.yml` del proyecto completo).
