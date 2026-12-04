import { BoletoRepository } from '../domain/boleto.repository';

/** T-16 (RF-12): expira reservas `reservado` no pagadas y libera el asiento. */
export class ExpirarReservas {
  constructor(private readonly repositorio: BoletoRepository) {}

  /**
   * Barrida idempotente. Devuelve cuántas reservas se expiraron.
   * Solo toca estado `reservado` vencido; `pagado`, `emitido`, `usado`,
   * `cancelado` y `expirado` no se alteran. El aislamiento por compañía (RF-40)
   * lo impone el repositorio con `company_id` + RLS.
   */
  async ejecutar(companyId: string, ahora: Date = new Date()): Promise<number> {
    const vencidas = await this.repositorio.listarReservadasVencidas(
      companyId,
      ahora,
    );
    let expiradas = 0;
    for (const boleto of vencidas) {
      // Revalida en dominio; una concurrencia podría haberlo cambiado.
      if (!boleto.estaVencido(ahora)) {
        continue;
      }
      boleto.expirar(ahora);
      const actualizado = await this.repositorio.actualizar(boleto);
      if (actualizado !== null) {
        expiradas++;
      }
    }
    return expiradas;
  }
}
