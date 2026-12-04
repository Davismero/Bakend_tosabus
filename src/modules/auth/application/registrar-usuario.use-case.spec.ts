import { ContextoSeguridad } from '../../companies/application/contexto-seguridad';
import { ErrorDominioUsuario } from '../domain/usuario.entity';
import { CorreoYaRegistrado } from './errores-aplicacion';
import {
  HasherPrueba,
  RepositorioUsuariosMemoria,
} from './repositorio-memoria';
import { RegistrarUsuario } from './registrar-usuario.use-case';

const contexto: ContextoSeguridad = {
  companyId: 'compania-del-token',
  rol: 'pasajero',
};

const idFijo = () => '11111111-1111-4111-8111-111111111111';

function crearCaso(repositorio = new RepositorioUsuariosMemoria()) {
  const hasher = new HasherPrueba();
  return {
    repositorio,
    hasher,
    caso: new RegistrarUsuario(repositorio, hasher, idFijo),
  };
}

describe('RegistrarUsuario (T-04, RF-01)', () => {
  it('registra al usuario con contraseña hasheada y contexto del servidor', async () => {
    const { repositorio, caso } = crearCaso();

    const usuario = await caso.ejecutar({
      correo: ' Pasajero@Ejemplo.com ',
      contrasena: 'contraseña-segura',
      contexto,
    });

    expect(usuario.correo).toBe('pasajero@ejemplo.com');
    expect(usuario.hashContrasena).toBe('hash-de-prueba:contraseña-segura');
    expect(usuario.companyId).toBe('compania-del-token');
    expect(usuario.rol).toBe('pasajero');
    expect(usuario.estaActivo).toBe(true);
    expect(
      await repositorio.buscarPorCorreo(
        'pasajero@ejemplo.com',
        'compania-del-token',
      ),
    ).not.toBeNull();
  });

  it('rechaza un correo duplicado con mensaje claro en español', async () => {
    const { caso } = crearCaso();
    await caso.ejecutar({
      correo: 'duplicado@ejemplo.com',
      contrasena: 'contraseña-segura',
      contexto,
    });

    await expect(
      caso.ejecutar({
        correo: 'DUPLICADO@ejemplo.com',
        contrasena: 'otra-contraseña',
        contexto,
      }),
    ).rejects.toThrow(CorreoYaRegistrado);
    await expect(
      caso.ejecutar({
        correo: 'duplicado@ejemplo.com',
        contrasena: 'otra-contraseña',
        contexto,
      }),
    ).rejects.toThrow(/Ya existe una cuenta con el correo/);
  });

  it('usa el companyId del contexto, nunca un companyId del DTO', async () => {
    const { caso } = crearCaso();
    // Un cliente malicioso intenta inyectar otro compañía en el body; se ignora.
    const dtoMalicioso = {
      correo: 'pasajero@ejemplo.com',
      contrasena: 'contraseña-segura',
      companyId: 'compania-del-atacante',
      rol: 'superadministrador',
    };

    const usuario = await caso.ejecutar({
      correo: dtoMalicioso.correo,
      contrasena: dtoMalicioso.contrasena,
      contexto: { companyId: 'compania-real-del-token', rol: 'pasajero' },
    });

    expect(usuario.companyId).toBe('compania-real-del-token');
    expect(usuario.rol).toBe('pasajero');
  });

  it('permite el mismo correo en compañías distintas (RF-40)', async () => {
    const { repositorio, caso } = crearCaso();
    const datos = {
      correo: 'mismo@ejemplo.com',
      contrasena: 'contraseña-segura',
    };

    await caso.ejecutar({
      ...datos,
      contexto: { companyId: 'compania-a', rol: 'pasajero' },
    });
    await caso.ejecutar({
      ...datos,
      contexto: { companyId: 'compania-b', rol: 'pasajero' },
    });

    expect(
      await repositorio.existeCorreo('mismo@ejemplo.com', 'compania-a'),
    ).toBe(true);
    expect(
      await repositorio.existeCorreo('mismo@ejemplo.com', 'compania-b'),
    ).toBe(true);
  });

  it('rechaza contraseña corta y correo inválido antes de hashear', async () => {
    const { repositorio, hasher, caso } = crearCaso();
    const hashSpy = jest.spyOn(hasher, 'hash');

    await expect(
      caso.ejecutar({
        correo: 'valido@ejemplo.com',
        contrasena: 'corta12',
        contexto,
      }),
    ).rejects.toThrow(ErrorDominioUsuario);
    await expect(
      caso.ejecutar({
        correo: 'correo-invalido',
        contrasena: 'contraseña-segura',
        contexto,
      }),
    ).rejects.toThrow(ErrorDominioUsuario);
    expect(hashSpy).not.toHaveBeenCalled();
    expect(
      await repositorio.existeCorreo('valido@ejemplo.com', contexto.companyId),
    ).toBe(false);
  });

  it('traduce el conflicto de la base de datos a CorreoYaRegistrado', async () => {
    const repositorio = new RepositorioUsuariosMemoria();
    jest.spyOn(repositorio, 'existeCorreo').mockResolvedValue(false);
    jest
      .spyOn(repositorio, 'guardar')
      .mockRejectedValue(new Error('incorreo duplicado'));

    const caso = new RegistrarUsuario(repositorio, new HasherPrueba(), idFijo);
    await expect(
      caso.ejecutar({
        correo: 'carrera@ejemplo.com',
        contrasena: 'contraseña-segura',
        contexto,
      }),
    ).rejects.toThrow(CorreoYaRegistrado);
  });
});
