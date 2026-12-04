import { Ubicacion } from '../domain/ubicacion.entity';

/**
 * Puerto de salida para retransmitir ubicaciones en vivo a pasajeros (T-24, RF-25).
 * La capa de aplicación no depende de Socket.IO ni de NestJS WebSockets (§8 de AGENTS.md).
 */
export interface UbicacionBroadcaster {
  emitirUbicacion(ubicacion: Ubicacion): void;
}
