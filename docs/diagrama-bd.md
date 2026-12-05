# Diagrama de Base de Datos — TosaBus (T-42)

Todas las tablas de negocio incluyen `company_id` con aislamiento por compañía (`RF-40`) reforzado mediante Row Level Security (RLS) y claves foráneas compuestas `(company_id, id)`.

```mermaid
erDiagram
    companias ||--o{ usuarios : tiene
    companias ||--o{ rutas : opera
    companias ||--o{ buses : posee
    companias ||--o{ conductores : emplea
    companias ||--o{ viajes : programa
    companias ||--o{ boletos : emite
    companias ||--o{ pagos : registra
    companias ||--o{ notificaciones : envia

    usuarios ||--o{ refresh_tokens : renueva
    usuarios ||--o{ tokens_recuperacion : recupera
    usuarios ||--o{ tokens_dispositivo : registra_fcm
    usuarios ||--o{ notificaciones : recibe

    rutas ||--o{ paradas : contiene
    rutas ||--o{ horarios : tiene
    rutas ||--o{ tarifas : define
    rutas ||--o{ viajes : recorre

    buses ||--o{ viajes : asignado_a
    conductores ||--o{ viajes : conduce
    conductores ||--o{ asignaciones_conductor : cubre

    viajes ||--o{ boletos : vende
    viajes ||--o{ ubicaciones_viaje : reporta_gps

    boletos ||--o{ pagos : se_paga_con

    companias {
        uuid id PK
        text nombre
        text slug UK
        boolean activa
    }

    usuarios {
        uuid id PK
        uuid company_id FK
        text correo
        text rol
        text nombre
        text telefono
        boolean activo
    }

    rutas {
        uuid id PK
        uuid company_id FK
        text nombre
        text origen
        text destino
        boolean activa
    }

    paradas {
        uuid id PK
        uuid company_id FK
        uuid ruta_id FK
        text nombre
        numeric latitud
        numeric longitud
        int orden
    }

    viajes {
        uuid id PK
        uuid company_id FK
        uuid ruta_id FK
        uuid bus_id FK
        uuid conductor_id FK
        timestamptz fecha_hora_salida
        timestamptz fecha_hora_llegada
        text estado
    }

    boletos {
        uuid id PK
        uuid company_id FK
        uuid viaje_id FK
        uuid pasajero_id
        int numero_asiento
        text estado
        text codigo_qr
        timestamptz expira_en
    }

    pagos {
        uuid id PK
        uuid company_id FK
        uuid boleto_id FK
        numeric monto
        char moneda
        text estado
        text proveedor
        text referencia_externa
        text clave_idempotencia
    }

    ubicaciones_viaje {
        uuid id PK
        uuid company_id FK
        uuid viaje_id FK
        numeric latitud
        numeric longitud
        numeric velocidad_kmh
        boolean consentimiento_otorgado
        timestamptz registrado_en
    }

    notificaciones {
        uuid id PK
        uuid company_id FK
        uuid usuario_id
        text tipo
        text titulo
        text cuerpo
        text estado
    }
```
