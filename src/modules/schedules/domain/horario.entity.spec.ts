import { ErrorDominioHorario } from './errores-dominio';
import { Horario } from './horario.entity';

function horarioDePrueba(): Horario {
  return Horario.crear({
    id: 'h-1',
    companyId: 'comp-a',
    rutaId: 'r-1',
    horaSalida: '06:30',
    diasSemana: [1, 3, 5],
  });
}

describe('Horario (dominio, RF-05/RF-08)', () => {
  it('crea un horario activo con hora, días y vigencia por defecto', () => {
    const horario = horarioDePrueba();
    expect(horario.estaActivo).toBe(true);
    expect(horario.hora).toBe('06:30');
    expect(horario.dias).toEqual([1, 3, 5]);
    expect(horario.inicioVigencia).toBeNull();
    expect(horario.finVigencia).toBeNull();
  });

  it('rechaza una hora inválida', () => {
    expect(() =>
      Horario.crear({
        id: 'h',
        companyId: 'c',
        rutaId: 'r',
        horaSalida: '25:99',
        diasSemana: [1],
      }),
    ).toThrow(ErrorDominioHorario);
  });

  it('rechaza días vacíos, fuera de rango y duplicados se ordenan', () => {
    expect(() =>
      Horario.crear({
        id: 'h',
        companyId: 'c',
        rutaId: 'r',
        horaSalida: '08:00',
        diasSemana: [],
      }),
    ).toThrow(ErrorDominioHorario);
    expect(() =>
      Horario.crear({
        id: 'h',
        companyId: 'c',
        rutaId: 'r',
        horaSalida: '08:00',
        diasSemana: [8],
      }),
    ).toThrow(ErrorDominioHorario);
    const horario = Horario.crear({
      id: 'h',
      companyId: 'c',
      rutaId: 'r',
      horaSalida: '08:00',
      diasSemana: [5, 1, 5],
    });
    expect(horario.dias).toEqual([1, 5]);
  });

  it('rechaza vigencia invertida', () => {
    expect(() =>
      Horario.crear({
        id: 'h',
        companyId: 'c',
        rutaId: 'r',
        horaSalida: '08:00',
        diasSemana: [1],
        vigenteDesde: new Date('2026-10-10T00:00:00Z'),
        vigenteHasta: new Date('2026-10-01T00:00:00Z'),
      }),
    ).toThrow(ErrorDominioHorario);
  });

  it('edita y desactiva el horario', () => {
    const horario = horarioDePrueba();
    horario.editar({
      horaSalida: '14:15',
      diasSemana: [2, 4],
      vigenteDesde: new Date('2026-01-01T00:00:00Z'),
      vigenteHasta: new Date('2026-12-31T00:00:00Z'),
    });
    expect(horario.hora).toBe('14:15');
    expect(horario.dias).toEqual([2, 4]);
    expect(horario.inicioVigencia?.toISOString()).toBe('2026-01-01T00:00:00.000Z');
    horario.desactivar();
    expect(horario.estaActivo).toBe(false);
    expect(horario.aplicaEn(new Date('2026-06-15T00:00:00Z'))).toBe(false);
  });

  it('aplicaEn respeta vigencia inclusiva y el día de la semana', () => {
    const horario = Horario.crear({
      id: 'h',
      companyId: 'c',
      rutaId: 'r',
      horaSalida: '08:00',
      diasSemana: [2],
      vigenteDesde: new Date('2026-01-01T00:00:00Z'),
      vigenteHasta: new Date('2026-01-31T00:00:00Z'),
    });
    expect(horario.aplicaElDia(2)).toBe(true);
    expect(horario.aplicaElDia(3)).toBe(false);
    expect(horario.aplicaEn(new Date('2026-01-01T23:59:00Z'))).toBe(true);
    expect(horario.aplicaEn(new Date('2026-01-31T00:00:00Z'))).toBe(true);
    expect(horario.aplicaEn(new Date('2026-02-01T00:00:00Z'))).toBe(false);
    expect(horario.aplicaEn(new Date('2025-12-31T00:00:00Z'))).toBe(false);
  });
});
