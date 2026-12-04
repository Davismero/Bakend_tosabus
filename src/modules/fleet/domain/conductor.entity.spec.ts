import { AsignacionConductor } from './asignacion-conductor.entity';
import { Conductor } from './conductor.entity';
import { ErrorDominioConductor } from './errores-dominio';

describe('Conductor y AsignacionConductor (dominio, T-11 RF-33)', () => {
  it('crea un conductor activo normalizando licencia y teléfono', () => {
    const conductor = Conductor.crear({
      id: 'cond-1',
      companyId: 'comp-a',
      nombre: '  Conductor Demo 1  ',
      licencia: ' ec-130045 ',
      telefono: ' 0991234567 ',
    });

    expect(conductor.nombreConductor).toBe('Conductor Demo 1');
    expect(conductor.numeroLicencia).toBe('EC-130045');
    expect(conductor.telefonoContacto).toBe('0991234567');
    expect(conductor.estaActivo).toBe(true);
  });

  it('rechaza nombres o licencias inválidos', () => {
    expect(() =>
      Conductor.crear({ id: '1', companyId: 'c', nombre: 'A', licencia: 'EC-1234' }),
    ).toThrow(ErrorDominioConductor);
    expect(() =>
      Conductor.crear({ id: '1', companyId: 'c', nombre: 'Conductor', licencia: '12' }),
    ).toThrow(ErrorDominioConductor);
    expect(() =>
      Conductor.crear({
        id: '1',
        companyId: 'c',
        nombre: 'Conductor',
        licencia: 'EC*1234',
      }),
    ).toThrow(ErrorDominioConductor);
  });

  it('detecta cruces de horario en AsignacionConductor sin bloquear viajes consecutivos exactos', () => {
    const asignacion = AsignacionConductor.crear({
      id: 'asig-1',
      companyId: 'comp-a',
      viajeId: 'v-1',
      conductorId: 'cond-1',
      busId: 'bus-1',
      fechaHoraInicio: new Date('2026-12-10T08:00:00Z'),
      fechaHoraFin: new Date('2026-12-10T10:00:00Z'),
    });

    // Solapado parcialmente
    expect(
      asignacion.seCruzaCon(
        new Date('2026-12-10T09:30:00Z'),
        new Date('2026-12-10T11:30:00Z'),
      ),
    ).toBe(true);
    // Contenido dentro del rango
    expect(
      asignacion.seCruzaCon(
        new Date('2026-12-10T08:30:00Z'),
        new Date('2026-12-10T09:00:00Z'),
      ),
    ).toBe(true);
    // Consecutivo exacto al terminar: no se cruza
    expect(
      asignacion.seCruzaCon(
        new Date('2026-12-10T10:00:00Z'),
        new Date('2026-12-10T12:00:00Z'),
      ),
    ).toBe(false);
  });

  it('rechaza rangos de viaje donde el fin no es posterior al inicio', () => {
    expect(() =>
      AsignacionConductor.crear({
        id: 'asig-1',
        companyId: 'comp-a',
        viajeId: 'v-1',
        conductorId: 'cond-1',
        busId: 'bus-1',
        fechaHoraInicio: new Date('2026-12-10T10:00:00Z'),
        fechaHoraFin: new Date('2026-12-10T10:00:00Z'),
      }),
    ).toThrow(ErrorDominioConductor);
  });
});
