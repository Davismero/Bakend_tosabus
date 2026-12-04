/** Errores de aplicación del módulo trips (T-12, RF-34). */

export class ViajeNoEncontrado extends Error {
  constructor() {
    super('Viaje no encontrado');
    this.name = 'ViajeNoEncontrado';
  }
}

export class ViajeConCruceBus extends Error {
  constructor() {
    super(
      'El bus ya tiene otro viaje programado en ese rango de fechas',
    );
    this.name = 'ViajeConCruceBus';
  }
}

export class ViajeConCruceConductor extends Error {
  constructor() {
    super(
      'El conductor ya tiene otro viaje programado en ese rango de fechas',
    );
    this.name = 'ViajeConCruceConductor';
  }
}

export class ViajeYaCompletado extends Error {
  constructor() {
    super('El viaje ya está completado');
    this.name = 'ViajeYaCompletado';
  }
}

export class ViajeYaCancelado extends Error {
  constructor() {
    super('El viaje ya está cancelado');
    this.name = 'ViajeYaCancelado';
  }
}

export class RutaNoEncontrada extends Error {
  constructor() {
    super('Ruta no encontrada');
    this.name = 'RutaNoEncontrada';
  }
}
