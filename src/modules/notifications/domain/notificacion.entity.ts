import { ErrorDominioNotificacion } from './errores-dominio';

export type TipoNotificacion =
  | 'reserva_creada'
  | 'pago_confirmado'
  | 'pago_rechazado'
  | 'cambio_horario'
  | 'recordatorio_salida'
  | 'bus_cercano';

export type EstadoEnvioNotificacion = 'pendiente' | 'enviada' | 'fallida';

function textoObligatorio(valor: string, mensaje: string): string {
  if (typeof valor !== 'string' || valor.trim().length === 0) {
    throw new ErrorDominioNotificacion(mensaje);
  }
  return valor.trim();
}

/**
 * Entidad Notificacion del dominio TosaBus (T-34, RF-29).
 * Reglas puras sin NestJS, ORM ni SDKs externos (§8).
 */
export class Notificacion {
  private constructor(
    readonly id: string,
    readonly companyId: string,
    readonly usuarioId: string,
    readonly tipo: TipoNotificacion,
    readonly titulo: string,
    readonly cuerpo: string,
    private estado: EstadoEnvioNotificacion,
    readonly referenciaId: string | undefined,
    private leida: boolean,
    readonly creadoEn: Date,
    private enviadoEn: Date | undefined,
  ) {}

  static crear(datos: {
    id: string;
    companyId: string;
    usuarioId: string;
    tipo: TipoNotificacion;
    titulo: string;
    cuerpo: string;
    referenciaId?: string;
    ahora?: Date;
  }): Notificacion {
    return new Notificacion(
      textoObligatorio(datos.id, 'El ID de la notificación es obligatorio'),
      textoObligatorio(datos.companyId, 'El ID de la compañía es obligatorio'),
      textoObligatorio(datos.usuarioId, 'El ID del usuario es obligatorio'),
      datos.tipo,
      textoObligatorio(datos.titulo, 'El título de la notificación es obligatorio'),
      textoObligatorio(datos.cuerpo, 'El cuerpo de la notificación es obligatorio'),
      'pendiente',
      datos.referenciaId?.trim() || undefined,
      false,
      datos.ahora ?? new Date(),
      undefined,
    );
  }

  static restaurar(datos: {
    id: string;
    companyId: string;
    usuarioId: string;
    tipo: TipoNotificacion;
    titulo: string;
    cuerpo: string;
    estado: EstadoEnvioNotificacion;
    referenciaId?: string;
    leida: boolean;
    creadoEn: Date;
    enviadoEn?: Date;
  }): Notificacion {
    return new Notificacion(
      datos.id,
      datos.companyId,
      datos.usuarioId,
      datos.tipo,
      datos.titulo,
      datos.cuerpo,
      datos.estado,
      datos.referenciaId,
      datos.leida,
      datos.creadoEn,
      datos.enviadoEn,
    );
  }

  get estadoEnvio(): EstadoEnvioNotificacion {
    return this.estado;
  }

  get estaLeida(): boolean {
    return this.leida;
  }

  get fechaEnvio(): Date | undefined {
    return this.enviadoEn;
  }

  marcarEnviada(ahora: Date = new Date()): void {
    this.estado = 'enviada';
    this.enviadoEn = ahora;
  }

  marcarFallida(): void {
    this.estado = 'fallida';
  }

  marcarLeida(): void {
    this.leida = true;
  }
}
