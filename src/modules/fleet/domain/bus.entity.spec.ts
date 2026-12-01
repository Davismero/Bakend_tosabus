import { Bus, EstadoBus } from './bus.entity';
import { ErrorDominioBus } from './errores-dominio';

describe('Bus (entidad de dominio, T-10 RF-32)', () => {
  it('crea un bus activo normalizando la placa a mayúsculas', () => {
    const bus = Bus.crear({
      id: 'bus-1',
      companyId: 'comp-a',
      placa: ' pba-1234 ',
      capacidad: 42,
    });

    expect(bus.placaBus).toBe('PBA-1234');
    expect(bus.capacidadAsientos).toBe(42);
    expect(bus.estadoActual).toBe('activo');
    expect(bus.estaActivo).toBe(true);
    expect(bus.esAsignableAViaje).toBe(true);
  });

  it('rechaza placas vacías o con caracteres inválidos', () => {
    expect(() =>
      Bus.crear({ id: '1', companyId: 'c', placa: '  ', capacidad: 40 }),
    ).toThrow(ErrorDominioBus);
    expect(() =>
      Bus.crear({ id: '1', companyId: 'c', placa: 'AB', capacidad: 40 }),
    ).toThrow(ErrorDominioBus);
    expect(() =>
      Bus.crear({ id: '1', companyId: 'c', placa: 'PBA*123', capacidad: 40 }),
    ).toThrow(ErrorDominioBus);
  });

  it('rechaza capacidades fuera de rango o no enteras', () => {
    for (const capacidad of [0, -5, 121, 12.5]) {
      expect(() =>
        Bus.crear({ id: '1', companyId: 'c', placa: 'PBA-1234', capacidad }),
      ).toThrow(ErrorDominioBus);
    }
  });

  it('rechaza estados no permitidos', () => {
    expect(() =>
      Bus.crear({
        id: '1',
        companyId: 'c',
        placa: 'PBA-1234',
        capacidad: 40,
        estado: 'desguazado' as EstadoBus,
      }),
    ).toThrow(ErrorDominioBus);
  });

  it('desactivar impide que el bus sea asignable a viajes nuevos', () => {
    const bus = Bus.crear({
      id: '1',
      companyId: 'c',
      placa: 'PBA-1234',
      capacidad: 40,
    });
    bus.desactivar();
    expect(bus.estadoActual).toBe('inactivo');
    expect(bus.estaActivo).toBe(false);
    expect(bus.esAsignableAViaje).toBe(false);
  });

  it('un bus en mantenimiento tampoco es asignable a viajes nuevos', () => {
    const bus = Bus.crear({
      id: '1',
      companyId: 'c',
      placa: 'PBA-1234',
      capacidad: 40,
      estado: 'mantenimiento',
    });
    expect(bus.esAsignableAViaje).toBe(false);
  });

  it('permite editar placa, capacidad y estado validando invariantes', () => {
    const bus = Bus.crear({
      id: '1',
      companyId: 'c',
      placa: 'PBA-1234',
      capacidad: 40,
    });
    bus.editar({ placa: 'man-9988', capacidad: 45, estado: 'mantenimiento' });
    expect(bus.placaBus).toBe('MAN-9988');
    expect(bus.capacidadAsientos).toBe(45);
    expect(bus.estadoActual).toBe('mantenimiento');
  });
});
