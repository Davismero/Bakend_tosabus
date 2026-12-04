const RADIO_TIERRA_KM = 6371;
const VELOCIDAD_POR_DEFECTO_KMH = 40;
const VELOCIDAD_MINIMA_ACTIVA_KMH = 5;

export interface ResultadoEstimacionLlegada {
  distanciaKm: number;
  minutosEstimados: number;
  llegadaEstimada: Date;
}

function aRadianes(grados: number): number {
  return (grados * Math.PI) / 180;
}

/**
 * Calcula la distancia Haversine en kilómetros entre dos coordenadas.
 */
export function calcularDistanciaKm(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number,
): number {
  const dLat = aRadianes(lat2 - lat1);
  const dLon = aRadianes(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(aRadianes(lat1)) *
      Math.cos(aRadianes(lat2)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return RADIO_TIERRA_KM * c;
}

/**
 * Regla pura de dominio para estimar llegada del bus a una parada (T-26, RF-26).
 */
export function calcularEstimacionLlegada(datos: {
  latitudBus: number;
  longitudBus: number;
  latitudParada: number;
  longitudParada: number;
  velocidadKmh?: number;
  ahora?: Date;
}): ResultadoEstimacionLlegada {
  const distanciaCruda = calcularDistanciaKm(
    datos.latitudBus,
    datos.longitudBus,
    datos.latitudParada,
    datos.longitudParada,
  );
  const distanciaKm = Math.round(distanciaCruda * 100) / 100;
  const velocidadEfectiva =
    datos.velocidadKmh !== undefined &&
    datos.velocidadKmh >= VELOCIDAD_MINIMA_ACTIVA_KMH
      ? datos.velocidadKmh
      : VELOCIDAD_POR_DEFECTO_KMH;

  const minutosEstimados =
    distanciaKm < 0.05
      ? 0
      : Math.max(1, Math.round((distanciaKm / velocidadEfectiva) * 60));
  const baseTiempo = datos.ahora ?? new Date();
  const llegadaEstimada = new Date(
    baseTiempo.getTime() + minutosEstimados * 60_000,
  );

  return {
    distanciaKm,
    minutosEstimados,
    llegadaEstimada,
  };
}
