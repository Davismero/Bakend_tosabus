# TosaBus API (backend)

API REST de TosaBus: monolito modular con NestJS, TypeScript estricto y
PostgreSQL. La base del repositorio y el entorno son de **T-01 (RNF-13)**.
Incluye el módulo `companies` de **T-03: modelo de compañías y aislamiento de
datos por compañía** (**RF-38, RF-39 y RF-40**) y el módulo `auth` de **T-04:
registro de usuarios** (**RF-01**) y **T-05: inicio y cierre de sesión con JWT y
roles** (**RF-02**) y el módulo `routes` de **T-06: API de rutas y paradas**
(**RF-05** y **RF-08**), el módulo `schedules` de **T-07: API de horarios y
tarifas** (**RF-07**, **RF-08** y **RF-09**), el módulo `fleet` de **T-10:
API de buses (RF-32)** y **T-11: API de conductores (RF-33)**, el módulo
`trips` de **T-12: programación de viajes (RF-34)** y el módulo `bookings` de
**T-15: reservas y boletos (RF-11)** con la validación de QR de **T-20
(RF-16)** y la **expiración de reservas sin pago de T-16 (RF-12)**.

T-05 emite un access token de 15 minutos y un refresh token de 7 días: la
sesión caduca por inactividad pero se renueva con uso. El `companyId` y el `rol`
de los claims se leen siempre de la fila del usuario en la base de datos; el
cliente nunca los envía (RF-40). Las pantallas por rol se implementan en la app
y el panel en tareas posteriores: aquí se exponen los claims y se protegen los
endpoints en el servidor.

## Módulos completos y documentación adicional (T-41, T-42)

Además de los módulos iniciales, la API incluye:
- `tracking`: envío GPS con consentimiento, Socket.IO en vivo, cálculo ETA (`RF-26`) y flota en vivo (`RF-27`).
- `payments`: puerto `PasarelaPagosPort` con adaptador en modo pruebas, confirmación idempotente, rechazos, comprobante y reembolso (`RF-17` a `RF-22`).
- `notifications`: puerto FCM en modo pruebas, avisos de reserva/pago, novedades y cercanía (`RF-29` a `RF-31`).
- `reports`: reportes de ventas, ocupación y exportación a CSV (Excel) y PDF (`RF-35` a `RF-37`).
- `auth`: recuperación de contraseña (`RF-03`) y consulta/edición de perfil (`RF-04`).

### Datos de ejemplo (T-41) y documentación (T-42)
- **Cargar datos demo:** `npm run db:seed` (`src/config/seed-demo.ts`, idempotente; usa `DEMO_USER_PASSWORD` o `TosaBusDemo2026!`).
- **Swagger (OpenAPI):** disponible en `http://localhost:3000/docs` al iniciar el servidor.
- **Diagrama de base de datos:** [`docs/diagrama-bd.md`](docs/diagrama-bd.md).

## Requisitos

- Node.js 20 o superior (en Docker se usa `node:22-alpine`).
- npm 10 o superior.
- Docker con el plugin Compose (`docker compose`) para el entorno reproducible.
- PostgreSQL 16 (solo si se ejecuta la API fuera de Docker).

En PowerShell de Windows, si el alias `npm.ps1` está bloqueado, usa `npm.cmd`
y `npx.cmd` en lugar de `npm` y `npx`.

## Variables de entorno

Copia el archivo de ejemplo y ajusta los valores:

```bash
cp .env.example .env
```

| Variable | Ejemplo | Descripción |
|---|---|---|
| `NODE_ENV` | `development` | Entorno de ejecución (`development`, `production`, `test`). |
| `PORT` | `3000` | Puerto HTTP de la API. |
| `DATABASE_URL` | `postgresql://tosabus:tosabus@localhost:5432/tosabus` | Cadena de conexión para ejecución local (fuera de Docker). |
| `POSTGRES_DB` | `tosabus` | Nombre de la base de datos del contenedor `db`. |
| `POSTGRES_USER` | `tosabus` | Usuario de PostgreSQL del contenedor `db`. |
| `POSTGRES_PASSWORD` | `tosabus` | Contraseña de ejemplo; reemplazar en entornos reales. |
| `POSTGRES_PORT` | `5432` | Puerto de PostgreSQL publicado en el host. |
| `CORS_ORIGINS` | `http://localhost:5173,http://localhost:3000` | Orígenes permitidos, separados por comas (`*` solo en desarrollo). |
| `JWT_SECRET` | valor largo de ejemplo | Secreto para firmar tokens; obligatorio y de al menos 16 caracteres. |
| `JWT_ACCESS_TTL` | `15m` | Duración del access token (T-05, RF-02). Caduca por inactividad. |
| `JWT_REFRESH_TTL` | `7d` | Duración del refresh token (T-05, RF-02). |
| `DEFAULT_COMPANY_ID` | `00000000-0000-4000-8000-000000000001` | UUID de ejemplo para el registro anónimo y el login público. Debe existir en `companias`. Nunca se toma del cliente (RF-40). |

