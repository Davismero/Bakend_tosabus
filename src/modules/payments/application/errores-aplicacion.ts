export class BoletoPagoNoEncontrado extends Error {
  constructor() {
    super('El boleto solicitado no existe en esta compañía');
    this.name = 'BoletoPagoNoEncontrado';
  }
}

export class BoletoNoPagable extends Error {
  constructor(mensaje = 'Solo se puede iniciar el pago de una reserva vigente') {
    super(mensaje);
    this.name = 'BoletoNoPagable';
  }
}

export class AccesoPagoDenegado extends Error {
  constructor() {
    super('No tienes permiso para pagar este boleto');
    this.name = 'AccesoPagoDenegado';
  }
}

export class PagoNoEncontrado extends Error {
  constructor() {
    super('El pago solicitado no existe en esta compañía');
    this.name = 'PagoNoEncontrado';
  }
}

export class ConfirmacionPasarelaInvalida extends Error {
  constructor(mensaje = 'La pasarela no confirmó el pago') {
    super(mensaje);
    this.name = 'ConfirmacionPasarelaInvalida';
  }
}

export class ComprobanteNoDisponible extends Error {
  constructor(
    mensaje = 'El comprobante solo está disponible para pagos aprobados o reembolsados',
  ) {
    super(mensaje);
    this.name = 'ComprobanteNoDisponible';
  }
}

export class ReembolsoNoPermitido extends Error {
  constructor(mensaje = 'No se puede reembolsar este pago') {
    super(mensaje);
    this.name = 'ReembolsoNoPermitido';
  }
}
