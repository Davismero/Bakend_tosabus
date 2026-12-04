import { ContextoSeguridad } from '../../companies/application/contexto-seguridad';
import { Notificacion } from '../domain/notificacion.entity';
import { NotificacionRepository } from '../domain/notificacion.repository';

/**
 * Lista las notificaciones del usuario dentro de su compañía (T-34, RF-29, RF-40).
 */
export class ListarNotificaciones {
  constructor(private readonly repositorio: NotificacionRepository) {}

  async ejecutar(
    usuarioId: string,
    contexto: ContextoSeguridad,
  ): Promise<Notificacion[]> {
    return this.repositorio.listarPorUsuario(contexto.companyId, usuarioId);
  }
}