Las variables se validan al arrancar con Joi (`src/config/env.validation.ts`).
Si falta `JWT_SECRET` o un valor no es válido, el proceso se detiene con un
mensaje claro. Nunca guardes secretos reales ni datos de tarjeta en el
repositorio; `.env` está ignorado por Git y por la imagen Docker.

## Ejecución local

```bash
npm.cmd install
# Solo la base de datos, desde este directorio:
docker compose up -d db
npm.cmd run db:migrate
npm.cmd run start:dev
```

Sin Docker, puedes iniciar PostgreSQL por tu cuenta y usar `DATABASE_URL` del
`.env`. El endpoint de salud no depende de la base de datos, pero los módulos de
negocio sí: aplica las migraciones antes de usarlos.

- API: `http://localhost:3000/api/v1`
- Salud: `GET http://localhost:3000/api/v1/health` → `{ "estado": "ok", "servicio": "tosabus-api" }`
- Swagger: `http://localhost:3000/docs`

## Ejecución con Docker

```bash
# Construye la imagen y levanta PostgreSQL + API
docker compose up -d --build

# Aplica las migraciones 001 a 010 dentro del contenedor (una sola vez)
docker compose exec api node dist/modules/companies/infrastructure/migrate.js

# Ver estado y registros
docker compose ps
docker compose logs -f api

# Detener sin borrar datos
docker compose down
```

El servicio `api` espera a que `db` esté saludable antes de iniciar. Los datos
de PostgreSQL se guardan en el volumen nombrado `tosabus_db_data`, que se
conserva al ejecutar `docker compose down`. Para borrarlos deliberadamente:
`docker compose down -v`.

Si usas `POSTGRES_PASSWORD` con caracteres especiales, codifícalos como URI en
`DATABASE_URL` (o evítalos en despliegues de ejemplo). La cadena dentro de
Docker se arma con el host `db`, no con `localhost`.

## Conexión a PostgreSQL

Con el contenedor en marcha:

```bash
docker compose exec db psql -U tosabus -d tosabus
```

Desde el host: `psql "postgresql://tosabus:tosabus@localhost:5432/tosabus"` con
los valores definidos en `.env`.

## Módulo companies (T-03)

Cubre **RF-38** (alta, administración y desactivación de compañías por el
superadministrador), **RF-39** (configuración propia de tarifas, políticas y
marca) y **RF-40** (aislamiento de datos entre compañías).

### Estructura

```
src/modules/companies/
├── domain/                    # Compañía + reglas puras (sin NestJS ni ORM)
│   ├── compania.entity.ts
│   ├── configuracion-compania.ts
│   └── company.repository.ts  # puerto del repositorio
├── application/               # casos de uso (sin frameworks)
│   ├── crear-compania.use-case.ts
│   ├── desactivar-compania.use-case.ts
│   ├── actualizar-configuracion.use-case.ts
│   ├── obtener-compania.use-case.ts
│   ├── contexto-seguridad.ts
│   └── *.spec.ts              # dobles de prueba en repositorio-memoria.ts
├── adapters/in/               # controlador REST, DTOs y Swagger
│   ├── companies.controller.ts
│   └── dto.ts
├── infrastructure/            # adaptadores de salida
│   ├── database.ts            # puerto Database + adaptador pg (Pool)
│   ├── postgres-company.repository.ts
│   ├── company-context.ts     # JWT -> companyId (CompanyGuard)
│   ├── super-admin.guard.ts
│   ├── tokens.ts              # tokens de inyección de los puertos
│   ├── migrate.ts             # npm run db:migrate
│   └── migrations/001_companias_rls.sql
└── companies.module.ts
```

### Tablas y Row Level Security

La migración `001_companias_rls.sql` crea:

| Tabla | Columnas relevantes | Propósito |
|---|---|---|
| `companias` | `id uuid`, `nombre`, `slug` único, `administrador_id`, `activa bool`, `configuracion jsonb`, `created_at` | Compañías y su configuración (RF-38, RF-39). |
| `ejemplo_tenant` | `id uuid`, `company_id uuid` (FK), `descripcion` | Tabla de ejemplo para demostrar RF-40. |

Ambas tablas tienen `ROW LEVEL SECURITY` y `FORCE ROW LEVEL SECURITY`. Las
políticas usan `current_setting('app.company_id', true)` y
`current_setting('app.es_superadmin', true)`:

- Sin contexto → el usuario de la API no ve ninguna fila.
- Token de la compañía A → ve y modifica solo sus filas.
- Token de superadministrador (`app.es_superadmin = 'true'`) → ve todas.

