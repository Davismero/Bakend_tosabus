import {
  MensajePush,
  NotificadorPushPort,
  ResultadoEnvioPush,
} from '../domain/notificador-push.port';

/**
 * Adaptador de notificaciones push en modo de pruebas (T-34, RF-29).
 * Simula el envío hacia Firebase Cloud Messaging sin requerir credenciales reales.
 */
export class FcmPruebasAdapter implements NotificadorPushPort {
  async enviar(mensaje: MensajePush): Promise<ResultadoEnvioPush> {
    return {
      enviados: mensaje.tokens.length,
      modoPruebas: true,
    };
  }
}
