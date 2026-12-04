import { Boleto } from './boleto.entity';
import { ErrorDominioBoleto } from './errores-dominio';

const base = {
  id: 'b1',
  companyId: 'c1',
  viajeId: 'v1',
  pasajeroId: 'p1',
  numeroAsiento: 1,
  creadoEn: new Date('2026-01-01T12:00:00Z'),
};

function reserva(expiraEn?: Date): Boleto {
  return Boleto.restaurar({
    ...base,
    estado: 'reservado',
    expiraEn,
  });
}

describe('Boleto expiración (T-16, RF-12)', () => {
  const antes = new Date('2026-01-01T12:10:00Z');
  const despues = new Date('2026-01-01T12:20:00Z');
  const expira = new Date('2026-01-01T12:15:00Z');

  it('crearReserva acepta expiraEn', () => {
    const b = Boleto.crearReserva({
      id: 'x',
      companyId: 'c1',
      viajeId: 'v1',
      pasajeroId: 'p1',
      numeroAsiento: 1,
      expiraEn: expira,
    });
    expect(b.getEstado).toBe('reservado');
    expect(b.getExpiraEn).toBe(expira);
    expect(b.estaVencido(despues)).toBe(true);
    expect(b.estaVencido(antes)).toBe(false);
  });

  it('estaVencido solo aplica a `reservado` con expira_en pasado', () => {
    expect(reserva(expira).estaVencido(despues)).toBe(true);
    expect(reserva(expira).estaVencido(antes)).toBe(false);
    expect(reserva(undefined).estaVencido(despues)).toBe(false);
    expect(reserva(expira).estaVencido(new Date(expira.getTime()))).toBe(true);
  });

  it('expirar marca `expirado`; rechaza no `reservado` o no vencida', () => {
    const b = reserva(expira);
    b.expirar(despues);
    expect(b.getEstado).toBe('expirado');

    expect(() => reserva(expira).expirar(antes)).toThrow(ErrorDominioBoleto);
    expect(() => reserva(expira).expirar(antes)).toThrow('aún no ha vencido');

    const pagada = Boleto.restaurar({ ...base, estado: 'pagado', expiraEn: expira });
    expect(() => pagada.expirar(despues)).toThrow(ErrorDominioBoleto);

    const expirada = Boleto.restaurar({ ...base, estado: 'expirado', expiraEn: expira });
    expect(() => expirada.expirar(despues)).toThrow(ErrorDominioBoleto);
  });

  it('no se puede emitir un boleto expirado', () => {
    const b = reserva(expira);
    b.expirar(despues);
    expect(() => b.emitir('TSB-ABCD1234-EFGH5678')).toThrow(
      'No se puede emitir un boleto expirado',
    );
  });

  it('restaurar reconstruye expiraEn; estado `expirado` válido', () => {
    const b = Boleto.restaurar({ ...base, estado: 'expirado', expiraEn: expira });
    expect(b.getEstado).toBe('expirado');
    expect(b.getExpiraEn).toBe(expira);
  });
});