**Aplicar la migración:**

```bash
# DATABASE_URL se lee del entorno (o del .env si se carga antes)
$env:DATABASE_URL='postgresql://tosabus:tosabus@localhost:5432/tosabus'  # PowerShell
npm.cmd run db:migrate
```

Nota de entorno local: el rol `tosabus` debe tener `CREATE` en el esquema
`public`. En una instalación portable donde `public` pertenece a
`pg_database_owner`, un administrador puede otorgarlo con:
`GRANT CREATE ON SCHEMA public TO tosabus;` (no se hace desde el código).
Los superusuarios de PostgreSQL bypassan RLS: las verificaciones de
aislamiento se hacen con el rol `tosabus`, no con `postgres`.

### Contexto del JWT y aislamiento (RF-40)

`CompanyContext` lee la cabecera `Authorization: Bearer <token>`, verifica la
firma con `JWT_SECRET` y extrae `companyId` y `rol`. Ese `companyId` es la
única fuente para el filtro de base de datos: nunca se lee del body, query ni
params. `PgDatabase.conContexto` abre una transacción y aplica:

```sql
SELECT set_config('app.company_id', $2, true);   -- true = LOCAL a la transacción
SELECT set_config('app.es_superadmin', 'false', true);
```

Los casos de uso vuelven a comprobar `puedeAcceder(contexto, id)` antes de
consultar o modificar, de modo que un token de la compañía A que manipule la
URL para apuntar a la compañía B recibe `403 Forbidden` (RF-40). En paralelo,
RLS bloquea la fila aunque el filtro de aplicación se omitiera.

### Endpoints

| Método | Ruta | Permiso | Descripción |
|---|---|---|---|
| `POST` | `/api/v1/companies` | superadministrador | Alta de compañía con su administrador (RF-38). |
| `PATCH` | `/api/v1/companies/:id/desactivar` | superadministrador | Desactivar compañía (RF-38). |
| `GET` | `/api/v1/companies/:id` | superadministrador o la propia compañía | Consultar compañía (RF-40). |
| `PATCH` | `/api/v1/companies/:id/configuracion` | administrador de esa compañía | Tarifas, políticas y marca (RF-39). |

Los DTOs se validan con `class-validator` (nested validation) y aparecen en
Swagger en `/docs` bajo la etiqueta `companies`.

### Datos de ejemplo

No se cargan datos de ejemplo en la migración: los usados para verificar RLS
son ficticios y se eliminaron después de la prueba. Los datos verosímiles
definitivos llegan en T-41. No hay datos de tarjeta ni credenciales reales.

## Módulo auth (T-04)

Cubre **RF-01**: registro de usuarios con correo y contraseña. Actor: Pasajero.
Prioridad alta. Criterio: con datos válidos el usuario puede iniciar sesión
(verificación diferida a T-05); un correo repetido se rechaza con un mensaje
claro.

### Estructura

```
src/modules/auth/
├── domain/                       # Usuario + reglas puras (sin NestJS, ORM ni bcrypt)
│   ├── usuario.entity.ts
│   └── user.repository.ts        # puerto del repositorio
├── application/                  # casos de uso (sin frameworks)
│   ├── registrar-usuario.use-case.ts
│   ├── password-hasher.ts        # puerto: hash de contraseñas
│   ├── errores-aplicacion.ts     # CorreoYaRegistrado
│   └── repositorio-memoria.ts    # dobles de prueba
├── adapters/in/                  # REST, DTOs, Swagger y política de contexto
│   ├── auth.controller.ts        # POST /auth/register
│   ├── dto.ts
│   └── registro-contexto.ts
├── infrastructure/               # adaptadores de salida
│   ├── bcrypt-hasher.ts          # adaptador de PasswordHasher
│   ├── postgres-user.repository.ts
│   ├── migrations/002_usuarios.sql
│   └── tokens.ts
└── auth.module.ts
```

### Endpoint

| Método | Ruta | Descripción |
|---|---|---|
| `POST` | `/api/v1/auth/register` | Alta de usuario con correo y contraseña (RF-01). |

Cuerpo: `{ "correo": "pasajero@ejemplo.com", "contrasena": "contraseña-segura" }`.
La contraseña mínima es de 8 caracteres y el correo se valida con
`class-validator`. La respuesta **nunca** incluye el hash. Errores: `400` para
datos inválidos y `409` para correo duplicado, con mensajes en español.

**El cuerpo NO acepta `companyId` ni `rol`**: se ignoran. El servidor los toma
del contexto calculado por `CompanyContext` de T-03.

### Política de registro anónimo — riesgo RF-40 (revisar)

Para que un pasajero nuevo pueda registrarse sin tener aún un JWT, hay una
política explícita en `adapters/in/registro-contexto.ts`:

