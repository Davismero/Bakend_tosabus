/**
 * Puerto de salida para envío de notificaciones push (FCM) (T-34, RF-29).
 * Toda comunicación con Firebase Cloud Messaging ocurre detrás de esta interfaz (§8).
 */
export interface MensajePush {
  tokens: string[];
  titulo: string;
  cuerpo: string;
  datos?: Record<string, string>;
}

export interface ResultadoEnvioPush {
  enviados: number;
  modoPruebas: boolean;
}

export interface NotificadorPushPort {
  enviar(mensaje: MensajePush): Promise<ResultadoEnvioPush>;
}
