/** Errores de aplicación del módulo bookings (T-15, T-17, T-20, RF-10, RF-13, RF-16, RF-22). */

export class BoletoNoEncontrado extends Error {
  constructor() {
    super('Boleto no encontrado');
    this.name = 'BoletoNoEncontrado';
  }
}

export class AsientoOcupado extends Error {
  constructor(mensaje = 'El asiento ya está ocupado en este viaje') {
    super(mensaje);
    this.name = 'AsientoOcupado';
  }
}

export class BoletoYaUsado extends Error {
  constructor() {
    super('El boleto ya fue usado');
    this.name = 'BoletoYaUsado';
  }
}

export class BoletoNoEmitido extends Error {
  constructor() {
    super('El boleto no ha sido emitido (no tiene código QR válido)');
    this.name = 'BoletoNoEmitido';
  }
}

export class BoletoQRInvalido extends Error {
  constructor() {
    super('El código QR no es válido para este boleto');
    this.name = 'BoletoQRInvalido';
  }
}

export class ViajeNoCoincide extends Error {
  constructor() {
    super('El boleto no pertenece a este viaje');
    this.name = 'ViajeNoCoincide';
  }
}