- **Con cabecera `Authorization: Bearer <token>`:** se reutiliza
  `CompanyContext` de T-03. El `companyId` y el `rol` salen del JWT verificado,
  nunca del body. Es el camino seguro y el que debe usarse en producción.
- **Sin cabecera:** se permite el alta con `companyId = DEFAULT_COMPANY_ID`
  (variable de entorno) y rol fijo `pasajero`. Es una **concesión de la demo**
  para poder probar RF-01 antes de T-05.

**Riesgo a evaluar por el revisor:** el registro sin token es una excepción
del principio «companyId siempre del token» de RF-40. Cualquier persona que
conozca el valor por defecto podría crear cuentas en esa compañía (no en otras:
el índice único y RLS limitan el alcance). Mitigaciones ya aplicadas: el valor
se lee solo del entorno del servidor, nunca del cliente; la FK exige que la
compañía exista; RLS y el índice `(company_id, lower(correo))` impiden cruzar
compañías. Recomendación: en cuanto T-05 emita JWT, exigir token para el alta
de usuarios administradores/conductores y valorar si el registro de pasajeros
debe pasar por un endpoint público aparte con su propio tenant. **No se ha
implementado login, JWT de sesión ni cierre de sesión: eso es T-05.**

### Base de datos y migraciones

La migración `002_usuarios.sql` crea `usuarios` con `hash_contraseña`,
`company_id` (FK a `companias`) e índice único `(company_id, lower(correo))`,
además de `ENABLE` + `FORCE ROW LEVEL SECURITY` con política
`company_id = current_setting('app.company_id', true)`. La consulta SQL es
parametrizada y filtra por compañía. No se guardan contraseñas en texto plano
ni datos de tarjeta (RF-22). bcrypt se usa solo en `infrastructure`, nunca en
el dominio.

```bash
# Aplica 001 (T-03) y 002 (T-04) en orden:
$env:DATABASE_URL='postgresql://tosabus:tosabus@localhost:5432/tosabus'  # PowerShell
npm.cmd run db:migrate:all
npm.cmd run db:migrate            # alias equivalente
```

Para probar el registro anónimo necesitas una fila en `companias` cuyo `id`
sea `DEFAULT_COMPANY_ID` (o cambiar la variable). El registro con token usa la
compañía del JWT.

## Módulo auth: sesión JWT (T-05, RF-02)

Cubre **RF-02**: inicio y cierre de sesión con roles. Actor: todos. Prioridad
alta. Criterio: cada rol ve solo las pantallas que le corresponden y la sesión
caduca tras un tiempo de inactividad. Las pantallas por rol corresponden a la
app y al panel (tareas posteriores); en el backend se expone el rol en el token
y se protegen los endpoints.

### Estructura añadida en T-05

```
src/modules/auth/
├── domain/sesion.ts                  # Sesión pura: roles, TTL y expiración
├── application/
│   ├── iniciar-sesion.use-case.ts    # login: bcrypt + emisión de tokens
│   ├── renovar-token.use-case.ts     # refresh: valida, rota y reemite
│   ├── cerrar-sesion.use-case.ts     # logout: revoca el refresh
│   ├── token-issuer.ts               # puerto de emisión/verificación
│   ├── refresh.repository.ts         # puerto del repositorio de refresh
│   ├── sesiones-memoria.ts           # dobles de prueba
│   └── errores-aplicacion.ts         # CredencialesInvalidas, TokenInvalido, RefreshInvalido
├── adapters/in/
│   ├── auth-sesion.controller.ts     # POST /auth/login, /refresh, /logout
│   ├── dto.ts                        # DTOs y respuestas de sesión
│   ├── jwt-auth.guard.ts             # guard JWT real (Bearer access)
│   └── roles.guard.ts                # @Roles(...) + guard de roles
└── infrastructure/
    ├── jwt-token-issuer.ts           # adaptador @nestjs/jwt
    ├── postgres-refresh.repository.ts
    ├── migrations/003_refresh_tokens.sql
    └── tokens.ts                     # TOKEN_ISSUER, REFRESH_REPOSITORY
```

### Endpoints

| Método | Ruta | Permiso | Descripción |
|---|---|---|---|
| `POST` | `/api/v1/auth/login` | público | Correo + contraseña → `{ accessToken, refreshToken, rol, companyId, expiraEn }`. |
| `POST` | `/api/v1/auth/refresh` | público con refresh token | Renueva el access y rota el refresh. |
| `POST` | `/api/v1/auth/logout` | Bearer access | Revoca el refresh de la sesión. |
| `GET` | `/api/v1/auth/perfil-sesion` | cualquier rol autenticado | Devuelve `companyId` y `rol` del token. |

Errores: `401` para credenciales inválidas, token expirado o refresh revocado;
`403` si el rol no está permitido por `@Roles`.

