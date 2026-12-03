import { Boleto } from './boleto.entity';
import { ErrorDominioBoleto } from './errores-dominio';

describe('Boleto (dominio, T-15, T-17, T-20 RF-11, RF-17, RF-22)', () => {
  const datosBase = {
    id: 'boleto-1',
    companyId: 'comp-a',
    viajeId: 'viaje-1',
    pasajeroId: 'pasajero-1',
    numeroAsiento: 5,
  };

  it('crea un boleto en estado reservado', () => {
    const boleto = Boleto.crearReserva(datosBase);

    expect(boleto.viajeId).toBe('viaje-1');
    expect(boleto.pasajeroId).toBe('pasajero-1');
    expect(boleto.getNumeroAsiento).toBe(5);
    expect(boleto.getEstado).toBe('reservado');
    expect(boleto.getCodigoQR).toBeUndefined();
    expect(boleto.getFechaUso).toBeUndefined();
  });

  it('rechaza IDs de viaje, pasajero vacíos', () => {
    expect(() =>
      Boleto.crearReserva({ ...datosBase, viajeId: '' }),
    ).toThrow(ErrorDominioBoleto);
    expect(() =>
      Boleto.crearReserva({ ...datosBase, pasajeroId: '' }),
    ).toThrow(ErrorDominioBoleto);
  });

  it('rechaza número de asiento inválido', () => {
    expect(() =>
      Boleto.crearReserva({ ...datosBase, numeroAsiento: 0 }),
    ).toThrow(ErrorDominioBoleto);
    expect(() =>
      Boleto.crearReserva({ ...datosBase, numeroAsiento: -1 }),
    ).toThrow(ErrorDominioBoleto);
    expect(() =>
      Boleto.crearReserva({ ...datosBase, numeroAsiento: 101 }),
    ).toThrow(ErrorDominioBoleto);
  });

  it('emite boleto con código QR válido', () => {
    const boleto = Boleto.crearReserva(datosBase);
    boleto.emitir('TSB-ABCD1234-EFGH5678');

    expect(boleto.getEstado).toBe('emitido');
    expect(boleto.getCodigoQR).toBe('TSB-ABCD1234-EFGH5678');
  });

  it('rechaza emitir boleto ya usado', () => {
    const boleto = Boleto.crearReserva(datosBase);
    boleto.emitir('TSB-ABCD1234-EFGH5678');
    boleto.validarQR('TSB-ABCD1234-EFGH5678', 'conductor-1', 'viaje-1');

    expect(() =>
      boleto.emitir('TSB-NUEVO123-EFGH5678'),
    ).toThrow(ErrorDominioBoleto);
  });

  it('rechaza emitir boleto cancelado', () => {
    const boleto = Boleto.crearReserva(datosBase);
    boleto.cancelar();

    expect(() =>
      boleto.emitir('TSB-ABCD1234-EFGH5678'),
    ).toThrow(ErrorDominioBoleto);
  });

  it('valida QR correctamente', () => {
    const boleto = Boleto.crearReserva(datosBase);
    boleto.emitir('TSB-ABCD1234-EFGH5678');

    boleto.validarQR('TSB-ABCD1234-EFGH5678', 'conductor-1', 'viaje-1');

    expect(boleto.getEstado).toBe('usado');
    expect(boleto.getFechaUso).toBeInstanceOf(Date);
  });

  it('rechaza QR incorrecto', () => {
    const boleto = Boleto.crearReserva(datosBase);
    boleto.emitir('TSB-ABCD1234-EFGH5678');

    expect(() =>
      boleto.validarQR('TSB-XXXXXXXX-YYYYYYYY', 'conductor-1', 'viaje-1'),
    ).toThrow(ErrorDominioBoleto);
  });

  it('rechaza QR de otro viaje', () => {
    const boleto = Boleto.crearReserva(datosBase);
    boleto.emitir('TSB-ABCD1234-EFGH5678');

    expect(() =>
      boleto.validarQR('TSB-ABCD1234-EFGH5678', 'conductor-1', 'viaje-otro'),
    ).toThrow(ErrorDominioBoleto);
  });

  it('rechaza validar boleto no emitido', () => {
    const boleto = Boleto.crearReserva(datosBase);

    expect(() =>
      boleto.validarQR('TSB-ABCD1234-EFGH5678', 'conductor-1', 'viaje-1'),
    ).toThrow(ErrorDominioBoleto);
  });

  it('cancelar cambia estado a cancelado', () => {
    const boleto = Boleto.crearReserva(datosBase);
    boleto.cancelar();

    expect(boleto.getEstado).toBe('cancelado');
  });

  it('no permite cancelar boleto usado', () => {
    const boleto = Boleto.crearReserva(datosBase);
    boleto.emitir('TSB-ABCD1234-EFGH5678');
    boleto.validarQR('TSB-ABCD1234-EFGH5678', 'conductor-1', 'viaje-1');

    expect(() => boleto.cancelar()).toThrow(ErrorDominioBoleto);
  });

  it('no permite emitir boleto cancelado', () => {
    const boleto = Boleto.crearReserva(datosBase);
    boleto.cancelar();

    expect(() =>
      boleto.emitir('TSB-ABCD1234-EFGH5678'),
    ).toThrow(ErrorDominioBoleto);
  });

  it('rechaza código QR con formato inválido', () => {
    const boleto = Boleto.crearReserva(datosBase);

    expect(() =>
      boleto.emitir('QR-INVALIDO'),
    ).toThrow(ErrorDominioBoleto);
    expect(() =>
      boleto.emitir('TSB-ABCD1234'),
    ).toThrow(ErrorDominioBoleto);
  });
});
