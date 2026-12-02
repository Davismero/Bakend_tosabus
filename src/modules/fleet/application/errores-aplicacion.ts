/** Errores de aplicación del módulo fleet (T-10, T-11, RF-32, RF-33). */

export class BusNoEncontrado extends Error {
  constructor() {
    super('Bus no encontrado');
    this.name = 'BusNoEncontrado';
  }
}

export class BusConViajeCruzado extends Error {
  constructor() {
    super('El bus ya tiene otro viaje asignado en ese rango de fechas');
    this.name = 'BusConViajeCruzado';
  }
}

export class PlacaBusDuplicada extends Error {
  constructor() {
    super('La placa del bus ya existe en esta compañía');
    this.name = 'PlacaBusDuplicada';
  }
}

export class ConductorNoEncontrado extends Error {
  constructor() {
    super('Conductor no encontrado');
    this.name = 'ConductorNoEncontrado';
  }
}

export class ConductorConViajeCruzado extends Error {
  constructor() {
    super('El conductor ya tiene otro viaje asignado en ese rango de fechas');
    this.name = 'ConductorConViajeCruzado';
  }
}

export class LicenciaConductorDuplicada extends Error {
  constructor() {
    super('La licencia del conductor ya existe en esta compañía');
    this.name = 'LicenciaConductorDuplicada';
  }
}

export class AsignacionNoEncontrada extends Error {
  constructor() {
    super('Asignación no encontrada');
    this.name = 'AsignacionNoEncontrada';
  }
}

export class ViajeYaAsignado extends Error {
  constructor() {
    super('El viaje ya tiene una asignación de conductor y bus');
    this.name = 'ViajeYaAsignado';
  }
}
