/** Errores puros del dominio de rutas y paradas (sin frameworks). */
export class ErrorDominioRuta extends Error {
  constructor(mensaje: string) {
    super(mensaje);
    this.name = 'ErrorDominioRuta';
  }
}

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
