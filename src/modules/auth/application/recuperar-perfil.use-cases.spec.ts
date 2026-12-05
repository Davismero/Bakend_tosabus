import { ErrorDominioUsuario, Usuario } from '../domain/usuario.entity';
import { TokenInvalido } from './errores-aplicacion';
import { EditarPerfil, ObtenerPerfil } from './perfil.use-cases';
import {
  RestablecerContrasena,
  SolicitarRecuperacionContrasena,
} from './recuperar-contrasena.use-case';
import {
  HasherPrueba,
  RepositorioRecuperacionMemoria,
  RepositorioUsuariosMemoria,
} from './repositorio-memoria';

describe('Recuperación de contraseña y edición de perfil (T-39, T-40, RF-03, RF-04, RF-40)', () => {
  it('T-39: genera token de recuperación, restablece contraseña y rechaza reuso del token', async () => {
    const usuarios = new RepositorioUsuariosMemoria();
    const recuperacion = new RepositorioRecuperacionMemoria();
    const hasher = new HasherPrueba();

    const usuario = Usuario.crear({
      id: 'u-1',
      correo: 'pasajero@tosabus.demo',
      hashContrasena: await hasher.hash('ClaveOriginal1'),
      companyId: 'comp-1',
      rol: 'pasajero',
      contrasenaPlana: 'ClaveOriginal1',
    });
    await usuarios.guardar(usuario);

    const solicitar = new SolicitarRecuperacionContrasena(
      usuarios,
      recuperacion,
      () => 'token-secreto-demo',
      () => new Date('2026-12-10T10:00:00.000Z'),
    );
    const resSolicitud = await solicitar.ejecutar({
      correo: 'pasajero@tosabus.demo',
      companyId: 'comp-1',
    });
    expect(resSolicitud.tokenPruebas).toBe('token-secreto-demo');

    const restablecer = new RestablecerContrasena(
      usuarios,
      recuperacion,
      hasher,
      () => new Date('2026-12-10T10:10:00.000Z'),
    );
    await restablecer.ejecutar({
      token: 'token-secreto-demo',
      nuevaContrasena: 'NuevaClave2026',
      companyId: 'comp-1',
    });

    const actualizado = await usuarios.buscarPorId('u-1', 'comp-1');
    expect(
      await hasher.comparar('NuevaClave2026', actualizado!.hashContrasena),
    ).toBe(true);

    // No se puede reutilizar el mismo token.
    await expect(
      restablecer.ejecutar({
        token: 'token-secreto-demo',
        nuevaContrasena: 'OtraClave2026',
        companyId: 'comp-1',
      }),
    ).rejects.toThrow(TokenInvalido);
  });

  it('T-40: obtiene y actualiza nombre y teléfono del perfil propio', async () => {
    const usuarios = new RepositorioUsuariosMemoria();
    await usuarios.guardar(
      Usuario.crear({
        id: 'u-1',
        correo: 'pasajero@tosabus.demo',
        hashContrasena: 'hash',
        companyId: 'comp-1',
        rol: 'pasajero',
      }),
    );

    const obtener = new ObtenerPerfil(usuarios);
    const editar = new EditarPerfil(usuarios);

    const actualizado = await editar.ejecutar({
      usuarioId: 'u-1',
      companyId: 'comp-1',
      nombre: 'Carlos Mendoza',
      telefono: '0991234567',
    });
    expect(actualizado.nombreUsuario).toBe('Carlos Mendoza');
    expect(actualizado.telefonoUsuario).toBe('0991234567');

    const consultado = await obtener.ejecutar({
      usuarioId: 'u-1',
      companyId: 'comp-1',
    });
    expect(consultado.nombreUsuario).toBe('Carlos Mendoza');

    await expect(
      editar.ejecutar({
        usuarioId: 'u-1',
        companyId: 'comp-1',
        nombre: '   ',
      }),
    ).rejects.toThrow(ErrorDominioUsuario);
  });
});
