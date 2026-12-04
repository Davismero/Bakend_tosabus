import { Bus } from './bus.entity';
import { ErrorDominioBus } from './errores-dominio';

describe('Bus (entidad de dominio, T-10 RF-32)', () => {
  it('crea un bus activo normalizando la placa a mayúsculas', () => {
    const bus = Bus.crear({
      id: 'bus-1',
      companyId: 'comp-a',
      placa: ' pba-1234 ',
      modelo: 'Mercedes',
      capacidad: 42,
    });

    expect(bus.numeroPlaca).toBe('PBA-1234');
    expect(bus.nombreModelo).toBe('Mercedes');
    expect(bus.capacidadAsientos).toBe(42);
    expect(bus.estaActivo).toBe(true);
  });

  it('rechaza placas vacías o con caracteres inválidos', () => {
    expect(() =>
      Bus.crear({ id: '1', companyId: 'c', placa: '  ', modelo: 'Modelo', capacidad: 40 }),
    ).toThrow(ErrorDominioBus);
    expect(() =>
      Bus.crear({ id: '1', companyId: 'c', placa: 'AB', modelo: 'Modelo', capacidad: 40 }),
    ).toThrow(ErrorDominioBus);
    expect(() =>
      Bus.crear({ id: '1', companyId: 'c', placa: 'PBA*123', modelo: 'Modelo', capacidad: 40 }),
    ).toThrow(ErrorDominioBus);
  });

  it('rechaza capacidades fuera de rango o no enteras', () => {
    for (const capacidad of [0, -5, 121, 12.5]) {
      expect(() =>
        Bus.crear({ id: '1', companyId: 'c', placa: 'PBA-1234', modelo: 'Modelo', capacidad }),
      ).toThrow(ErrorDominioBus);
    }
  });

  it('desactivar impide que el bus sea asignable a viajes nuevos', () => {
    const bus = Bus.crear({
      id: '1',
      companyId: 'c',
      placa: 'PBA-1234',
      modelo: 'Modelo',
      capacidad: 40,
    });
    bus.desactivar();
    expect(bus.estaActivo).toBe(false);
  });

  it('permite editar placa, modelo y capacidad validando invariantes', () => {
    const bus = Bus.crear({
      id: '1',
      companyId: 'c',
      placa: 'PBA-1234',
      modelo: 'Mercedes',
      capacidad: 40,
    });
    bus.editar({ placa: 'man-9988', modelo: 'MAN', capacidad: 45 });
    expect(bus.numeroPlaca).toBe('MAN-9988');
    expect(bus.nombreModelo).toBe('MAN');
    expect(bus.capacidadAsientos).toBe(45);
  });
});
