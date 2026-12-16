import { ContextoSeguridad } from '../../companies/application/contexto-seguridad';
import { Boleto } from '../domain/boleto.entity';
import { BoletoRepository } from '../domain/boleto.repository';
import {
  BoletoNoEncontrado,
  BoletoNoEmitido,
  BoletoQRInvalido,
  BoletoYaUsado,
  ViajeNoCoincide,
} from './errores-aplicacion';

/**
 * RF-16, RF-40: valida el código QR de un boleto por el conductor.
 * Distingue boleto válido, ya usado e inválido, respetando el aislamiento por compañía.
 */
export class ValidarQR {
  constructor(
    private readonly repositorio: BoletoRepository,
    private readonly registrarPagoEfectivo?: (
      boleto: Boleto,
      conductorId: string,
    ) => Promise<void>,
  ) {}

  async ejecutar(
    datos: {
      codigoQR: string;
      conductorId: string;
      viajeId: string;
      aprobarEfectivo?: boolean;
    },
    contexto: ContextoSeguridad,
  ): Promise<Boleto> {
    const boleto = await this.repositorio.buscarPorCodigoQR(datos.codigoQR);
    if (!boleto) {
      throw new BoletoQRInvalido();
    }

    if (
      contexto.rol !== 'superadministrador' &&
      boleto.companyId !== contexto.companyId
    ) {
      throw new BoletoQRInvalido();
    }

    if (boleto.getEstado === 'usado') {
      throw new BoletoYaUsado();
    }

    if (boleto.viajeId !== datos.viajeId) {
      throw new ViajeNoCoincide();
    }

    if (boleto.getEstado === 'pendiente_efectivo') {
      if (!datos.aprobarEfectivo) {
        return boleto;
      }
      boleto.aprobarEfectivoYValidar(
        datos.codigoQR,
        datos.conductorId,
        datos.viajeId,
      );
      const actualizado = await this.repositorio.actualizar(boleto);
      if (!actualizado) {
        throw new BoletoNoEncontrado();
      }
      await this.registrarPagoEfectivo
        ?.(actualizado, datos.conductorId)
        .catch(() => undefined);
      return actualizado;
    }

    if (boleto.getEstado !== 'emitido') {
      throw new BoletoNoEmitido();
    }

    boleto.validarQR(datos.codigoQR, datos.conductorId, datos.viajeId);

    const actualizado = await this.repositorio.actualizar(boleto);
    if (!actualizado) {
      throw new BoletoNoEncontrado();
    }
    return actualizado;
  }
}