**Claims del JWT:** `sub` (id de usuario), `companyId`, `rol`, `tipo`
(`access` o `refresh`), `jti`, `iat` y `exp`. Un refresh token nunca se acepta
como access y viceversa. El `companyId` del login se toma del entorno del
servidor y se sustituye por el de la fila del usuario antes de emitir el token
(RF-40: nunca del cuerpo). Los tokens de acceso y renovación comparten el `jti`,
que es lo que se persiste en `refresh_tokens` (nunca el token en texto plano,
RF-22).

### Base de datos

La migración `003_refresh_tokens.sql` crea `refresh_tokens` con `id uuid`,
`usuario_id` (FK a `usuarios`), `company_id` (FK a `companias`), `jti` único,
`expirado_en`, `revocado` y `creado_en`, con `ENABLE` + `FORCE ROW LEVEL
SECURITY` y política por compañía (RF-40):

```bash
# Aplica 001, 002 y 003 en orden:
$env:DATABASE_URL='postgresql://tosabus:tosabus@localhost:5432/tosabus'  # PowerShell
npm.cmd run db:migrate:all
npm.cmd run db:migrate            # alias equivalente
```

### Pruebas

`src/modules/auth/domain/sesion.spec.ts` (reglas puras),
`src/modules/auth/application/sesion.use-cases.spec.ts` (los tres casos de uso,
credenciales inválidas, token expirado, refresh revocado),
`src/modules/auth/infrastructure/jwt-token-issuer.spec.ts` y
`postgres-refresh.repository.spec.ts` (adaptadores con dobles), y
`test/auth-sesion.e2e-spec.ts` (integración HTTP: login correcto, 401, refresh
expirado, logout y 403 por rol insuficiente). Ninguna depende de internet ni de
PostgreSQL real.

## Módulo routes (T-06, RF-05 y RF-08)

Cubre **RF-05** (pasajero: listado de rutas activas con origen, destino y
paradas ordenadas) y **RF-08** (administrador: crear, editar y desactivar rutas
y gestionar paradas; el cambio se refleja en la app sin reinstalarla). Los
horarios y las tarifas **no** se implementan aquí: son **T-07 (RF-07, RF-09)**.

### Estructura

```
src/modules/routes/
├── domain/                    # Ruta (agregado) + Parada, reglas puras
│   ├── ruta.entity.ts
│   ├── parada.entity.ts
│   ├── errores-dominio.ts
│   └── route.repository.ts
├── application/               # casos de uso + dobles y pruebas
│   ├── listar-rutas-activas.use-case.ts
│   ├── obtener-ruta.use-case.ts
│   ├── crear-ruta.use-case.ts
│   ├── editar-ruta.use-case.ts
│   ├── desactivar-ruta.use-case.ts
│   ├── gestionar-paradas.use-case.ts
│   ├── errores-aplicacion.ts
│   └── repositorio-memoria.ts
├── adapters/in/               # RoutesController, DTOs y Swagger
├── infrastructure/            # PostgresRouteRepository, migración 004, seed
└── routes.module.ts
```

### Endpoints

Todos bajo `/api/v1` y con `Authorization: Bearer <token>` (JWT de T-05).
El `companyId` se toma siempre del token, nunca del body, query ni params
(RF-40).

| Método | Ruta | Permiso | Descripción |
|---|---|---|---|
| `GET` | `/routes` | cualquier rol autenticado | Rutas activas con origen, destino y paradas ordenadas (RF-05). |
| `GET` | `/routes/:id` | cualquier rol autenticado | Una ruta con sus paradas ordenadas. |
| `POST` | `/routes` | administrador / superadministrador | Alta de ruta (RF-08). |
| `PATCH` | `/routes/:id` | administrador / superadministrador | Editar nombre, origen y destino (RF-08). |
| `PATCH` | `/routes/:id/desactivar` | administrador / superadministrador | Desactivar ruta (RF-08). |
| `POST` | `/routes/:id/paradas` | administrador / superadministrador | Alta de parada (RF-08). |
| `PATCH` | `/routes/:id/paradas/:paradaId` | administrador / superadministrador | Editar parada (RF-08). |
| `DELETE` | `/routes/:id/paradas/:paradaId` | administrador / superadministrador | Baja de parada y compactación de órdenes (RF-08). |
| `PATCH` | `/routes/:id/paradas/reordenar` | administrador / superadministrador | Reordenar paradas (RF-08). |

Errores: `400` dominio inválido (coordenadas, órdenes duplicados), `401` sin
token, `403` rol insuficiente, `404` ruta o parada inexistente o de otra
compañía. Los DTO usan `class-validator` y aparecen en Swagger bajo `routes`.

### Base de datos y RLS

