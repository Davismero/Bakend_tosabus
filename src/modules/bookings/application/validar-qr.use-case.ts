import { ContextoSeguridad } from '../../companies/application/contexto-seguridad';
import { Boleto } from '../domain/boleto.entity';
import { BoletoRepository } from '../domain/boleto.repository';
import {
  BoletoNoEncontrado,
  BoletoNoEmitido,
  BoletoQRInvalido,
  ViajeNoCoincide,
} from './errores-aplicacion';

/** RF-16: valida el código QR de un boleto por el conductor. */
export class ValidarQR {
  constructor(private readonly repositorio: BoletoRepository) {}

  async ejecutar(
    datos: {
      codigoQR: string;
      conductorId: string;
      viajeId: string;
    },
    _contexto: ContextoSeguridad,
  ): Promise<Boleto> {
    const boleto = await this.repositorio.buscarPorCodigoQR(datos.codigoQR);
    if (!boleto) {
      throw new BoletoQRInvalido();
    }

    if (boleto.getEstado !== 'emitido') {
      throw new BoletoNoEmitido();
    }

    if (
      boleto.id !== datos.codigoQR.split('-')[2]?.toLowerCase() &&
      boleto.getCodigoQR !== datos.codigoQR
    ) {
      throw new BoletoQRInvalido();
    }

    if (boleto.viajeId !== datos.viajeId) {
      throw new ViajeNoCoincide();
    }

    boleto.validarQR(datos.codigoQR, datos.conductorId, datos.viajeId);

    const actualizado = await this.repositorio.actualizar(boleto);
    if (!actualizado) {
      throw new BoletoNoEncontrado();
    }
    return actualizado;
  }
}
