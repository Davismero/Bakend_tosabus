import { Usuario } from '../domain/usuario.entity';
import { UserRepository } from '../domain/user.repository';
import { PasswordHasher } from './password-hasher';
import {
  RecuperacionRepository,
  TokenRecuperacion,
} from './recuperacion.repository';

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

  async buscarPorId(id: string, companyId: string): Promise<Usuario | null> {
    return (
      Array.from(this.usuarios.values()).find(
        (u) => u.id === id && u.companyId === companyId,
      ) ?? null
    );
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

  async actualizar(usuario: Usuario): Promise<Usuario | null> {
    const clave = this.clave(usuario.correo, usuario.companyId);
    if (!this.usuarios.has(clave)) return null;
    this.usuarios.set(clave, usuario);
    return usuario;
  }
}

export class RepositorioRecuperacionMemoria implements RecuperacionRepository {
  private readonly tokens = new Map<string, TokenRecuperacion>();

  async guardarToken(token: TokenRecuperacion): Promise<void> {
    this.tokens.set(token.hashToken, { ...token });
  }

  async buscarTokenValido(
    hashToken: string,
    companyId: string,
    ahora: Date,
  ): Promise<TokenRecuperacion | null> {
    const t = this.tokens.get(hashToken);
    if (!t || t.companyId !== companyId || t.usadoEn) return null;
    if (t.expiraEn.getTime() <= ahora.getTime()) return null;
    return t;
  }

  async marcarUsado(
    id: string,
    companyId: string,
    usadoEn: Date,
  ): Promise<void> {
    for (const token of this.tokens.values()) {
      if (token.id === id && token.companyId === companyId) {
        token.usadoEn = usadoEn;
      }
    }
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
