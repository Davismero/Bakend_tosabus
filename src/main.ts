import { ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { PREFIJO_GLOBAL } from './config/api';
import { AppModule } from './app.module';

function origenesPermitidos(configuracion: ConfigService): string[] | '*' {
  const crudos = configuracion.get<string>('CORS_ORIGINS', '');
  const origenes = crudos
    .split(',')
    .map((origen) => origen.trim())
    .filter((origen) => origen.length > 0);

  return origenes.includes('*') ? '*' : origenes;
}

async function bootstrap(): Promise<void> {
  const aplicacion = await NestFactory.create(AppModule);
  const configuracion = aplicacion.get(ConfigService);

  aplicacion.setGlobalPrefix(PREFIJO_GLOBAL);
  aplicacion.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
    }),
  );
  aplicacion.enableCors({ origin: origenesPermitidos(configuracion) });

  const documento = new DocumentBuilder()
    .setTitle('TosaBus API')
    .setDescription(
      'API REST de TosaBus (T-01 a T-42): monolito modular multi-compañía con arquitectura hexagonal, RLS en PostgreSQL, Socket.IO, pasarela de pagos y notificaciones push.',
    )
    .setVersion('1.0')
    .addTag('companies', 'Gestión de compañías y aislamiento multi-tenant (RF-38..RF-40)')
    .addTag('auth', 'Registro, sesiones JWT, recuperación y perfil (RF-01..RF-04)')
    .addTag('routes', 'Rutas y paradas (RF-05, RF-08)')
    .addTag('schedules', 'Horarios y tarifas (RF-07..RF-09)')
    .addTag('fleet', 'Buses, conductores y asignaciones (RF-32, RF-33)')
    .addTag('trips', 'Programación y estado de viajes (RF-23, RF-34)')
    .addTag('bookings', 'Reservas, boletos QR y validación (RF-10..RF-16)')
    .addTag('tracking', 'Ubicación GPS, ETA y flota en vivo (RF-24..RF-28)')
    .addTag('payments', 'Pasarela de pagos en modo pruebas, comprobantes y reembolsos (RF-17..RF-22)')
    .addTag('notifications', 'Notificaciones push FCM y avisos de viaje (RF-29..RF-31)')
    .addTag('reports', 'Reportes de ventas, ocupación y exportación CSV/PDF (RF-35..RF-37)')
    .addBearerAuth({
      type: 'http',
      scheme: 'bearer',
      bearerFormat: 'JWT',
      in: 'header',
    })
    .build();
  SwaggerModule.setup('docs', aplicacion, SwaggerModule.createDocument(aplicacion, documento));

  const puerto = configuracion.get<number>('PORT', 3000);
  await aplicacion.listen(puerto);
}

void bootstrap();
