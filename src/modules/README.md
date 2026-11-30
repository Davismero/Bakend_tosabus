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

## Módulos previstos

| Módulo | Responsabilidad |
|---|---|
| `auth` | Registro (T-04, RF-01); sesión JWT, roles y caducidad (T-05, RF-02) |
| `companies` | Compañías y aislamiento por compañía (RF-40) |
| `routes` | Rutas, paradas, horarios y tarifas |
| `fleet` | Buses y conductores |
| `trips` | Programación y ejecución de viajes |
| `bookings` | Reservas, boletos y validación de QR |
| `payments` | Pagos detrás de un puerto/adaptador en modo de pruebas |
| `tracking` | Ubicación en vivo y WebSocket |
| `notifications` | Notificaciones push (FCM) y avisos |
| `reports` | Reportes de ventas y ocupación |
