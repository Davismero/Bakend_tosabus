import { Pago } from './pago.entity';

/**
 * Puerto de persistencia del módulo payments (T-28, RF-17, RF-40).
 */
export interface PagoRepository {
  buscarPorId(companyId: string, id: string): Promise<Pago | null>;

  buscarPorIdempotencia(
    companyId: string,
    claveIdempotencia: string,
  ): Promise<Pago | null>;

  buscarPorReferenciaExterna(
    companyId: string,
    referenciaExterna: string,
  ): Promise<Pago | null>;

  buscarPorBoleto(companyId: string, boletoId: string): Promise<Pago[]>;

  guardar(pago: Pago): Promise<Pago>;

  actualizar(pago: Pago): Promise<Pago | null>;
}
