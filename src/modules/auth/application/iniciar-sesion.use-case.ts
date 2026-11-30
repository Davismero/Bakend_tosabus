import { DURACION_REFRESH_MS, DatosSesion, Sesion } from '../domain/sesion';
import { Usuario, esCorreoValido } from '../domain/usuario.entity';
import { UserRepository } from '../domain/user.repository';
import { CredencialesInvalidas } from './errores-aplicacion';
import { PasswordHasher } from './password-hasher';
import { RefreshRepository } from './refresh.repository';
import { ParTokens, TokenIssuer } from './token-issuer';

/** Resultado público del inicio de sesión (RF-02). Nunca incluye el hash. */
export interface ResultadoInicioSesion extends ParTokens {
  rol: Usuario['rol'];
  companyId: string;
}

/**
 * Inicio de sesión (T-05, RF-02). Busca al usuario por correo en su compañía,
 * compara la contraseña con bcrypt a través del puerto `PasswordHasher` y emite
 * un par access + refresh. El `companyId` y el `rol` de los claims salen siempre
 * de la fila de la base de datos; el cliente nunca los proporciona (RF-40).
 *
 * Ante credenciales erróneas se lanza el mismo error que para un usuario
 * inexistente, para no revelar qué correos están registrados.
 */
export class IniciarSesion {
  constructor(
    private readonly repositorio: UserRepository,
    private readonly hasher: PasswordHasher,
    private readonly emisor: TokenIssuer,
    private readonly refrescos: RefreshRepository,
    private readonly generadorId: () => string = () => crypto.randomUUID(),
  ) {}

  async ejecutar(datos: {
    correo: string;
    contrasena: string;
    companyId: string;
  }): Promise<ResultadoInicioSesion> {
    const correo = datos.correo.trim().toLowerCase();
    if (!esCorreoValido(correo) || datos.contrasena.length === 0) {
      throw new CredencialesInvalidas();
    }

    const usuario = await this.repositorio.buscarPorCorreo(
      correo,
      datos.companyId,
    );

    // Se compara siempre (aun sin usuario) para no filtrar por tiempo de
    // respuesta qué correos existen. El hash de un usuario inexistente nunca
    // coincidirá con la contraseña aportada.
    const hashComparacion =
      usuario?.hashContrasena ??
      '$2b$10$7EqJtq98hPqEX7fNZaFWoO2VQw8jM6Qe7nGZ5wJ0YqHqZCIE6lXqCa';
    const coinciden = await this.hasher.comparar(
      datos.contrasena,
      hashComparacion,
    );

    if (!usuario || !coinciden || !usuario.estaActivo) {
      throw new CredencialesInvalidas();
    }

    const ahora = new Date();
    const datosSesion: DatosSesion = {
      usuarioId: usuario.id,
      companyId: usuario.companyId,
      rol: usuario.rol,
    };
    const sesion = Sesion.crear(datosSesion, 'access', ahora);
    const tokens = await this.emisor.emitir(datosSesion);

    await this.refrescos.guardar({
      id: this.generadorId(),
      usuarioId: usuario.id,
      companyId: usuario.companyId,
      jti: tokens.jti,
      expiradoEn: new Date(ahora.getTime() + DURACION_REFRESH_MS),
    });

    return {
      ...tokens,
      rol: usuario.rol,
      companyId: usuario.companyId,
      expiraEn: sesion.expiraEn,
    };
  }
}
