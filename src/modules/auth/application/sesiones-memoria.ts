import { ClaimsSesion } from '../domain/sesion';
import { RefreshRepository, RegistroRefresh } from './refresh.repository';
import { TokenInvalido } from './errores-aplicacion';
import { ParTokens, TokenIssuer } from './token-issuer';

/** Dobles de prueba de los puertos de sesión (sin JWT real ni base de datos). */

export class EmisorTokensPrueba implements TokenIssuer {
  readonly emitidos: DatosEmitidos[] = [];
  private contador = 0;

  async emitir(
    datos: import('../domain/sesion').DatosSesion,
  ): Promise<ParTokens> {
    this.contador += 1;
    const jti = `jti-${this.contador}`;
    const ahora = Math.floor(Date.now() / 1000);
    this.emitidos.push({ ...datos, jti });
    return {
      accessToken: `access.${jti}`,
      refreshToken: `refresh.${jti}`,
      jti,
      expiraEn: new Date((ahora + 15 * 60) * 1000),
    };
  }

  async verificar(token: string): Promise<ClaimsSesion> {
    const coincide = /^(access|refresh)\.(jti-\d+)$/.exec(token);
    if (!coincide) {
      throw new TokenInvalido();
    }
    const emitido = this.emitidos.find((item) => item.jti === coincide[2]);
    if (!emitido) {
      throw new TokenInvalido();
    }
    const ahora = Math.floor(Date.now() / 1000);
    return {
      sub: emitido.usuarioId,
      companyId: emitido.companyId,
      rol: emitido.rol,
      tipo: coincide[1] as ClaimsSesion['tipo'],
      iat: ahora,
      exp: ahora + (coincide[1] === 'access' ? 15 * 60 : 7 * 24 * 60 * 60),
      jti: emitido.jti,
    };
  }

}

interface DatosEmitidos {
  usuarioId: string;
  companyId: string;
  rol: import('../domain/usuario.entity').RolUsuario;
  jti: string;
}

export class RepositorioRefrescosMemoria implements RefreshRepository {
  private readonly registros = new Map<string, RegistroRefresh>();

  async guardar(datos: {
    id: string;
    usuarioId: string;
    companyId: string;
    jti: string;
    expiradoEn: Date;
  }): Promise<void> {
    this.registros.set(datos.jti, { ...datos, revocado: false });
  }

  async buscarVigente(
    jti: string,
    companyId: string,
  ): Promise<RegistroRefresh | null> {
    const registro = this.registros.get(jti);
    if (!registro || registro.companyId !== companyId) {
      return null;
    }
    return { ...registro };
  }

  async revocar(jti: string, companyId: string): Promise<void> {
    const registro = this.registros.get(jti);
    if (registro && registro.companyId === companyId) {
      registro.revocado = true;
    }
  }

  estaRevocado(jti: string): boolean {
    return this.registros.get(jti)?.revocado === true;
  }
}
