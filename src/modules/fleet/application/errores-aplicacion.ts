/** Errores de aplicación del módulo fleet (T-10, RF-32). */
export class BusNoEncontrado extends Error {
  constructor() {
    super('El bus no existe');
    this.name = 'BusNoEncontrado';
  }
}

export class PlacaBusDuplicada extends Error {
  constructor() {
    super('Ya existe un bus con esa placa en la compañía');
    this.name = 'PlacaBusDuplicada';
  }
}
