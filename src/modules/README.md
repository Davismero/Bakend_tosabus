# Módulos del backend

El backend es un **monolito modular** con arquitectura limpia y hexagonal, y DDD
ligero. Esta carpeta contendrá un subdirectorio por cada módulo de negocio. En
T-01 solo se crea esta guía: los módulos se añaden en sus tareas respectivas
(no se dejan carpetas vacías).

## Capas de cada módulo

```
modules/<modulo>/
├── domain/                 # Entidades y reglas de negocio (sin NestJS, ORM ni SDKs)
├── application/            # Casos de uso: orquestan las reglas del dominio
│                           # (equivale a la capa "use-cases" descrita más abajo)
├── adapters/
│   ├── in/                 # Adaptadores de entrada: controladores REST y WebSocket
│   └── out/ o infrastructure/  # Adaptadores de salida: base de datos, pagos, mapas, FCM
└── <modulo>.module.ts      # Cableado de dependencias del módulo
```

El módulo `companies` (T-03) es la primera implementación de este patrón:
`src/modules/companies/`. El módulo `auth` (T-04 RF-01 y T-05 RF-02) sigue el
mismo patrón en `src/modules/auth/` y reutiliza `CompanyContext` y
`DatabasePort` de `companies` en lugar de duplicarlos. Los puertos se definen
como interfaces en `domain/` y se enlazan en el módulo con tokens de inyección
(porque las interfaces de TypeScript no existen en tiempo de ejecución): por
eso los guards y casos de uso que reciben `TokenIssuer` usan
`@Inject(TOKEN_ISSUER)`; si se inyecta la interfaz directamente, Nest no puede
resolverla en tiempo de ejecución (fallo ya encontrado en T-04 con
`DatabasePort`).

- Las dependencias apuntan **hacia el dominio**. El dominio no importa NestJS,
  el ORM ni ningún SDK externo.
- Un módulo no accede a las tablas de otro: se comunica mediante sus casos de
  uso o interfaces públicas.
- Los servicios externos (pasarela de pagos, mapas, FCM) se usan solo a través
  de **puertos** con su adaptador.
- Lenguaje ubicuo: Compañía, Ruta, Parada, Bus, Viaje, Reserva, Boleto, Pago,
  Ubicación. Nombres y textos de usuario en español.
- Toda regla de negocio y caso de uso lleva pruebas unitarias sin depender de
  internet ni de servicios reales.

## Módulo routes (T-06, RF-05 y RF-08)

`src/modules/routes/` sigue el mismo patrón que `companies` y `auth` y reutiliza
`DatabasePort`, `CompanyContext`, `JwtAuthGuard` y `RolesGuard`:

```
src/modules/routes/
├── domain/                    # Ruta (agregado) + Parada, reglas puras
│   ├── ruta.entity.ts
│   ├── parada.entity.ts
│   ├── errores-dominio.ts
│   └── route.repository.ts    # puerto del repositorio (por compañía)
├── application/               # casos de uso (sin frameworks)
│   ├── listar-rutas-activas.use-case.ts   # RF-05
│   ├── obtener-ruta.use-case.ts
│   ├── crear-ruta.use-case.ts             # RF-08
│   ├── editar-ruta.use-case.ts
│   ├── desactivar-ruta.use-case.ts
│   ├── gestionar-paradas.use-case.ts
│   ├── errores-aplicacion.ts
│   ├── repositorio-memoria.ts             # doble de prueba con RF-40
│   └── casos-de-uso.spec.ts
├── adapters/in/               # REST, DTOs y Swagger (@ApiTags('routes'))
│   ├── routes.controller.ts
│   └── dto.ts
├── infrastructure/            # adaptadores de salida
│   ├── postgres-route.repository.ts  # usa DatabasePort.conContexto (RLS)
│   ├── migrations/004_rutas_paradas.sql
│   ├── seed-routes.ts         # npm run db:seed:routes (datos ficticios)
│   └── tokens.ts
└── routes.module.ts
```

La Ruta mantiene sus paradas ordenadas desde 1, sin duplicados de orden; las
coordenadas se validan en el dominio. Las consultas SQL filtran por `company_id`
del JWT y ejecutan con RLS (RF-40). Los horarios y las tarifas **no** están en
T-06: llegan en T-07.

## Módulos previstos

| Módulo | Responsabilidad |
|---|---|
| `auth` | Registro (T-04, RF-01); sesión JWT, roles y caducidad (T-05, RF-02) |
| `companies` | Compañías y aislamiento por compañía (RF-40) |
| `routes` | Rutas y paradas (T-06, RF-05/RF-08); horarios y tarifas en T-07 |
| `fleet` | Buses y conductores |
| `trips` | Programación y ejecución de viajes |
| `bookings` | Reservas, boletos y validación de QR |
| `payments` | Pagos detrás de un puerto/adaptador en modo de pruebas |
| `tracking` | Ubicación en vivo y WebSocket |
| `notifications` | Notificaciones push (FCM) y avisos |
| `reports` | Reportes de ventas y ocupación |
