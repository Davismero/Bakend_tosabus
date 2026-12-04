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
