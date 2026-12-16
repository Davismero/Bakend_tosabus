import { Boleto } from './boleto.entity';

/**
 * Puerto de salida del módulo bookings para boletos y reservas (T-15, T-17, T-20, RF-40).
 */
export interface BoletoRepository {
  /** Lista los boletos de la compañía. */
  listar(
    companyId: string,
    filtros?: { estado?: string; pasajeroId?: string; viajeId?: string },
  ): Promise<Boleto[]>;

  /** Busca un boleto por id dentro de la compañía. */
  buscarPorId(companyId: string, id: string): Promise<Boleto | null>;

  /** Busca un boleto por su código QR. */
  buscarPorCodigoQR(codigoQR: string): Promise<Boleto | null>;

  /** Verifica si ya existe un boleto para ese asiento en ese viaje. */
  existeAsientoOcupado(
    companyId: string,
    viajeId: string,
    numeroAsiento: number,
    excluirBoletoId?: string,
  ): Promise<boolean>;

  /** Verifica si ya existe un boleto de pie activo con ese número en ese viaje. */
  existeNumeroDePieOcupado?(
    companyId: string,
    viajeId: string,
    numeroDePie: number,
  ): Promise<boolean>;

  /** Persiste un boleto nuevo. */
  guardar(boleto: Boleto): Promise<Boleto>;

  /** Actualiza los datos o estado de un boleto existente. */
  actualizar(boleto: Boleto): Promise<Boleto | null>;

  /** Reservas `reservado` con `expira_en` ya pasado (T-16, RF-12); no otros estados. */
  listarReservadasVencidas(companyId: string, ahora: Date): Promise<Boleto[]>;

  /** Elimina del historial un boleto ya inactivo (`cancelado`, `usado`, `expirado`). */
  eliminarDeHistorial?(companyId: string, id: string): Promise<boolean>;
}
