import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { UserRepository } from '../domain/user.repository';
import { validarLongitudContrasena } from '../domain/usuario.entity';
import { TokenInvalido } from './errores-aplicacion';
import { PasswordHasher } from './password-hasher';
import { RecuperacionRepository } from './recuperacion.repository';

function hashTokenSha256(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

export interface ResultadoSolicitudRecuperacion {
  mensaje: string;
  /** Solo se devuelve en entornos de prueba/demo para poder probar sin servidor SMTP. */
  tokenPruebas?: string;
}

/**
 * Solicita un token de recuperación de contraseña por correo (T-39, RF-03, RF-40).
 */
export class SolicitarRecuperacionContrasena {
  constructor(
    private readonly usuarios: UserRepository,
    private readonly recuperacion: RecuperacionRepository,
    private readonly generarToken: () => string = () =>
      randomBytes(24).toString('hex'),
    private readonly ahora: () => Date = () => new Date(),
  ) {}

  async ejecutar(datos: {
    correo: string;
    companyId: string;
  }): Promise<ResultadoSolicitudRecuperacion> {
    const usuario = await this.usuarios.buscarPorCorreo(
      datos.correo,
      datos.companyId,
    );

    const mensaje =
      'Si el correo existe en la compañía, recibirás un enlace para restablecer tu contraseña.';
    if (!usuario || !usuario.estaActivo) {
      return { mensaje };
    }

    const tokenPlano = this.generarToken();
    const expiraEn = new Date(this.ahora().getTime() + 30 * 60_000);
    await this.recuperacion.guardarToken({
      id: randomUUID(),
      companyId: datos.companyId,
      usuarioId: usuario.id,
      hashToken: hashTokenSha256(tokenPlano),
      expiraEn,
    });

    const esProduccion = process.env.NODE_ENV === 'production';
    return {
      mensaje,
      ...(esProduccion ? {} : { tokenPruebas: tokenPlano }),
    };
  }
}

/**
 * Valida el token de recuperación y actualiza la contraseña con hash bcrypt (T-39, RF-03, RF-40).
 */
export class RestablecerContrasena {
  constructor(
    private readonly usuarios: UserRepository,
    private readonly recuperacion: RecuperacionRepository,
    private readonly hasher: PasswordHasher,
    private readonly ahora: () => Date = () => new Date(),
  ) {}

  async ejecutar(datos: {
    token: string;
    nuevaContrasena: string;
    companyId: string;
  }): Promise<void> {
    validarLongitudContrasena(datos.nuevaContrasena);
    const ahora = this.ahora();
    const registro = await this.recuperacion.buscarTokenValido(
      hashTokenSha256(datos.token.trim()),
      datos.companyId,
      ahora,
    );
    if (!registro) {
      throw new TokenInvalido();
    }

    const usuario = await this.usuarios.buscarPorId(
      registro.usuarioId,
      datos.companyId,
    );
    if (!usuario || !usuario.estaActivo) {
      throw new TokenInvalido();
    }

    const nuevoHash = await this.hasher.hash(datos.nuevaContrasena);
    usuario.cambiarHashContrasena(nuevoHash);
    await this.usuarios.actualizar(usuario);
    await this.recuperacion.marcarUsado(registro.id, datos.companyId, ahora);
  }
}
