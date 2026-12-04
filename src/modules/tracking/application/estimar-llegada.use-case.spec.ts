import { ContextoSeguridad } from '../../companies/application/contexto-seguridad';
import { Parada } from '../../routes/domain/parada.entity';
import { RouteRepository } from '../../routes/domain/route.repository';
import { Viaje } from '../../trips/domain/viaje.entity';
import { ViajeRepository } from '../../trips/domain/viaje.repository';
import { Ubicacion } from '../domain/ubicacion.entity';
import { UbicacionRepository } from '../domain/ubicacion.repository';
import {
  ParadaTrackingNoEncontrada,
  UbicacionNoDisponible,
  ViajeTrackingNoEncontrado,
} from './errores-aplicacion';
import { EstimarLlegadaParada } from './estimar-llegada.use-case';

function crearUbicacionRepoMemoria(ubicacionesIniciales: Ubicacion[]): UbicacionRepository {
  return {
    async registrar(ubicacion) {
      ubicacionesIniciales.push(ubicacion);
      return ubicacion;
    },
    async obtenerUltimaPorViaje(companyId, viajeId) {
      const filtrados = ubicacionesIniciales.filter(
        (u) => u.companyId === companyId && u.viajeId === viajeId,
      );
      return filtrados.length > 0 ? filtrados[filtrados.length - 1] : null;
    },
  };
}

function crearViajeRepoMemoria(viajes: Viaje[]): ViajeRepository {
  const mapa = new Map(viajes.map((v) => [v.id, v]));
  return {
    async listar() {
      return [];
    },
    async buscarPorId(companyId, id) {
      const v = mapa.get(id);
      return v && v.companyId === companyId ? v : null;
    },
    async existeCruceBus() {
      return false;
    },
    async existeCruceConductor() {
      return false;
    },
    async guardar(v) {
      return v;
    },
    async actualizar(v) {
      return v;
    },
  };
}

function crearRouteRepoMemoria(paradas: Parada[]): RouteRepository {
  return {
    async listarActivas() {
      return [];
    },
    async buscarPorId() {
      return null;
    },
    async guardar(r) {
      return r;
    },
    async actualizar(r) {
      return r;
    },
    async desactivar() {
      return null;
    },
    async listarParadas(companyId, rutaId) {
      return paradas.filter(
        (p) => p.companyId === companyId && p.rutaId === rutaId,
      );
    },
    async guardarParada(p) {
      return p;
    },
    async actualizarParada(p) {
      return p;
    },
    async eliminarParada() {},
    async reordenarParadas() {},
  };
}

describe('EstimarLlegadaParada (T-26, RF-26, RF-40)', () => {
  const contexto: ContextoSeguridad = {
    companyId: 'comp-1',
    rol: 'pasajero',
  };

  function crearViajeActivo(): Viaje {
    const viaje = Viaje.crear({
      id: 'viaje-1',
      companyId: 'comp-1',
      rutaId: 'ruta-1',
      busId: 'bus-1',
      conductorId: 'cond-1',
      fechaHoraSalida: new Date('2026-12-10T08:00:00.000Z'),
      fechaHoraLlegada: new Date('2026-12-10T10:00:00.000Z'),
      precio: 1.5,
    });
    viaje.iniciar();
    return viaje;
  }

  function crearParadaDemo(): Parada {
    return Parada.crear({
      id: 'parada-1',
      companyId: 'comp-1',
      rutaId: 'ruta-1',
      nombre: 'Terminal Calceta',
      direccion: 'Av. Principal',
      latitud: -0.846,
      longitud: -80.163,
      orden: 2,
    });
  }

  function crearUbicacionDemo(): Ubicacion {
    return Ubicacion.crear({
      id: 'ubi-1',
      companyId: 'comp-1',
      viajeId: 'viaje-1',
      conductorId: 'cond-1',
      latitud: -0.784,
      longitud: -80.236,
      consentimientoOtorgado: true,
      velocidadKmh: 50,
      registradoEn: new Date('2026-12-10T08:15:00.000Z'),
    });
  }

  it('estima distancia y tiempo de llegada a una parada de la ruta', async () => {
    const caso = new EstimarLlegadaParada(
      crearUbicacionRepoMemoria([crearUbicacionDemo()]),
      crearViajeRepoMemoria([crearViajeActivo()]),
      crearRouteRepoMemoria([crearParadaDemo()]),
    );

    const res = await caso.ejecutar('viaje-1', 'parada-1', contexto);

    expect(res.viajeId).toBe('viaje-1');
    expect(res.paradaId).toBe('parada-1');
    expect(res.nombreParada).toBe('Terminal Calceta');
    expect(res.distanciaKm).toBeGreaterThan(9);
    expect(res.minutosEstimados).toBeGreaterThan(0);
    expect(res.actualizadoEn).toEqual(new Date('2026-12-10T08:15:00.000Z'));
  });

  it('rechaza si el viaje no existe o pertenece a otra compañía (RF-40)', async () => {
    const caso = new EstimarLlegadaParada(
      crearUbicacionRepoMemoria([crearUbicacionDemo()]),
      crearViajeRepoMemoria([crearViajeActivo()]),
      crearRouteRepoMemoria([crearParadaDemo()]),
    );

    await expect(
      caso.ejecutar('viaje-1', 'parada-1', {
        companyId: 'comp-2',
        rol: 'pasajero',
      }),
    ).rejects.toThrow(ViajeTrackingNoEncontrado);
  });

  it('rechaza si la parada no pertenece a la ruta del viaje', async () => {
    const caso = new EstimarLlegadaParada(
      crearUbicacionRepoMemoria([crearUbicacionDemo()]),
      crearViajeRepoMemoria([crearViajeActivo()]),
      crearRouteRepoMemoria([crearParadaDemo()]),
    );

    await expect(
      caso.ejecutar('viaje-1', 'parada-inexistente', contexto),
    ).rejects.toThrow(ParadaTrackingNoEncontrada);
  });

  it('rechaza si el viaje aún no tiene ubicación registrada', async () => {
    const caso = new EstimarLlegadaParada(
      crearUbicacionRepoMemoria([]),
      crearViajeRepoMemoria([crearViajeActivo()]),
      crearRouteRepoMemoria([crearParadaDemo()]),
    );

    await expect(
      caso.ejecutar('viaje-1', 'parada-1', contexto),
    ).rejects.toThrow(UbicacionNoDisponible);
  });
});
