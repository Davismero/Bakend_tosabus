import { Boleto } from '../../bookings/domain/boleto.entity';
import { BoletoRepository } from '../../bookings/domain/boleto.repository';
import { ContextoSeguridad } from '../../companies/application/contexto-seguridad';
import { Parada } from '../../routes/domain/parada.entity';
import { RouteRepository } from '../../routes/domain/route.repository';
import { Viaje } from '../../trips/domain/viaje.entity';
import { ViajeRepository } from '../../trips/domain/viaje.repository';
import { Notificacion } from '../domain/notificacion.entity';
import { NotificacionRepository } from '../domain/notificacion.repository';
import { FcmPruebasAdapter } from '../infrastructure/fcm-pruebas.adapter';
import { EnviarNotificacion } from './enviar-notificacion.use-case';
import { EnviarRecordatorioSalida } from './enviar-recordatorio-salida.use-case';
import { NotificarCercaniaBus } from './notificar-cercania-bus.use-case';
import { NotificarNovedadViaje } from './notificar-novedad-viaje.use-case';

function crearNotificacionRepoMemoria(): {
  repo: NotificacionRepository;
  items: Notificacion[];
} {
  const items: Notificacion[] = [];
  return {
    items,
    repo: {
      async guardar(n) {
        items.push(n);
        return n;
      },
      async actualizar(n) {
        return n;
      },
      async listarPorUsuario(companyId, usuarioId) {
        return items.filter(
          (n) => n.companyId === companyId && n.usuarioId === usuarioId,
        );
      },
      async guardarTokenDispositivo() {},
      async obtenerTokensPorUsuario() {
        return ['token-demo'];
      },
    },
  };
}

function crearViajeRepo(viajes: Viaje[]): ViajeRepository {
  return {
    async listar() {
      return [];
    },
    async buscarPorId(companyId, id) {
      return viajes.find((v) => v.id === id && v.companyId === companyId) ?? null;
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

function crearBoletoRepo(boletos: Boleto[]): BoletoRepository {
  return {
    async listar(companyId, filtros) {
      return boletos.filter(
        (b) =>
          b.companyId === companyId &&
          (!filtros?.viajeId || b.viajeId === filtros.viajeId),
      );
    },
    async buscarPorId() {
      return null;
    },
    async buscarPorCodigoQR() {
      return null;
    },
    async existeAsientoOcupado() {
      return false;
    },
    async guardar(b) {
      return b;
    },
    async actualizar(b) {
      return b;
    },
    async listarReservadasVencidas() {
      return [];
    },
  };
}

function crearRouteRepo(paradas: Parada[]): RouteRepository {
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

describe('Avisos y recordatorios de viaje (T-35, T-36, RF-30, RF-31)', () => {
  const contexto: ContextoSeguridad = {
    companyId: 'comp-1',
    rol: 'administrador',
  };

  const viaje = Viaje.crear({
    id: 'viaje-1',
    companyId: 'comp-1',
    rutaId: 'ruta-1',
    busId: 'bus-1',
    conductorId: 'cond-1',
    fechaHoraSalida: new Date('2026-12-10T08:00:00.000Z'),
    fechaHoraLlegada: new Date('2026-12-10T10:00:00.000Z'),
    precio: 2.0,
  });

  const boletos = [
    Boleto.restaurar({
      id: 'b-1',
      companyId: 'comp-1',
      viajeId: 'viaje-1',
      pasajeroId: 'pas-1',
      numeroAsiento: 1,
      estado: 'emitido',
      codigoQR: 'TSB-ABCD1234-EFGH5678',
      creadoEn: new Date(),
    }),
    Boleto.restaurar({
      id: 'b-2',
      companyId: 'comp-1',
      viajeId: 'viaje-1',
      pasajeroId: 'pas-1',
      numeroAsiento: 2,
      estado: 'emitido',
      codigoQR: 'TSB-ABCD1234-EFGH9999',
      creadoEn: new Date(),
    }),
    Boleto.restaurar({
      id: 'b-3',
      companyId: 'comp-1',
      viajeId: 'viaje-1',
      pasajeroId: 'pas-2',
      numeroAsiento: 3,
      estado: 'cancelado',
      creadoEn: new Date(),
    }),
  ];

  it('T-35: notifica novedades de horario/retraso/cancelación sin duplicar por pasajero', async () => {
    const { repo, items } = crearNotificacionRepoMemoria();
    const enviar = new EnviarNotificacion(repo, new FcmPruebasAdapter());
    const caso = new NotificarNovedadViaje(
      crearViajeRepo([viaje]),
      crearBoletoRepo(boletos),
      enviar,
    );

    const res = await caso.ejecutar(
      {
        viajeId: 'viaje-1',
        tipoNovedad: 'retraso',
        detalle: 'Retraso de 15 minutos por lluvia.',
      },
      contexto,
    );

    expect(res.pasajerosNotificados).toBe(1);
    expect(items).toHaveLength(1);
    expect(items[0].titulo).toBe('Aviso de retraso en tu viaje');
  });

  it('T-36: envía recordatorio de salida a pasajeros activos', async () => {
    const { repo, items } = crearNotificacionRepoMemoria();
    const enviar = new EnviarNotificacion(repo, new FcmPruebasAdapter());
    const caso = new EnviarRecordatorioSalida(
      crearViajeRepo([viaje]),
      crearBoletoRepo(boletos),
      enviar,
    );

    const res = await caso.ejecutar(
      { viajeId: 'viaje-1', minutosAnticipacion: 20 },
      contexto,
    );

    expect(res.pasajerosNotificados).toBe(1);
    expect(items[0].tipo).toBe('recordatorio_salida');
    expect(items[0].cuerpo).toContain('20 minutos');
  });

  it('T-36: envía aviso de cercanía cuando el bus está dentro del radio de una parada', async () => {
    const { repo, items } = crearNotificacionRepoMemoria();
    const enviar = new EnviarNotificacion(repo, new FcmPruebasAdapter());
    const parada = Parada.crear({
      id: 'par-1',
      companyId: 'comp-1',
      rutaId: 'ruta-1',
      nombre: 'Terminal Tosagua',
      direccion: 'Centro',
      latitud: -0.784,
      longitud: -80.236,
      orden: 1,
    });
    const caso = new NotificarCercaniaBus(
      crearViajeRepo([viaje]),
      crearRouteRepo([parada]),
      crearBoletoRepo(boletos),
      enviar,
    );

    const fueraDeRadio = await caso.ejecutar(
      { viajeId: 'viaje-1', latitudBus: -0.9, longitudBus: -80.4, radioKm: 1 },
      contexto,
    );
    expect(fueraDeRadio.pasajerosNotificados).toBe(0);

    const cerca = await caso.ejecutar(
      {
        viajeId: 'viaje-1',
        latitudBus: -0.785,
        longitudBus: -80.2365,
        radioKm: 1,
      },
      contexto,
    );
    expect(cerca.paradaCercana).toBe('Terminal Tosagua');
    expect(cerca.pasajerosNotificados).toBe(1);
    expect(items[0].tipo).toBe('bus_cercano');
  });
});
