import { ContextoSeguridad } from '../../companies/application/contexto-seguridad';
import { ErrorDominioNotificacion } from '../domain/errores-dominio';
import { NotificacionRepository } from '../domain/notificacion.repository';

export interface EntradaRegistrarTokenDispositivo {
  usuarioId: string;
  tokenFcm: string;
  plataforma?: string;
}

/**
 * Registra o actualiza el token FCM de un dispositivo dentro de la compañía (T-34, RF-29, RF-40).
 */
export class RegistrarTokenDispositivo {
  constructor(private readonly repositorio: NotificacionRepository) {}

  async ejecutar(
    entrada: EntradaRegistrarTokenDispositivo,
    contexto: ContextoSeguridad,
  ): Promise<void> {
    const usuarioId = entrada.usuarioId?.trim();
    const tokenFcm = entrada.tokenFcm?.trim();
    if (!usuarioId) {
      throw new ErrorDominioNotificacion('El ID del usuario es obligatorio');
    }
    if (!tokenFcm) {
      throw new ErrorDominioNotificacion('El token FCM es obligatorio');
    }
    await this.repositorio.guardarTokenDispositivo(
      contexto.companyId,
      usuarioId,
      tokenFcm,
      entrada.plataforma?.trim() || 'android',
    );
  }
}
