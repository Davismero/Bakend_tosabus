import { INestApplication, ValidationPipe } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { CompanyContext } from '../src/modules/companies/infrastructure/company-context';
import { DatabasePort } from '../src/modules/companies/infrastructure/database';
import { DATABASE_PORT } from '../src/modules/companies/infrastructure/tokens';
import { AuthController } from '../src/modules/auth/adapters/in/auth.controller';
import { RegistroContexto } from '../src/modules/auth/adapters/in/registro-contexto';
import { RegistrarUsuario } from '../src/modules/auth/application/registrar-usuario.use-case';
import { UserRepository } from '../src/modules/auth/domain/user.repository';
import { Usuario } from '../src/modules/auth/domain/usuario.entity';
import {
  PASSWORD_HASHER,
  USER_REPOSITORY,
} from '../src/modules/auth/infrastructure/tokens';

/**
 * Regresión del fallo real detectado al ejecutar la API: AuthModule no podía
 * resolver DatabasePort y POST /auth/register devolvía 500 (T-04, RF-01).
 * Usa dobles de prueba: sin PostgreSQL ni internet (AGENTS.md §12).
 */
describe('POST /api/v1/auth/register (T-04)', () => {
  let aplicacion: INestApplication;

  const baseDoble: DatabasePort = {
    conContexto: async () => [],
    sinContexto: async () => [],
    ejecutarScript: async () => undefined,
    cerrar: async () => undefined,
  };

  const repositorioDoble: UserRepository = {
    existeCorreo: async () => false,
    guardar: async (usuario: Usuario) => usuario,
    buscarPorCorreo: async () => null,
  };

  beforeAll(async () => {
    const modulo = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({
          isGlobal: true,
          ignoreEnvFile: true,
          load: [
            () => ({
              JWT_SECRET: 'secreto-de-prueba-no-real-1234567890',
              DEFAULT_COMPANY_ID: '00000000-0000-4000-8000-000000000001',
            }),
          ],
        }),
        JwtModule.register({}),
      ],
      controllers: [AuthController],
      providers: [
        CompanyContext,
        RegistroContexto,
        { provide: DATABASE_PORT, useValue: baseDoble },
        {
          provide: PASSWORD_HASHER,
          useValue: {
            hash: async () => 'hash-doble',
            comparar: async () => true,
          },
        },
        { provide: USER_REPOSITORY, useValue: repositorioDoble },
        {
          provide: RegistrarUsuario,
          useFactory: () =>
            new RegistrarUsuario(
              repositorioDoble,
              { hash: async () => 'hash-doble', comparar: async () => true },
              () => '00000000-0000-4000-8000-000000000099',
            ),
        },
      ],
    }).compile();

    aplicacion = modulo.createNestApplication();
    aplicacion.setGlobalPrefix('api/v1');
    aplicacion.useGlobalPipes(
      new ValidationPipe({ whitelist: true, transform: true }),
    );
    await aplicacion.init();
  });

  afterAll(async () => {
    await aplicacion.close();
  });

  it('resuelve las dependencias y no devuelve 500 al registrar', async () => {
    const respuesta = await request(aplicacion.getHttpServer())
      .post('/api/v1/auth/register')
      .send({
        correo: 'e2e.registro@ejemplo.com',
        contrasena: 'ClaveSegura123',
      });

    expect(respuesta.status).not.toBe(500);
    expect(respuesta.status).toBe(201);
  });
});
