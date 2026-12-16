import { Boleto } from '../domain/boleto.entity';
import { BoletoRepository } from '../domain/boleto.repository';

/** Doble de pruebas en memoria (sin BD). Replica la semántica de `existeAsientoOcupado`. */
export class RepositorioBoletosMemoria implements BoletoRepository {
  private boletos: Boleto[] = [];

  async listar(
    companyId: string,
    filtros?: { estado?: string; pasajeroId?: string; viajeId?: string },
  ): Promise<Boleto[]> {
    return this.boletos.filter(
      (b) =>
        b.companyId === companyId &&
        (!filtros?.estado || b.getEstado === filtros.estado) &&
        (!filtros?.pasajeroId || b.pasajeroId === filtros.pasajeroId) &&
        (!filtros?.viajeId || b.viajeId === filtros.viajeId),
    );
  }

  async buscarPorId(companyId: string, id: string): Promise<Boleto | null> {
    return (
      this.boletos.find((b) => b.companyId === companyId && b.id === id) ?? null
    );
  }

  async buscarPorCodigoQR(codigoQR: string): Promise<Boleto | null> {
    return this.boletos.find((b) => b.getCodigoQR === codigoQR) ?? null;
  }

  async existeAsientoOcupado(
    companyId: string,
    viajeId: string,
    numeroAsiento: number,
    excluirBoletoId?: string,
  ): Promise<boolean> {
    const ahora = new Date();
    return this.boletos.some(
      (b) =>
        b.companyId === companyId &&
        b.viajeId === viajeId &&
        b.getTipoUbicacion === 'asiento' &&
        b.getNumeroAsiento === numeroAsiento &&
        b.id !== excluirBoletoId &&
        b.getEstado !== 'cancelado' &&
        b.getEstado !== 'expirado' &&
        (b.getEstado !== 'reservado' ||
          b.getExpiraEn === undefined ||
          b.getExpiraEn.getTime() > ahora.getTime()),
    );
  }

  async existeNumeroDePieOcupado(
    companyId: string,
    viajeId: string,
    numeroDePie: number,
  ): Promise<boolean> {
    const ahora = new Date();
    return this.boletos.some(
      (b) =>
        b.companyId === companyId &&
        b.viajeId === viajeId &&
        b.getTipoUbicacion === 'de_pie' &&
        b.getNumeroDePie === numeroDePie &&
        b.getEstado !== 'cancelado' &&
        b.getEstado !== 'expirado' &&
        (b.getEstado !== 'reservado' ||
          b.getExpiraEn === undefined ||
          b.getExpiraEn.getTime() > ahora.getTime()),
    );
  }

  async guardar(boleto: Boleto): Promise<Boleto> {
    this.boletos.push(boleto);
    return boleto;
  }

  async actualizar(boleto: Boleto): Promise<Boleto | null> {
    const idx = this.boletos.findIndex(
      (b) => b.companyId === boleto.companyId && b.id === boleto.id,
    );
    if (idx < 0) return null;
    this.boletos[idx] = boleto;
    return boleto;
  }

  async listarReservadasVencidas(companyId: string, ahora: Date): Promise<Boleto[]> {
    return this.boletos.filter(
      (b) =>
        b.companyId === companyId &&
        b.getEstado === 'reservado' &&
        b.getExpiraEn !== undefined &&
        b.getExpiraEn.getTime() <= ahora.getTime(),
    );
  }

  async eliminarDeHistorial(companyId: string, id: string): Promise<boolean> {
    const idx = this.boletos.findIndex(
      (b) =>
        b.companyId === companyId &&
        b.id === id &&
        (b.getEstado === 'cancelado' ||
          b.getEstado === 'usado' ||
          b.getEstado === 'expirado'),
    );
    if (idx < 0) return false;
    this.boletos.splice(idx, 1);
    return true;
  }
}
