import { Notificacion } from './notificacion.entity';

/**
 * Puerto de persistencia del módulo notifications (T-34, RF-29, RF-40).
 */
export interface NotificacionRepository {
  guardar(notificacion: Notificacion): Promise<Notificacion>;

  actualizar(notificacion: Notificacion): Promise<Notificacion | null>;

  listarPorUsuario(
    companyId: string,
    usuarioId: string,
  ): Promise<Notificacion[]>;

  guardarTokenDispositivo(
    companyId: string,
    usuarioId: string,
    tokenFcm: string,
    plataforma: string,
  ): Promise<void>;

  obtenerTokensPorUsuario(
    companyId: string,
    usuarioId: string,
  ): Promise<string[]>;
}
