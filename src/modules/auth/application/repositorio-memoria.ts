import { Usuario } from '../domain/usuario.entity';
import { UserRepository } from '../domain/user.repository';
import { PasswordHasher } from './password-hasher';

/** Dobles de prueba: sin base de datos, sin bcrypt real y sin internet. */

export class RepositorioUsuariosMemoria implements UserRepository {
  private readonly usuarios = new Map<string, Usuario>();

  private clave(correo: string, companyId: string): string {
    return `${companyId}:${correo.trim().toLowerCase()}`;
  }

  async guardar(usuario: Usuario): Promise<Usuario> {
    const clave = this.clave(usuario.correo, usuario.companyId);
    if (this.usuarios.has(clave)) {
      throw new Error('El correo ya está registrado en esta compañía');
    }
    this.usuarios.set(clave, usuario);
    return usuario;
  }

  async buscarPorCorreo(
    correo: string,
    companyId: string,
  ): Promise<Usuario | null> {
    return this.usuarios.get(this.clave(correo, companyId)) ?? null;
  }

  async existeCorreo(correo: string, companyId: string): Promise<boolean> {
    return this.usuarios.has(this.clave(correo, companyId));
  }
}

/** Hasher falso: sufijo determinista para comprobar que se aplicó el puerto. */
export class HasherPrueba implements PasswordHasher {
  async hash(contrasenaPlana: string): Promise<string> {
    return `hash-de-prueba:${contrasenaPlana}`;
  }

  async comparar(contrasenaPlana: string, hash: string): Promise<boolean> {
    return hash === (await this.hash(contrasenaPlana));
  }
}
