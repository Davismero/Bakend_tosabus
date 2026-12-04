import { ContextoSeguridad } from '../../companies/application/contexto-seguridad';
import { Boleto } from '../domain/boleto.entity';
import {
  BoletoNoEmitido,
  BoletoQRInvalido,
  BoletoYaUsado,
  ViajeNoCoincide,
} from './errores-aplicacion';
import { RepositorioBoletosMemoria } from './repositorio-memoria';
import { ValidarQR } from './validar-qr.use-case';

describe('ValidarQR (T-20, RF-16, RF-40)', () => {
  const contexto: ContextoSeguridad = {
    companyId: 'comp-1',
    rol: 'conductor',
  };

  const qrValido = 'TSB-ABCD1234-EFGH5678';

  it('valida un boleto emitido y lo marca como usado', async () => {
    const repo = new RepositorioBoletosMemoria();
    const boleto = Boleto.crearReserva({
      id: 'bol-1',
      companyId: 'comp-1',
      viajeId: 'viaje-1',
      pasajeroId: 'pas-1',
      numeroAsiento: 4,
    });
    boleto.emitir(qrValido);
    await repo.guardar(boleto);

    const caso = new ValidarQR(repo);
    const resultado = await caso.ejecutar(
      { codigoQR: qrValido, conductorId: 'cond-1', viajeId: 'viaje-1' },
      contexto,
    );

    expect(resultado.getEstado).toBe('usado');
    expect(resultado.getFechaUso).toBeInstanceOf(Date);
  });

  it('lanza BoletoYaUsado si el boleto ya fue escaneado', async () => {
    const repo = new RepositorioBoletosMemoria();
    const boleto = Boleto.restaurar({
      id: 'bol-usado',
      companyId: 'comp-1',
      viajeId: 'viaje-1',
      pasajeroId: 'pas-1',
      numeroAsiento: 4,
      estado: 'usado',
      codigoQR: qrValido,
      fechaUso: new Date(),
      creadoEn: new Date(),
    });
    await repo.guardar(boleto);

    const caso = new ValidarQR(repo);
    await expect(
      caso.ejecutar(
        { codigoQR: qrValido, conductorId: 'cond-1', viajeId: 'viaje-1' },
        contexto,
      ),
    ).rejects.toThrow(BoletoYaUsado);
  });

  it('rechaza QR de otra compañía (RF-40) o inexistente', async () => {
    const repo = new RepositorioBoletosMemoria();
    const boletoOtra = Boleto.crearReserva({
      id: 'bol-otra',
      companyId: 'comp-2',
      viajeId: 'viaje-1',
      pasajeroId: 'pas-1',
      numeroAsiento: 4,
    });
    boletoOtra.emitir(qrValido);
    await repo.guardar(boletoOtra);

    const caso = new ValidarQR(repo);
    await expect(
      caso.ejecutar(
        { codigoQR: qrValido, conductorId: 'cond-1', viajeId: 'viaje-1' },
        contexto,
      ),
    ).rejects.toThrow(BoletoQRInvalido);

    await expect(
      caso.ejecutar(
        {
          codigoQR: 'TSB-00000000-00000000',
          conductorId: 'cond-1',
          viajeId: 'viaje-1',
        },
        contexto,
      ),
    ).rejects.toThrow(BoletoQRInvalido);
  });

  it('lanza ViajeNoCoincide si el boleto es de otro viaje y BoletoNoEmitido si está cancelado', async () => {
    const repo = new RepositorioBoletosMemoria();
    const boleto = Boleto.crearReserva({
      id: 'bol-1',
      companyId: 'comp-1',
      viajeId: 'viaje-1',
      pasajeroId: 'pas-1',
      numeroAsiento: 4,
    });
    boleto.emitir(qrValido);
    await repo.guardar(boleto);

    const cancelado = Boleto.restaurar({
      id: 'bol-canc',
      companyId: 'comp-1',
      viajeId: 'viaje-1',
      pasajeroId: 'pas-1',
      numeroAsiento: 5,
      estado: 'cancelado',
      codigoQR: 'TSB-11112222-33334444',
      creadoEn: new Date(),
    });
    await repo.guardar(cancelado);

    const caso = new ValidarQR(repo);
    await expect(
      caso.ejecutar(
        { codigoQR: qrValido, conductorId: 'cond-1', viajeId: 'viaje-otro' },
        contexto,
      ),
    ).rejects.toThrow(ViajeNoCoincide);

    await expect(
      caso.ejecutar(
        {
          codigoQR: 'TSB-11112222-33334444',
          conductorId: 'cond-1',
          viajeId: 'viaje-1',
        },
        contexto,
      ),
    ).rejects.toThrow(BoletoNoEmitido);
  });
});
