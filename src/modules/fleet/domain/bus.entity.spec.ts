import { Bus } from './bus.entity';
import { ErrorDominioBus } from './errores-dominio';

describe('Bus (dominio, T-10 RF-32)', () => {
  it('crea un bus activo normalizando placa y validando capacidad', () => {
    const bus = Bus.crear({
      id: 'bus-1',
      companyId: 'comp-a',
      placa: '  tos-123  ',
      modelo: '  Mercedes Benz  ',
      capacidad: 45,
    });

    expect(bus.numeroPlaca).toBe('TOS-123');
    expect(bus.nombreModelo).toBe('Mercedes Benz');
    expect(bus.capacidadAsientos).toBe(45);
    expect(bus.estaActivo).toBe(true);
  });

  it('rechaza placas inválidas', () => {
    expect(() =>
      Bus.crear({ id: '1', companyId: 'c', placa: '', modelo: 'Modelo', capacidad: 10 }),
    ).toThrow(ErrorDominioBus);
    expect(() =>
      Bus.crear({ id: '1', companyId: 'c', placa: 'AB*CD', modelo: 'Modelo', capacidad: 10 }),
    ).toThrow(ErrorDominioBus);
    expect(() =>
      Bus.crear({ id: '1', companyId: 'c', placa: 'AB', modelo: 'Modelo', capacidad: 10 }),
    ).toThrow(ErrorDominioBus);
  });

  it('rechaza modelos o capacidades inválidos', () => {
    expect(() =>
      Bus.crear({ id: '1', companyId: 'c', placa: 'TOS-123', modelo: 'A', capacidad: 10 }),
    ).toThrow(ErrorDominioBus);
    expect(() =>
      Bus.crear({ id: '1', companyId: 'c', placa: 'TOS-123', modelo: 'Modelo', capacidad: 0 }),
    ).toThrow(ErrorDominioBus);
    expect(() =>
      Bus.crear({ id: '1', companyId: 'c', placa: 'TOS-123', modelo: 'Modelo', capacidad: -5 }),
    ).toThrow(ErrorDominioBus);
  });

  it('edita y desactiva/reactiva un bus', () => {
    const bus = Bus.crear({
      id: 'bus-1',
      companyId: 'comp-a',
      placa: 'TOS-123',
      modelo: 'Modelo A',
      capacidad: 40,
    });

    bus.editar({ placa: 'TOS-456', modelo: 'Modelo B', capacidad: 50 });
    expect(bus.numeroPlaca).toBe('TOS-456');
    expect(bus.nombreModelo).toBe('Modelo B');
    expect(bus.capacidadAsientos).toBe(50);

    bus.desactivar();
    expect(bus.estaActivo).toBe(false);

    bus.activar();
    expect(bus.estaActivo).toBe(true);
  });
});