La migración `004_rutas_paradas.sql` crea `rutas` y `paradas` con `company_id`
(FK a `companias`), `ENABLE` + `FORCE ROW LEVEL SECURITY` y políticas por
compañía. `paradas` tiene `UNIQUE (ruta_id, orden)` y `CHECK (orden >= 1)`.
El repositorio usa `DatabasePort.conContexto` de T-03, por lo que RLS se aplica
además del filtro explícito por compañía (RF-40). Para reordenar sin violar la
restricción única se desplazan los órdenes con un offset alto y luego se
asignan los definitivos.

```bash
# Aplica 001, 002, 003 y 004 en orden:
$env:DATABASE_URL='postgresql://tosabus:tosabus@localhost:5432/tosabus'  # PowerShell
npm.cmd run db:migrate:all
```

### Datos de ejemplo (ficticios)

`npm.cmd run db:seed:routes` inserta en `DEFAULT_COMPANY_ID` dos rutas
verosímiles de Tosagua ("Tosagua–Chone" y "Tosagua–Portoviejo") con sus
paradas. Son **ficticios**, no contienen datos de personas reales y no activan
cobros. Horarios y tarifas llegarán en T-07. Los datos usados para verificar la
API en local se eliminaron al terminar.

### Pruebas

`src/modules/routes/domain/*.spec.ts` (reglas puras),
`src/modules/routes/application/casos-de-uso.spec.ts` y
`src/modules/routes/infrastructure/postgres-route.repository.spec.ts` (dobles,
sin BD), y `test/routes.e2e-spec.ts` (integración HTTP con dobles: RF-40 entre
compañías, 403 a pasajero, paradas ordenadas y cambios reflejados al relistar).

## Módulo schedules (T-07, RF-07, RF-08 y RF-09)

Cubre **RF-07** (consulta de tarifas por tramo: el precio mostrado coincide con
la tarifa configurada para el tramo), **RF-08** (gestión de horarios: crear,
editar y desactivar; el cambio se refleja en la app sin reinstalarla) y
**RF-09** (gestión de tarifas: un cambio solo afecta a las reservas nuevas).
Los horarios se añaden como entidad con su API en T-07; las rutas y paradas ya
vinieron en T-06.

### Estructura

```
src/modules/schedules/
├── domain/                    # Horario y Tarifa, reglas puras
│   ├── horario.entity.ts      # hora HH:mm, días 1=domingo..7=sábado, vigencia
│   ├── tarifa.entity.ts       # precio >0, tramo en sentido de la ruta, vigencia
│   ├── vigencia.ts            # fechas compartidas
│   ├── errores-dominio.ts
│   └── schedule.repository.ts # puerto del repositorio (por compañía)
├── application/               # casos de uso + dobles y pruebas
│   ├── consultar-tarifa-por-tramo.use-case.ts   # RF-07
│   ├── listar-horarios-por-ruta.use-case.ts     # RF-05/RF-08
│   ├── crear/editar/desactivar-horario.use-case.ts
│   ├── crear/editar/desactivar-tarifa.use-case.ts
│   ├── listar-tarifas-por-ruta.use-case.ts
│   └── repositorio-memoria.ts
├── adapters/in/               # SchedulesController, FaresController, DTOs y Swagger
├── infrastructure/            # PostgresScheduleRepository, migración 005, seed
└── schedules.module.ts
```

### Endpoints

Todos bajo `/api/v1` y con `Authorization: Bearer <token>` (JWT de T-05).
El `companyId` se toma siempre del token, nunca del body, query ni params
(RF-40).

| Método | Ruta | Permiso | Descripción |
|---|---|---|---|
| `GET` | `/schedules?rutaId=&fecha=` | cualquier rol autenticado | Horarios activos y vigentes de una ruta, ordenados por hora (RF-05/RF-08). |
| `POST` | `/schedules` | administrador / superadministrador | Alta de horario (RF-08). |
| `PATCH` | `/schedules/:id` | administrador / superadministrador | Editar hora, días y vigencia (RF-08). |
| `PATCH` | `/schedules/:id/desactivar` | administrador / superadministrador | Desactivar horario (RF-08). |
| `GET` | `/fares/tramo?rutaId=&origenId=&destinoId=&fecha=` | pasajero (cualquier rol autenticado) | Precio vigente del tramo en esa fecha (RF-07). |
| `GET` | `/fares?rutaId=` | administrador / superadministrador | Listar tarifas de una ruta (RF-09). |
| `POST` | `/fares` | administrador / superadministrador | Alta de tarifa por tramo (RF-09). |
| `PATCH` | `/fares/:id` | administrador / superadministrador | Editar precio, moneda y vigencia (RF-09). |
| `PATCH` | `/fares/:id/desactivar` | administrador / superadministrador | Desactivar tarifa (RF-09). |

