import { Inject, Injectable, UnauthorizedException } from '@nestjs/common';
import {
  ConnectedSocket,
  MessageBody,
  OnGatewayConnection,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import type { Server, Socket } from 'socket.io';
import type { TokenIssuer } from '../../../auth/application/token-issuer';
import { TOKEN_ISSUER } from '../../../auth/infrastructure/tokens';
import { UbicacionBroadcaster } from '../../application/ubicacion-broadcaster';
import { Ubicacion } from '../../domain/ubicacion.entity';

interface SocketConCompania extends Socket {
  data: {
    companyId?: string;
    rol?: string;
  };
}

export function salaViaje(companyId: string, viajeId: string): string {
  return `${companyId}:${viajeId}`;
}

function extraerToken(client: Socket): string | null {
  const authToken = client.handshake?.auth?.token;
  if (typeof authToken === 'string' && authToken.trim().length > 0) {
    return authToken.replace(/^Bearer\s+/i, '').trim();
  }
  const header = client.handshake?.headers?.authorization;
  if (typeof header === 'string' && header.startsWith('Bearer ')) {
    return header.slice('Bearer '.length).trim();
  }
  return null;
}

/**
 * Gateway Socket.IO para retransmitir ubicación en vivo a pasajeros (T-24, RF-25, RF-40).
 * El `companyId` se extrae siempre del JWT verificado, nunca del payload del cliente.
 */
@Injectable()
@WebSocketGateway({ namespace: '/tracking', cors: { origin: '*' } })
export class TrackingGateway
  implements OnGatewayConnection, UbicacionBroadcaster
{
  @WebSocketServer()
  server!: Server;

  constructor(
    @Inject(TOKEN_ISSUER) private readonly tokenIssuer: TokenIssuer,
  ) {}

  async handleConnection(client: SocketConCompania): Promise<void> {
    const token = extraerToken(client);
    if (!token) {
      client.disconnect(true);
      return;
    }
    try {
      const claims = await this.tokenIssuer.verificar(token);
      client.data.companyId = claims.companyId;
      client.data.rol = claims.rol;
    } catch {
      client.disconnect(true);
    }
  }

  @SubscribeMessage('suscribirse_viaje')
  async suscribirseViaje(
    @ConnectedSocket() client: SocketConCompania,
    @MessageBody() payload: { viajeId?: string },
  ): Promise<{ ok: boolean; sala?: string }> {
    const companyId = client.data?.companyId;
    if (!companyId) {
      throw new UnauthorizedException('Conexión no autenticada');
    }
    const viajeId = payload?.viajeId?.trim();
    if (!viajeId) {
      return { ok: false };
    }
    const sala = salaViaje(companyId, viajeId);
    await client.join(sala);
    return { ok: true, sala };
  }

  @SubscribeMessage('desuscribirse_viaje')
  async desuscribirseViaje(
    @ConnectedSocket() client: SocketConCompania,
    @MessageBody() payload: { viajeId?: string },
  ): Promise<{ ok: boolean }> {
    const companyId = client.data?.companyId;
    const viajeId = payload?.viajeId?.trim();
    if (!companyId || !viajeId) {
      return { ok: false };
    }
    await client.leave(salaViaje(companyId, viajeId));
    return { ok: true };
  }

  emitirUbicacion(ubicacion: Ubicacion): void {
    if (!this.server) {
      return;
    }
    this.server
      .to(salaViaje(ubicacion.companyId, ubicacion.viajeId))
      .emit('ubicacion_actualizada', {
        id: ubicacion.id,
        viajeId: ubicacion.viajeId,
        conductorId: ubicacion.conductorId,
        latitud: ubicacion.latitud,
        longitud: ubicacion.longitud,
        velocidadKmh: ubicacion.velocidadKmh,
        registradoEn: ubicacion.registradoEn.toISOString(),
      });
  }
}
