/** Errores de casos de uso del módulo routes, independientes del framework HTTP. */

export class RutaNoEncontrada extends Error {
  constructor() {
    super('Ruta no encontrada');
    this.name = 'RutaNoEncontrada';
  }
}

export class ParadaNoEncontrada extends Error {
  constructor() {
    super('Parada no encontrada');
    this.name = 'ParadaNoEncontrada';
  }
}

export class AccesoDenegadoRuta extends Error {
  constructor() {
    super('No tiene permiso sobre esta ruta');
    this.name = 'AccesoDenegadoRuta';
  }
}