Errores: `400` datos inválidos (hora, días, precio, vigencia, tramo invertido),
`401` sin token, `403` rol insuficiente, `404` horario/tarifa inexistente o sin
tarifa vigente para el tramo. Mensajes en español. Aparecen en Swagger bajo las
etiquetas `schedules` y `fares`.

### RF-09: cambios de tarifa sin alterar reservas antiguas

Un cambio de precio se publica como una **tarifa nueva** con `vigente_desde`
futuro; la anterior se cierra en la fecha previa (`vigente_hasta`). La consulta
RF-07 resuelve por fecha, eligiendo la tarifa vigente con inicio más reciente.
No se muta el precio de una tarifa ya aplicada: así una reserva antigua sigue
viendo el precio que tenía. El dominio valida precio positivo, origen ≠ destino
y que el tramo siga el sentido de la ruta (usando el puerto público
`RouteRepository` de T-06, sin tocar sus tablas).

### Base de datos y RLS

La migración `005_horarios_tarifas.sql` crea `horarios` y `tarifas` con
`company_id` (FK a `companias`), `ruta_id` (FK a `rutas`), FK de tarifas a
`paradas`, `precio numeric(10,2) CHECK (precio > 0)`, `dias_semana integer[]`,
vigencia `date`, índices por compañía/ruta y `ENABLE` + `FORCE ROW LEVEL
SECURITY` con políticas por compañía (RF-40). `PgDatabase.conContexto` fija
`app.company_id` desde el JWT en cada transacción.

```bash
# Aplica 001..005 en orden:
$env:DATABASE_URL='postgresql://tosabus:tosabus@localhost:5432/tosabus'  # PowerShell
npm.cmd run db:migrate:all
```

### Datos de ejemplo (ficticios)

`npm.cmd run db:seed:schedules` inserta horarios y tarifas de ejemplo para las
rutas de `db:seed:routes` ("Tosagua–Chone" y "Tosagua–Portoviejo"). Son
**ficticios pero verosímiles**, sin datos de personas reales y sin cobros
reales. Es idempotente y requiere haber ejecutado antes `db:seed:routes`.

### Pruebas y verificación en local

`src/modules/schedules/domain/*.spec.ts` (reglas puras),
`src/modules/schedules/application/casos-de-uso.spec.ts` y
`test/schedules.e2e-spec.ts` (dobles, sin BD: tarifa vigente por fecha, RF-09,
403 a pasajero, RF-40 entre compañías, horarios ordenados). Se verificó además
el arranque real con `npm.cmd run start`, login con JWT real y respuestas HTTP
de los endpoints anteriores con la migración 005 aplicada; los datos de prueba
se eliminaron al terminar.

## Módulos fleet, trips y bookings (T-10 a T-15)

`fleet` (T-10 y T-11), `trips` (T-12) y `bookings` (T-15) siguen el mismo
patrón por capas que los módulos anteriores. Todas las consultas filtran por el
`company_id` del JWT y las tablas tienen RLS (RF-40); los roles se validan en el
servidor.

### Endpoints

| Método | Ruta | Roles | Tarea |
|---|---|---|---|
| GET/POST | `/buses`, `/buses/:id` | administrador, superadministrador | T-10, RF-32 |
| PATCH | `/buses/:id`, `/buses/:id/desactivar` | administrador, superadministrador | T-10, RF-32 |
| GET/POST | `/drivers`, `/drivers/:id` | administrador, superadministrador | T-11, RF-33 |
| PATCH | `/drivers/:id`, `/drivers/:id/desactivar` | administrador, superadministrador | T-11, RF-33 |
| GET/POST | `/drivers/:id/asignaciones` | administrador, superadministrador | T-11, RF-33 |
| GET/POST | `/trips`, `/trips/:id` | administrador, superadministrador | T-12, RF-34 |
| PATCH | `/trips/:id`, `/trips/:id/desactivar` | administrador, superadministrador | T-12, RF-34 |
| POST | `/bookings` | pasajero, administrador, superadministrador | T-15, RF-11 |
| GET | `/bookings`, `/bookings/:id` | pasajero, conductor, administrador, superadministrador | T-15 |
| POST | `/bookings/expirar` | administrador, superadministrador | T-16, RF-12 |
| POST | `/bookings/validar-qr` | conductor, administrador, superadministrador | T-20, RF-16 |

### Contrato de flota

`POST /buses` y `PATCH /buses/:id` reciben `placa`, `modelo`, `capacidad` y,
opcionalmente, `estado` (`activo` o `inactivo`, por defecto `activo`). La
respuesta incluye `estado` y `asignableAViaje`, derivados de `activo`; no se
guardan por separado. `PATCH /buses/:id/desactivar` desactiva sin borrar y el
bus deja de ser asignable a viajes nuevos (RF-32).
Los conductores usan el mismo patrón: `activo` y `asignableAViaje` (RF-33).

