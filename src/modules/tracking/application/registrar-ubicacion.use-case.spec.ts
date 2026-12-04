import { ContextoSeguridad } from '../../companies/application/contexto-seguridad';
import { Viaje } from '../../trips/domain/viaje.entity';
import { ViajeRepository } from '../../trips/domain/viaje.repository';
import { ErrorDominioUbicacion, Ubicacion } from '../domain/ubicacion.entity';
import { UbicacionRepository } from '../domain/ubicacion.repository';
import {
  ConsentimientoRequerido,
  ViajeNoEnCurso,
  ViajeTrackingNoEncontrado,
} from './errores-aplicacion';
import { RegistrarUbicacion } from './registrar-ubicacion.use-case';

function crearUbicacionRepoMemoria(): UbicacionRepository {
  const registros: Ubicacion[] = [];
  return {
    async registrar(ubicacion) {
      registros.push(ubicacion);
      return ubicacion;
    },
    async obtenerUltimaPorViaje(companyId, viajeId) {
      const filtrados = registros.filter(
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

describe('RegistrarUbicacion (T-23, RF-24, RF-28, RF-40)', () => {
  const contexto: ContextoSeguridad = {
    companyId: 'comp-1',
    rol: 'conductor',
  };

  function viajeEnEstado(estado: 'programado' | 'en_curso' | 'completado'): Viaje {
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
    if (estado === 'en_curso') viaje.iniciar();
    if (estado === 'completado') {
      viaje.iniciar();
      viaje.completar();
    }
    return viaje;
  }

  it('registra la ubicación cuando hay consentimiento y el viaje está en curso', async () => {
    const ubicaciones = crearUbicacionRepoMemoria();
    const viajes = crearViajeRepoMemoria([viajeEnEstado('en_curso')]);
    const emitidas: Ubicacion[] = [];
    const caso = new RegistrarUbicacion(ubicaciones, viajes, () => 'ubi-1', {
      emitirUbicacion(u) {
        emitidas.push(u);
      },
    });

    const res = await caso.ejecutar(
      {
        viajeId: 'viaje-1',
        conductorId: 'cond-1',
        latitud: -0.7856,
        longitud: -80.2367,
        consentimientoOtorgado: true,
        velocidadKmh: 50,
      },
      contexto,
    );

    expect(res.id).toBe('ubi-1');
    expect(res.latitud).toBe(-0.7856);
    expect(res.consentimientoOtorgado).toBe(true);
    expect(emitidas).toHaveLength(1);
    expect(emitidas[0].id).toBe('ubi-1');
  });

  it('rechaza si el conductor no dio consentimiento (RF-28)', async () => {
    const ubicaciones = crearUbicacionRepoMemoria();
    const viajes = crearViajeRepoMemoria([viajeEnEstado('en_curso')]);
    const caso = new RegistrarUbicacion(ubicaciones, viajes);

    await expect(
      caso.ejecutar(
        {
          viajeId: 'viaje-1',
          conductorId: 'cond-1',
          latitud: -0.7856,
          longitud: -80.2367,
          consentimientoOtorgado: false,
        },
        contexto,
      ),
    ).rejects.toThrow(ConsentimientoRequerido);
  });

  it('rechaza si el viaje no está en curso (RF-28)', async () => {
    const ubicaciones = crearUbicacionRepoMemoria();
    const viajes = crearViajeRepoMemoria([viajeEnEstado('programado')]);
    const caso = new RegistrarUbicacion(ubicaciones, viajes);

    await expect(
      caso.ejecutar(
        {
          viajeId: 'viaje-1',
          conductorId: 'cond-1',
          latitud: -0.7856,
          longitud: -80.2367,
          consentimientoOtorgado: true,
        },
        contexto,
      ),
    ).rejects.toThrow(ViajeNoEnCurso);
  });

  it('rechaza coordenadas inválidas y viajes de otra compañía (RF-40)', async () => {
    const ubicaciones = crearUbicacionRepoMemoria();
    const viajes = crearViajeRepoMemoria([viajeEnEstado('en_curso')]);
    const caso = new RegistrarUbicacion(ubicaciones, viajes);

    await expect(
      caso.ejecutar(
        {
          viajeId: 'viaje-1',
          conductorId: 'cond-1',
          latitud: 120,
          longitud: -80.2367,
          consentimientoOtorgado: true,
        },
        contexto,
      ),
    ).rejects.toThrow(ErrorDominioUbicacion);

    await expect(
      caso.ejecutar(
        {
          viajeId: 'viaje-1',
          conductorId: 'cond-1',
          latitud: -0.78,
          longitud: -80.23,
          consentimientoOtorgado: true,
        },
        { companyId: 'comp-otra', rol: 'conductor' },
      ),
    ).rejects.toThrow(ViajeTrackingNoEncontrado);
  });
});
