/** Errores puros del dominio de horarios y tarifas (sin frameworks). */
export class ErrorDominioHorario extends Error {
  constructor(mensaje: string) {
    super(mensaje);
    this.name = 'ErrorDominioHorario';
  }
}

export class ErrorDominioTarifa extends Error {
  constructor(mensaje: string) {
    super(mensaje);
    this.name = 'ErrorDominioTarifa';
  }
}

export class HorarioNoEncontrado extends Error {
  constructor() {
    super('Horario no encontrado');
    this.name = 'HorarioNoEncontrado';
  }
}

export class TarifaNoEncontrada extends Error {
  constructor() {
    super('Tarifa no encontrada');
    this.name = 'TarifaNoEncontrada';
  }
}