### Reservas y boletos

`POST /bookings` reserva un asiento con una restricción única por viaje y
asiento (RF-11) y devuelve el boleto en estado `reservado`, sin código QR. El QR
se genera al confirmar el pago (RF-13); T-17 lo muestra en la app y T-20 lo
valida el conductor. Los datos de tarjeta nunca pasan por esta API (RF-22).

### T-16 expiración de reservas sin pago (RF-12)

Una reserva `reservado` no pagada expira pasado `RESERVA_EXPIRACION_MINUTOS`
(entero >0, **defecto 15**; `.env.example`; **no per-company; no inventa número
del DERCAS**). Pasa a **`expirado`** y **libera el asiento**. Estados:
`reservado`, `pagado`, `emitido`, `usado`, `cancelado`, `expirado`. **Solo
`reservado` expira**; no `pagado/emitido/usado`; no emitir `expirado` ni
`reservado` ya vencida; `cancelado`/`expirado` no bloquean. Campo `expira_en` +
`expiraEn`. `ExpirarReservas` idempotente: **perezosa** en `CrearReserva` +
**`POST /bookings/expirar`** admin; **sin `@nestjs/schedule`**. **No toca pagos
reales** (T-28+ no implementado); “no se paga” = `reservado` vencido.
**Migración aditiva 010** (`expira_en`, `expirado`, **índice único parcial
`WHERE estado NOT IN ('cancelado','expirado')`**; drop `boletos_viaje_id_numero_asiento_key`).
**No verificado contra PostgreSQL real aquí.**

### Base de datos

`npm.cmd run db:migrate` aplica en orden y de forma idempotente las migraciones
001 a 010 (compañías, usuarios, refresh tokens, rutas, horarios, buses,
conductores, viajes y boletos). En producción, `npm.cmd run db:migrate:prod`
usa la copia compilada en `dist/`; `nest-cli.json` copia los `.sql` al compilar.

## Calidad

```bash
npm.cmd run lint      # ESLint (TypeScript estricto, sin any)
npm.cmd run typecheck # tsc --noEmit sobre src y test
npm.cmd run build     # Compilación a dist/ (incluye los .sql)
npm.cmd test          # Jest: pruebas unitarias (sin internet ni BD)
npm.cmd run test:e2e  # Jest: integración HTTP con dobles (sin internet ni BD)
npm.cmd run format    # Prettier
```

`npm.cmd ci` instala exactamente el `package-lock.json`. `npm.cmd audit
--omit=dev` no reporta vulnerabilidades en dependencias de producción; quedan
tres avisos moderados de desarrollo por `@nestjs/cli` 11 y su dependencia
`glob`. Corregirlos exige subir a `@nestjs/cli` 12 (cambio mayor) y se hará en
una tarea aparte.

## Estructura de carpetas

```
src/
├── main.ts                 # Arranque: prefijo api/v1, ValidationPipe, CORS, Swagger
├── app.module.ts           # Módulo raíz con ConfigModule global
├── app.controller.ts       # GET /api/v1/health
├── config/
│   ├── api.ts              # Prefijo global compartido
│   ├── env.validation.ts   # Validación de variables de entorno
│   └── migrate.ts          # Ejecuta 001 a 010 en orden
└── modules/
    ├── README.md           # Patrón de capas y módulos previstos
    ├── auth/               # T-04 registro (RF-01) + T-05 sesión JWT (RF-02)
    ├── companies/          # T-03: compañías + aislamiento (RF-38/39/40)
    ├── routes/             # T-06: rutas y paradas (RF-05/RF-08)
    ├── schedules/          # T-07: horarios y tarifas (RF-07/RF-08/RF-09)
    ├── fleet/              # T-10 buses (RF-32) + T-11 conductores (RF-33)
    ├── trips/              # T-12: programación de viajes (RF-34)
    └── bookings/           # T-15 reservas (RF-11) + T-20 validación QR (RF-16)
test/
├── setup-env.ts            # Variables ficticias solo para pruebas
├── app.e2e-spec.ts         # Prueba e2e del estado de salud
├── auth-registro.e2e-spec.ts  # Regresión DI de T-04
├── auth-sesion.e2e-spec.ts # Integración de login/refresh/logout y roles
├── routes.e2e-spec.ts      # Integración de rutas, paradas y RF-40 (T-06)
├── schedules.e2e-spec.ts   # Integración de tarifas/horarios y RF-40 (T-07)
├── buses.e2e-spec.ts       # Integración de flota y RF-40 (T-10)
└── drivers.e2e-spec.ts     # Integración de conductores y asignaciones (T-11)
```

Los módulos de pagos, seguimiento, notificaciones y reportes se crearán en sus
tareas respectivas siguiendo el patrón documentado en `src/modules/README.md`.
