export class ConsentimientoRequerido extends Error {
  constructor() {
    super(
      'El conductor debe otorgar consentimiento para compartir la ubicación (RF-28)',
    );
    this.name = 'ConsentimientoRequerido';
  }
}

export class ViajeNoEnCurso extends Error {
  constructor() {
    super(
      'Solo se puede compartir ubicación durante un viaje en curso (RF-28)',
    );
    this.name = 'ViajeNoEnCurso';
  }
}

export class ViajeTrackingNoEncontrado extends Error {
  constructor() {
    super('Viaje no encontrado');
    this.name = 'ViajeTrackingNoEncontrado';
  }
}

export class ParadaTrackingNoEncontrada extends Error {
  constructor() {
    super('La parada no pertenece a la ruta del viaje');
    this.name = 'ParadaTrackingNoEncontrada';
  }
}

export class UbicacionNoDisponible extends Error {
  constructor() {
    super('Aún no hay ubicación registrada para este viaje');
    this.name = 'UbicacionNoDisponible';
  }
}
