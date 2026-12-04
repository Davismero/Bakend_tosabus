import { UnauthorizedException } from '@nestjs/common';
import { TokenIssuer } from '../../../auth/application/token-issuer';
import { Ubicacion } from '../../domain/ubicacion.entity';
import { TrackingGateway, salaViaje } from './tracking.gateway';

describe('TrackingGateway (T-24, RF-25, RF-40)', () => {
  const tokenIssuerStub: TokenIssuer = {
    async emitir() {
      throw new Error('No usado');
    },
    async verificar(token: string) {
      if (token === 'jwt-valido') {
        return {
          sub: 'pas-1',
          companyId: 'comp-1',
          rol: 'pasajero',
          tipo: 'access',
          jti: 'jti-1',
          iat: Math.floor(Date.now() / 1000),
          exp: Math.floor(Date.now() / 1000) + 3600,
        };
      }
      throw new Error('Token inválido');
    },
  };

  it('autentica conexión por JWT, suscribe a la sala de la compañía y retransmite ubicación', async () => {
    const gateway = new TrackingGateway(tokenIssuerStub);
    const emitMock = jest.fn();
    const toMock = jest.fn().mockReturnValue({ emit: emitMock });
    gateway.server = { to: toMock } as never;

    const joinMock = jest.fn();
    const disconnectMock = jest.fn();
    const socket = {
      handshake: { auth: { token: 'jwt-valido' }, headers: {} },
      data: {} as { companyId?: string; rol?: string },
      join: joinMock,
      leave: jest.fn(),
      disconnect: disconnectMock,
    };

    await gateway.handleConnection(socket as never);
    expect(disconnectMock).not.toHaveBeenCalled();
    expect(socket.data.companyId).toBe('comp-1');

    const res = await gateway.suscribirseViaje(socket as never, {
      viajeId: 'viaje-1',
    });
    expect(res).toEqual({ ok: true, sala: 'comp-1:viaje-1' });
    expect(joinMock).toHaveBeenCalledWith('comp-1:viaje-1');

    const ubicacion = Ubicacion.crear({
      id: 'ubi-1',
      companyId: 'comp-1',
      viajeId: 'viaje-1',
      conductorId: 'cond-1',
      latitud: -0.7856,
      longitud: -80.2367,
      consentimientoOtorgado: true,
    });
    gateway.emitirUbicacion(ubicacion);

    expect(toMock).toHaveBeenCalledWith(salaViaje('comp-1', 'viaje-1'));
    expect(emitMock).toHaveBeenCalledWith(
      'ubicacion_actualizada',
      expect.objectContaining({
        id: 'ubi-1',
        viajeId: 'viaje-1',
        latitud: -0.7856,
        longitud: -80.2367,
      }),
    );
  });

  it('desconecta sockets sin token válido y rechaza suscripciones sin autenticar', async () => {
    const gateway = new TrackingGateway(tokenIssuerStub);
    const disconnectMock = jest.fn();
    const socketSinToken = {
      handshake: { auth: {}, headers: {} },
      data: {},
      disconnect: disconnectMock,
    };

    await gateway.handleConnection(socketSinToken as never);
    expect(disconnectMock).toHaveBeenCalledWith(true);

    await expect(
      gateway.suscribirseViaje(socketSinToken as never, { viajeId: 'viaje-1' }),
    ).rejects.toThrow(UnauthorizedException);
  });
});
