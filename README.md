# SaaSCar

Plataforma SaaS para administrar talleres mecánicos y consultar un catálogo técnico de vehículos. Incluye el panel de cada taller, la consola privada del administrador en `/admin`, autenticación, pagos separados para el control del taller y el catálogo, y PostgreSQL con Prisma.

Este repositorio contiene la aplicación. Las landings de talleres viven en repositorios independientes y pueden enlazar al registro o inicio de sesión de SaaSCar.

## Desarrollo

```bash
pnpm install
cp .env.example .env
pnpm db:push
pnpm dev
```

Configura las variables de `.env` para tu entorno. Nunca subas ese archivo. El servidor local usa `http://localhost:3000` por defecto. Consulta [TALLER_OPERACION.md](TALLER_OPERACION.md) para la operación del taller y [docs/CATALOG_IMPORTS.md](docs/CATALOG_IMPORTS.md) para las fuentes e importaciones del catálogo.

La cuenta de administrador se crea con `pnpm admin:create`. El rol `ADMIN` da acceso a `/admin`; las cuentas de talleres entran por `/login` y usan `/panel`. La biblioteca técnica está en `/catalogo` y tiene una suscripción independiente.
