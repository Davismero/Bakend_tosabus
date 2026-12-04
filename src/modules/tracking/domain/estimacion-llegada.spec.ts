import {
  calcularDistanciaKm,
  calcularEstimacionLlegada,
} from './estimacion-llegada';

describe('estimacion-llegada (T-26, RF-26)', () => {
  it('calcula distancia Haversine cercana a cero para coordenadas iguales', () => {
    const distancia = calcularDistanciaKm(-0.784, -80.236, -0.784, -80.236);
    expect(distancia).toBe(0);
  });

  it('calcula distancia Haversine aproximada entre Tosagua y Calceta (~10-12 km)', () => {
    const distancia = calcularDistanciaKm(-0.784, -80.236, -0.846, -80.163);
    expect(distancia).toBeGreaterThan(9);
    expect(distancia).toBeLessThan(12);
  });

  it('usa velocidad activa cuando es >= 5 km/h', () => {
    const ahora = new Date('2026-12-10T10:00:00.000Z');
    const resultado = calcularEstimacionLlegada({
      latitudBus: -0.784,
      longitudBus: -80.236,
      latitudParada: -0.846,
      longitudParada: -80.163,
      velocidadKmh: 60,
      ahora,
    });

    expect(resultado.distanciaKm).toBeGreaterThan(9);
    expect(resultado.minutosEstimados).toBe(
      Math.max(1, Math.round((resultado.distanciaKm / 60) * 60)),
    );
    expect(resultado.llegadaEstimada.getTime()).toBe(
      ahora.getTime() + resultado.minutosEstimados * 60_000,
    );
  });

  it('usa velocidad por defecto de 40 km/h si falta velocidad o es menor a 5 km/h', () => {
    const ahora = new Date('2026-12-10T10:00:00.000Z');
    const sinVelocidad = calcularEstimacionLlegada({
      latitudBus: -0.784,
      longitudBus: -80.236,
      latitudParada: -0.846,
      longitudParada: -80.163,
      ahora,
    });
    const velocidadBaja = calcularEstimacionLlegada({
      latitudBus: -0.784,
      longitudBus: -80.236,
      latitudParada: -0.846,
      longitudParada: -80.163,
      velocidadKmh: 2,
      ahora,
    });

    expect(sinVelocidad.minutosEstimados).toBe(
      Math.max(1, Math.round((sinVelocidad.distanciaKm / 40) * 60)),
    );
    expect(velocidadBaja.minutosEstimados).toBe(sinVelocidad.minutosEstimados);
  });

  it('retorna 0 minutos cuando el bus está a menos de 50 metros de la parada', () => {
    const ahora = new Date('2026-12-10T10:00:00.000Z');
    const resultado = calcularEstimacionLlegada({
      latitudBus: -0.784,
      longitudBus: -80.236,
      latitudParada: -0.7841,
      longitudParada: -80.2361,
      velocidadKmh: 30,
      ahora,
    });

    expect(resultado.distanciaKm).toBeLessThan(0.05);
    expect(resultado.minutosEstimados).toBe(0);
    expect(resultado.llegadaEstimada).toEqual(ahora);
  });
});
