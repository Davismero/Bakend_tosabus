/** Errores de casos de uso del módulo schedules, independientes del framework HTTP. */

export class TarifaNoEncontrada extends Error {
  constructor(mensaje = 'No hay una tarifa vigente para el tramo solicitado') {
    super(mensaje);
    this.name = 'TarifaNoEncontrada';
  }
}

export class HorarioNoEncontrado extends Error {
  constructor() {
    super('Horario no encontrado');
    this.name = 'HorarioNoEncontrado';
  }
}

export class RutaDeHorariosNoEncontrada extends Error {
  constructor() {
    super('Ruta no encontrada');
    this.name = 'RutaDeHorariosNoEncontrada';
  }
}
