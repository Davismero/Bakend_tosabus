import { randomUUID } from 'node:crypto';
import { ContextoSeguridad } from '../../companies/application/contexto-seguridad';
import {
  Notificacion,
  TipoNotificacion,
} from '../domain/notificacion.entity';
import { NotificacionRepository } from '../domain/notificacion.repository';
import { NotificadorPushPort } from '../domain/notificador-push.port';

export interface EntradaEnviarNotificacion {
  usuarioId: string;
  tipo: TipoNotificacion;
  titulo: string;
  cuerpo: string;
  referenciaId?: string;
}

/**
 * Caso de uso para persistir y despachar una notificación push vía puerto FCM (T-34, RF-29, RF-40).
 */
export class EnviarNotificacion {
  constructor(
    private readonly repositorio: NotificacionRepository,
    private readonly push: NotificadorPushPort,
    private readonly generarId: () => string = () => randomUUID(),
  ) {}

  async ejecutar(
    entrada: EntradaEnviarNotificacion,
    contexto: ContextoSeguridad,
  ): Promise<Notificacion> {
    const notificacion = Notificacion.crear({
      id: this.generarId(),
      companyId: contexto.companyId,
      usuarioId: entrada.usuarioId,
      tipo: entrada.tipo,
      titulo: entrada.titulo,
      cuerpo: entrada.cuerpo,
      referenciaId: entrada.referenciaId,
    });

    const guardada = await this.repositorio.guardar(notificacion);
    const tokens = await this.repositorio.obtenerTokensPorUsuario(
      contexto.companyId,
      entrada.usuarioId,
    );

    try {
      await this.push.enviar({
        tokens,
        titulo: guardada.titulo,
        cuerpo: guardada.cuerpo,
        datos: {
          notificacionId: guardada.id,
          tipo: guardada.tipo,
          ...(guardada.referenciaId
            ? { referenciaId: guardada.referenciaId }
            : {}),
        },
      });
      guardada.marcarEnviada();
    } catch {
      guardada.marcarFallida();
    }

    return (await this.repositorio.actualizar(guardada)) ?? guardada;
  }
}
