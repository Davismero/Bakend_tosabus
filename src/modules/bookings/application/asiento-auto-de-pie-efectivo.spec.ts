import { ContextoSeguridad } from '../../companies/application/contexto-seguridad';
import { CrearReserva } from './crear-reserva.use-case';
import { AsientoOcupado } from './errores-aplicacion';
import { RepositorioBoletosMemoria } from './repositorio-memoria';
import { SolicitarPagoEfectivo } from './solicitar-pago-efectivo.use-case';
import { ValidarQR } from './validar-qr.use-case';

describe('Asiento automático, pasajeros de pie y voucher en efectivo', () => {
  const pasajeroId = '22222222-2222-4222-8222-222222222222';
  const conductorId = '33333333-3333-4333-8333-333333333333';

  const contextoPasajero: ContextoSeguridad = {
    companyId: '11111111-1111-4111-8111-111111111111',
    rol: 'pasajero',
  };

  const contextoConductor: ContextoSeguridad = {
    companyId: '11111111-1111-4111-8111-111111111111',
    rol: 'conductor',
  };

  const viajeId = '44444444-4444-4444-8444-444444444444';

  it('asigna automáticamente el primer asiento libre y lanza error si el bus está lleno', async () => {
    const repo = new RepositorioBoletosMemoria();
    let seq = 1;
    const crear = new CrearReserva(
      repo,
      () => `00000000-0000-4000-8000-00000000000${seq++}`,
      undefined,
      15,
      undefined,
      undefined,
      async () => ({ asientos: 2, dePie: 1 }),
    );

    const b1 = await crear.ejecutar(
      {
        viajeId,
        pasajeroId,
        asignacionAutomatica: true,
      },
      contextoPasajero,
    );
    expect(b1.getNumeroAsiento).toBe(1);
    expect(b1.getTipoUbicacion).toBe('asiento');

    const b2 = await crear.ejecutar(
      {
        viajeId,
        pasajeroId,
        asignacionAutomatica: true,
      },
      contextoPasajero,
    );
    expect(b2.getNumeroAsiento).toBe(2);

    await expect(
      crear.ejecutar(
        {
          viajeId,
          pasajeroId,
          asignacionAutomatica: true,
        },
        contextoPasajero,
      ),
    ).rejects.toThrow(AsientoOcupado);
  });

  it('asigna cupo de pie numerado secuencialmente hasta el límite del bus', async () => {
    const repo = new RepositorioBoletosMemoria();
    let seq = 1;
    const crear = new CrearReserva(
      repo,
      () => `00000000-0000-4000-8000-00000000001${seq++}`,
      undefined,
      15,
      undefined,
      undefined,
      async () => ({ asientos: 2, dePie: 2 }),
    );

    const p1 = await crear.ejecutar(
      {
        viajeId,
        pasajeroId,
        tipoUbicacion: 'de_pie',
      },
      contextoPasajero,
    );
    expect(p1.getTipoUbicacion).toBe('de_pie');
    expect(p1.getNumeroAsiento).toBeNull();
    expect(p1.getNumeroDePie).toBe(1);
    expect(p1.etiquetaUbicacion).toBe('De pie #1');

    const p2 = await crear.ejecutar(
      {
        viajeId,
        pasajeroId,
        tipoUbicacion: 'de_pie',
      },
      contextoPasajero,
    );
    expect(p2.getNumeroDePie).toBe(2);
    expect(p2.etiquetaUbicacion).toBe('De pie #2');

    await expect(
      crear.ejecutar(
        {
          viajeId,
          pasajeroId,
          tipoUbicacion: 'de_pie',
        },
        contextoPasajero,
      ),
    ).rejects.toThrow(AsientoOcupado);
  });

  it('genera voucher en efectivo y requiere aprobación explícita del conductor', async () => {
    const repo = new RepositorioBoletosMemoria();
    const pagosRegistrados: string[] = [];
    const crear = new CrearReserva(repo, () => '55555555-5555-4555-8555-555555555555');
    const solicitarEfectivo = new SolicitarPagoEfectivo(
      repo,
      () => 'TSB-CASH1234-ABCD5678',
    );
    const validar = new ValidarQR(repo, async (boleto) => {
      pagosRegistrados.push(boleto.id);
    });

    const reserva = await crear.ejecutar(
      {
        viajeId,
        pasajeroId,
        numeroAsiento: 3,
      },
      contextoPasajero,
    );

    const voucher = await solicitarEfectivo.ejecutar(
      reserva.id,
      contextoPasajero,
    );
    expect(voucher.getEstado).toBe('pendiente_efectivo');
    expect(voucher.getMetodoPago).toBe('efectivo');
    expect(voucher.getCodigoQR).toBe('TSB-CASH1234-ABCD5678');

    // Primer escaneo sin aprobarEfectivo: devuelve pendiente_efectivo para confirmar cobro
    const escaneoPrevio = await validar.ejecutar(
      {
        codigoQR: 'TSB-CASH1234-ABCD5678',
        conductorId,
        viajeId,
      },
      contextoConductor,
    );
    expect(escaneoPrevio.getEstado).toBe('pendiente_efectivo');
    expect(pagosRegistrados).toHaveLength(0);

    // Segundo paso con aprobarEfectivo: true -> pasa a usado y registra el pago en efectivo
    const aprobado = await validar.ejecutar(
      {
        codigoQR: 'TSB-CASH1234-ABCD5678',
        conductorId,
        viajeId,
        aprobarEfectivo: true,
      },
      contextoConductor,
    );
    expect(aprobado.getEstado).toBe('usado');
    expect(aprobado.getAprobadoPorConductorId).toBe(conductorId);
    expect(pagosRegistrados).toEqual([reserva.id]);
  });

  it('calcula tarifa por tramo y aplica 50% de descuento en medio_pasaje', async () => {
    const repo = new RepositorioBoletosMemoria();
    const crear = new CrearReserva(
      repo,
      undefined,
      undefined,
      15,
      undefined,
      undefined,
      async () => ({ asientos: 10, dePie: 5 }),
      async (_c, _v, origen, destino) =>
        origen && destino
          ? { tarifaId: 'tarifa-tramo-1', precioBase: 1.5 }
          : { precioBase: 3.5 },
    );

    const boletoNormal = await crear.ejecutar(
      {
        viajeId,
        pasajeroId: 'pasajero-1',
        asignacionAutomatica: true,
        paradaOrigenId: 'parada-2',
        paradaDestinoId: 'parada-3',
        categoriaTarifa: 'general',
      },
      contextoPasajero,
    );
    expect(boletoNormal.getPrecioPagado).toBe(1.5);
    expect(boletoNormal.getTarifaId).toBe('tarifa-tramo-1');
    expect(boletoNormal.getPorcentajeDescuento).toBe(0);

    const boletoMedio = await crear.ejecutar(
      {
        viajeId,
        pasajeroId: 'pasajero-2',
        asignacionAutomatica: true,
        paradaOrigenId: 'parada-2',
        paradaDestinoId: 'parada-3',
        categoriaTarifa: 'medio_pasaje',
      },
      contextoPasajero,
    );
    expect(boletoMedio.getPrecioPagado).toBe(0.75);
    expect(boletoMedio.getCategoriaTarifa).toBe('medio_pasaje');
    expect(boletoMedio.getPorcentajeDescuento).toBe(50);
  });
});
