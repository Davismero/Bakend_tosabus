import { UserRepository } from '../domain/user.repository';
import { Usuario } from '../domain/usuario.entity';
import { TokenInvalido } from './errores-aplicacion';

/**
 * Obtiene el perfil del usuario autenticado dentro de su compañía (T-40, RF-04, RF-40).
 */
export class ObtenerPerfil {
  constructor(private readonly usuarios: UserRepository) {}

  async ejecutar(datos: {
    usuarioId: string;
    companyId: string;
  }): Promise<Usuario> {
    const usuario = await this.usuarios.buscarPorId(
      datos.usuarioId,
      datos.companyId,
    );
    if (!usuario) {
      throw new TokenInvalido();
    }
    return usuario;
  }
}

/**
 * Edita nombre y teléfono del perfil del usuario autenticado (T-40, RF-04, RF-40).
 */
export class EditarPerfil {
  constructor(private readonly usuarios: UserRepository) {}

  async ejecutar(datos: {
    usuarioId: string;
    companyId: string;
    nombre?: string;
    telefono?: string;
  }): Promise<Usuario> {
    const usuario = await this.usuarios.buscarPorId(
      datos.usuarioId,
      datos.companyId,
    );
    if (!usuario) {
      throw new TokenInvalido();
    }

    usuario.actualizarPerfil({
      nombre: datos.nombre,
      telefono: datos.telefono,
    });

    return (await this.usuarios.actualizar(usuario)) ?? usuario;
  }
}
