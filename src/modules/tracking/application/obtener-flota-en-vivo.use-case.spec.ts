import { ContextoSeguridad } from '../../companies/application/contexto-seguridad';
import { RouteRepository } from '../../routes/domain/route.repository';
import { Ruta } from '../../routes/domain/ruta.entity';
import { Viaje } from '../../trips/domain/viaje.entity';
import { ViajeRepository } from '../../trips/domain/viaje.repository';
import { Ubicacion } from '../domain/ubicacion.entity';
import { UbicacionRepository } from '../domain/ubicacion.repository';
import { ObtenerFlotaEnVivo } from './obtener-flota-en-vivo.use-case';

function crearUbicacionRepoMemoria(ubicaciones: Ubicacion[]): UbicacionRepository {
  return {
    async registrar(ubicacion) {
      ubicaciones.push(ubicacion);
      return ubicacion;
    },
    async obtenerUltimaPorViaje(companyId, viajeId) {
      const filtrados = ubicaciones.filter(
        (u) => u.companyId === companyId && u.viajeId === viajeId,
      );
      return filtrados.length > 0 ? filtrados[filtrados.length - 1] : null;
    },
  };
}

function crearViajeRepoMemoria(viajes: Viaje[]): ViajeRepository {
  return {
    async listar(companyId) {
      return viajes.filter((v) => v.companyId === companyId);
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

function crearRouteRepoMemoria(rutas: Ruta[]): RouteRepository {
  return {
    async listarActivas(companyId) {
      return rutas.filter((r) => r.companyId === companyId);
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
    async listarParadas() {
      return [];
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

describe('ObtenerFlotaEnVivo (T-27, RF-27, RF-40)', () => {
  const contexto: ContextoSeguridad = {
    companyId: 'comp-1',
    rol: 'administrador',
  };

  function crearViaje(
    id: string,
    companyId: string,
    estado: 'programado' | 'en_curso' | 'completado',
  ): Viaje {
    const viaje = Viaje.crear({
      id,
      companyId,
      rutaId: 'ruta-1',
      busId: `bus-${id}`,
      conductorId: `cond-${id}`,
      fechaHoraSalida: new Date('2026-12-10T08:00:00.000Z'),
      fechaHoraLlegada: new Date('2026-12-10T10:00:00.000Z'),
      precio: 1.5,
    });
    if (estado === 'en_curso') viaje.iniciar();
    if (estado === 'completado') {
      viaje.iniciar();
      viaje.completar();
    }
    return viaje;
  }

  it('lista solo los viajes en curso de la compañía con su última ubicación', async () => {
    const ruta = Ruta.crear({
      id: 'ruta-1',
      companyId: 'comp-1',
      nombre: 'Tosagua - Chone',
      origen: 'Tosagua',
      destino: 'Chone',
    });
    const viajes = [
      crearViaje('v-1', 'comp-1', 'en_curso'),
      crearViaje('v-2', 'comp-1', 'en_curso'),
      crearViaje('v-3', 'comp-1', 'programado'),
      crearViaje('v-4', 'comp-2', 'en_curso'),
    ];
    const ubicaciones = [
      Ubicacion.crear({
        id: 'ubi-1',
        companyId: 'comp-1',
        viajeId: 'v-1',
        conductorId: 'cond-v-1',
        latitud: -0.784,
        longitud: -80.236,
        velocidadKmh: 48,
        consentimientoOtorgado: true,
        registradoEn: new Date('2026-12-10T08:15:00.000Z'),
      }),
    ];

    const caso = new ObtenerFlotaEnVivo(
      crearUbicacionRepoMemoria(ubicaciones),
      crearViajeRepoMemoria(viajes),
      crearRouteRepoMemoria([ruta]),
    );

    const flota = await caso.ejecutar(contexto);

    expect(flota).toHaveLength(2);
    expect(flota[0]).toMatchObject({
      viajeId: 'v-1',
      nombreRuta: 'Tosagua - Chone',
      latitud: -0.784,
      longitud: -80.236,
      velocidadKmh: 48,
    });
    expect(flota[1]).toMatchObject({
      viajeId: 'v-2',
      latitud: null,
      longitud: null,
      registradoEn: null,
    });
  });
});
