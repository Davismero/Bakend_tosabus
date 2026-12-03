import { ContextoSeguridad } from '../../companies/application/contexto-seguridad';
import { Boleto } from '../domain/boleto.entity';
import { BoletoRepository } from '../domain/boleto.repository';
import { AsientoOcupado } from './errores-aplicacion';

/** RF-11: reserva un asiento con bloqueo y sin duplicados. */
export class CrearReserva {
  constructor(
    private readonly repositorio: BoletoRepository,
    private readonly generadorId: () => string = () => crypto.randomUUID(),
  ) {}

  async ejecutar(
    datos: {
      viajeId: string;
      pasajeroId: string;
      numeroAsiento: number;
    },
    contexto: ContextoSeguridad,
  ): Promise<Boleto> {
    const boleto = Boleto.crearReserva({
      id: this.generadorId(),
      companyId: contexto.companyId,
      viajeId: datos.viajeId,
      pasajeroId: datos.pasajeroId,
      numeroAsiento: datos.numeroAsiento,
    });

    const ocupado = await this.repositorio.existeAsientoOcupado(
      contexto.companyId,
      datos.viajeId,
      datos.numeroAsiento,
    );
    if (ocupado) {
      throw new AsientoOcupado();
    }

    return this.repositorio.guardar(boleto);
  }
}
