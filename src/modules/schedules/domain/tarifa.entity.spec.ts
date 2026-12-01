import { ErrorDominioTarifa } from './errores-dominio';
import { Tarifa } from './tarifa.entity';

const ORDEN = ['p-1', 'p-2', 'p-3'];

function tarifaDePrueba(): Tarifa {
  return Tarifa.crear({
    id: 't-1',
    companyId: 'comp-a',
    rutaId: 'r-1',
    paradaOrigenId: 'p-1',
    paradaDestinoId: 'p-3',
    precio: 3.5,
    idsParadasEnOrden: ORDEN,
  });
}

describe('Tarifa (dominio, RF-07/RF-09)', () => {
  it('crea una tarifa activa con moneda USD por defecto', () => {
    const tarifa = tarifaDePrueba();
    expect(tarifa.estaActiva).toBe(true);
    expect(tarifa.valor).toBe(3.5);
    expect(tarifa.divisa).toBe('USD');
  });

  it('rechaza precio cero, negativo y no finito', () => {
    [0, -1, Number.NaN, Number.POSITIVE_INFINITY].forEach((precio) => {
      expect(() =>
        Tarifa.crear({
          id: 't',
          companyId: 'c',
          rutaId: 'r',
          paradaOrigenId: 'p-1',
          paradaDestinoId: 'p-2',
          precio,
          idsParadasEnOrden: ORDEN,
        }),
      ).toThrow(ErrorDominioTarifa);
    });
  });

  it('rechaza origen igual al destino', () => {
    expect(() =>
      Tarifa.crear({
        id: 't',
        companyId: 'c',
        rutaId: 'r',
        paradaOrigenId: 'p-1',
        paradaDestinoId: 'p-1',
        precio: 1,
        idsParadasEnOrden: ORDEN,
      }),
    ).toThrow(ErrorDominioTarifa);
  });

  it('rechaza paradas fuera de la ruta y sentido inverso', () => {
    expect(() =>
      Tarifa.crear({
        id: 't',
        companyId: 'c',
        rutaId: 'r',
        paradaOrigenId: 'p-1',
        paradaDestinoId: 'p-x',
        precio: 1,
        idsParadasEnOrden: ORDEN,
      }),
    ).toThrow(ErrorDominioTarifa);
    expect(() =>
      Tarifa.crear({
        id: 't',
        companyId: 'c',
        rutaId: 'r',
        paradaOrigenId: 'p-3',
        paradaDestinoId: 'p-1',
        precio: 1,
        idsParadasEnOrden: ORDEN,
      }),
    ).toThrow(ErrorDominioTarifa);
  });

  it('rechaza moneda inválida y vigencia invertida', () => {
    expect(() =>
      Tarifa.crear({
        id: 't',
        companyId: 'c',
        rutaId: 'r',
        paradaOrigenId: 'p-1',
        paradaDestinoId: 'p-2',
        precio: 1,
        moneda: 'dolares',
        idsParadasEnOrden: ORDEN,
      }),
    ).toThrow(ErrorDominioTarifa);
    expect(() =>
      Tarifa.crear({
        id: 't',
        companyId: 'c',
        rutaId: 'r',
        paradaOrigenId: 'p-1',
        paradaDestinoId: 'p-2',
        precio: 1,
        vigenteDesde: new Date('2026-10-10T00:00:00Z'),
        vigenteHasta: new Date('2026-10-01T00:00:00Z'),
        idsParadasEnOrden: ORDEN,
      }),
    ).toThrow(ErrorDominioTarifa);
  });

  it('edita precio y vigencia; el tramo permanece inmutable', () => {
    const tarifa = tarifaDePrueba();
    tarifa.editar({
      precio: 4.25,
      moneda: 'USD',
      vigenteDesde: new Date('2027-01-01T00:00:00Z'),
      vigenteHasta: null,
      idsParadasEnOrden: ORDEN,
    });
    expect(tarifa.valor).toBe(4.25);
    expect(tarifa.inicioVigencia?.toISOString()).toBe('2027-01-01T00:00:00.000Z');
    expect(tarifa.paradaOrigenId).toBe('p-1');
    expect(tarifa.paradaDestinoId).toBe('p-3');
  });

  it('desactiva la tarifa y deja de aplicar (RF-09)', () => {
    const tarifa = tarifaDePrueba();
    expect(tarifa.aplicaEn(new Date('2026-06-15T00:00:00Z'))).toBe(true);
    tarifa.desactivar();
    expect(tarifa.estaActiva).toBe(false);
    expect(tarifa.aplicaEn(new Date('2026-06-15T00:00:00Z'))).toBe(false);
  });

  it('aplicaEn respeta vigencia inclusiva por fecha', () => {
    const tarifa = Tarifa.crear({
      id: 't',
      companyId: 'c',
      rutaId: 'r',
      paradaOrigenId: 'p-1',
      paradaDestinoId: 'p-2',
      precio: 1,
      vigenteDesde: new Date('2026-01-01T00:00:00Z'),
      vigenteHasta: new Date('2026-01-31T00:00:00Z'),
      idsParadasEnOrden: ORDEN,
    });
    expect(tarifa.aplicaEn(new Date('2026-01-01T12:00:00Z'))).toBe(true);
    expect(tarifa.aplicaEn(new Date('2026-01-31T23:00:00Z'))).toBe(true);
    expect(tarifa.aplicaEn(new Date('2026-02-01T00:00:00Z'))).toBe(false);
  });
});
