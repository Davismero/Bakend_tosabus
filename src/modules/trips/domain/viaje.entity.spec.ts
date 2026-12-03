import { Viaje } from './viaje.entity';
import { ErrorDominioViaje } from './errores-dominio';

describe('Viaje (dominio, T-12 RF-34)', () => {
  const datosBase = {
    id: 'viaje-1',
    companyId: 'comp-a',
    rutaId: 'ruta-1',
    busId: 'bus-1',
    conductorId: 'cond-1',
    fechaHoraSalida: new Date('2026-12-10T08:00:00Z'),
    fechaHoraLlegada: new Date('2026-12-10T10:00:00Z'),
    precio: 1.5,
    moneda: 'USD',
  };

  it('crea un viaje programado normalizando datos', () => {
    const viaje = Viaje.crear(datosBase);

    expect(viaje.idRuta).toBe('ruta-1');
    expect(viaje.idBus).toBe('bus-1');
    expect(viaje.idConductor).toBe('cond-1');
    expect(viaje.valorPrecio).toBe(1.5);
    expect(viaje.tipoMoneda).toBe('USD');
    expect(viaje.estadoViaje).toBe('programado');
  });

  it('rechaza IDs de ruta, bus o conductor vacíos', () => {
    expect(() =>
      Viaje.crear({ ...datosBase, rutaId: '' }),
    ).toThrow(ErrorDominioViaje);
    expect(() =>
      Viaje.crear({ ...datosBase, busId: '' }),
    ).toThrow(ErrorDominioViaje);
    expect(() =>
      Viaje.crear({ ...datosBase, conductorId: '' }),
    ).toThrow(ErrorDominioViaje);
  });

  it('rechaza fecha de salida inválida', () => {
    expect(() =>
      Viaje.crear({ ...datosBase, fechaHoraSalida: new Date('invalid') }),
    ).toThrow(ErrorDominioViaje);
  });

  it('rechaza fecha de llegada anterior o igual a la salida', () => {
    expect(() =>
      Viaje.crear({
        ...datosBase,
        fechaHoraLlegada: new Date('2026-12-10T07:00:00Z'),
      }),
    ).toThrow(ErrorDominioViaje);
    expect(() =>
      Viaje.crear({
        ...datosBase,
        fechaHoraLlegada: new Date('2026-12-10T08:00:00Z'),
      }),
    ).toThrow(ErrorDominioViaje);
  });

  it('rechaza precio negativo', () => {
    expect(() =>
      Viaje.crear({ ...datosBase, precio: -1 }),
    ).toThrow(ErrorDominioViaje);
  });

  it('usa moneda USD por defecto y normaliza a mayúsculas', () => {
    const viaje1 = Viaje.crear({ ...datosBase, moneda: undefined });
    expect(viaje1.tipoMoneda).toBe('USD');

    const viaje2 = Viaje.crear({ ...datosBase, moneda: 'usd' });
    expect(viaje2.tipoMoneda).toBe('USD');
  });

  it('rechaza moneda inválida', () => {
    expect(() =>
      Viaje.crear({ ...datosBase, moneda: 'DOLLAR' }),
    ).toThrow(ErrorDominioViaje);
    expect(() =>
      Viaje.crear({ ...datosBase, moneda: 'US' }),
    ).toThrow(ErrorDominioViaje);
  });

  it('iniciar cambia estado a en_curso', () => {
    const viaje = Viaje.crear(datosBase);
    viaje.iniciar();
    expect(viaje.estadoViaje).toBe('en_curso');
  });

  it('completar cambia estado a completado', () => {
    const viaje = Viaje.crear(datosBase);
    viaje.iniciar();
    viaje.completar();
    expect(viaje.estadoViaje).toBe('completado');
  });

  it('cancelar cambia estado a cancelado', () => {
    const viaje = Viaje.crear(datosBase);
    viaje.cancelar();
    expect(viaje.estadoViaje).toBe('cancelado');
  });

  it('no permite iniciar viaje no programado', () => {
    const viaje = Viaje.crear(datosBase);
    viaje.cancelar();
    expect(() => viaje.iniciar()).toThrow(ErrorDominioViaje);
  });

  it('no permite completar viaje no en curso', () => {
    const viaje = Viaje.crear(datosBase);
    expect(() => viaje.completar()).toThrow(ErrorDominioViaje);
  });

  it('no permite cancelar viaje completado', () => {
    const viaje = Viaje.crear(datosBase);
    viaje.iniciar();
    viaje.completar();
    expect(() => viaje.cancelar()).toThrow(ErrorDominioViaje);
  });

  it('editar actualiza datos validando invariantes', () => {
    const viaje = Viaje.crear(datosBase);
    viaje.editar({
      rutaId: 'ruta-2',
      busId: 'bus-2',
      conductorId: 'cond-2',
      fechaHoraSalida: new Date('2026-12-11T08:00:00Z'),
      fechaHoraLlegada: new Date('2026-12-11T10:00:00Z'),
      precio: 2.0,
      moneda: 'EUR',
    });
    expect(viaje.idRuta).toBe('ruta-2');
    expect(viaje.idBus).toBe('bus-2');
    expect(viaje.idConductor).toBe('cond-2');
    expect(viaje.valorPrecio).toBe(2.0);
    expect(viaje.tipoMoneda).toBe('EUR');
  });

  it('estaEnCurso es verdadero cuando el viaje está en curso', () => {
    const viaje = Viaje.crear(datosBase);
    expect(viaje.estaEnCurso).toBe(false);
    viaje.iniciar();
    expect(viaje.estaEnCurso).toBe(true);
  });
});
