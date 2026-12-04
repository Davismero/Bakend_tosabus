import { ConflictException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { Request } from 'express';
import { CompanyContext } from '../../../companies/infrastructure/company-context';
import { CorreoYaRegistrado } from '../../application/errores-aplicacion';
import { RegistrarUsuario } from '../../application/registrar-usuario.use-case';
import { Usuario } from '../../domain/usuario.entity';
import { AuthController } from './auth.controller';
import { RegistroContexto } from './registro-contexto';

const SECRETO = 'secreto-de-prueba-con-longitud-suficiente-123456';
const COMPAÑIA_DEMO = '00000000-0000-4000-8000-000000000001';

function peticion(cabecera?: string): Request {
  return {
    headers: cabecera ? { authorization: cabecera } : {},
  } as Request;
}

function crearContextoRegistro(): RegistroContexto {
  const configuracion = {
    get: (clave: string) =>
      clave === 'DEFAULT_COMPANY_ID' ? COMPAÑIA_DEMO : SECRETO,
  } as unknown as ConfigService;
  return new RegistroContexto(
    new CompanyContext(new JwtService({}), configuracion),
    configuracion,
  );
}

function usuarioDePrueba(companyId: string) {
  return Usuario.restaurar({
    id: '11111111-1111-4111-8111-111111111111',
    correo: 'pasajero@ejemplo.com',
    hashContrasena: '$2b$10$hashDePrueba',
    companyId,
    rol: 'pasajero',
    activo: true,
    creadoEn: new Date('2026-01-01T00:00:00Z'),
  });
}

describe('AuthController / registro (T-04, RF-01, RF-40)', () => {
  const datos = {
    correo: 'pasajero@ejemplo.com',
    contrasena: 'contraseña-segura',
  };

  it('sin token usa la compañía demo por entorno y el rol pasajero', async () => {
    const ejecutar = jest
      .fn()
      .mockResolvedValue(usuarioDePrueba(COMPAÑIA_DEMO));
    const controlador = new AuthController(
      { ejecutar } as unknown as RegistrarUsuario,
      crearContextoRegistro(),
    );

    const respuesta = await controlador.registrarUsuario(datos, peticion());

    expect(ejecutar).toHaveBeenCalledWith({
      ...datos,
      contexto: { companyId: COMPAÑIA_DEMO, rol: 'pasajero' },
    });
    expect(respuesta.companyId).toBe(COMPAÑIA_DEMO);
    expect(respuesta.rol).toBe('pasajero');
    expect(respuesta).not.toHaveProperty('hashContrasena');
  });

  it('con token usa el companyId y el rol del JWT, nunca del body', async () => {
    const token = new JwtService({}).sign(
      { companyId: 'compania-del-token', rol: 'conductor' },
      { secret: SECRETO },
    );
    const ejecutar = jest
      .fn()
      .mockResolvedValue(usuarioDePrueba('compania-del-token'));
    const controlador = new AuthController(
      { ejecutar } as unknown as RegistrarUsuario,
      crearContextoRegistro(),
    );

    await controlador.registrarUsuario(datos, peticion(`Bearer ${token}`));

    expect(ejecutar).toHaveBeenCalledWith({
      ...datos,
      contexto: { companyId: 'compania-del-token', rol: 'conductor' },
    });
  });

  it('traduce CorreoYaRegistrado a HTTP 409 con mensaje claro', async () => {
    const ejecutar = jest
      .fn()
      .mockRejectedValue(new CorreoYaRegistrado(datos.correo));
    const controlador = new AuthController(
      { ejecutar } as unknown as RegistrarUsuario,
      crearContextoRegistro(),
    );

    await expect(
      controlador.registrarUsuario(datos, peticion()),
    ).rejects.toThrow(ConflictException);
    await expect(
      controlador.registrarUsuario(datos, peticion()),
    ).rejects.toThrow(/Ya existe una cuenta con el correo/);
  });
});
