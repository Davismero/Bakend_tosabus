import { ContextoSeguridad } from '../../companies/application/contexto-seguridad';
import { RouteRepository } from '../../routes/domain/route.repository';
import { Ruta } from '../../routes/domain/ruta.entity';
import { Parada } from '../../routes/domain/parada.entity';
import { ErrorDominioHorario, ErrorDominioTarifa } from '../domain/errores-dominio';
import { RepositorioHorariosMemoria } from './repositorio-memoria';
import { ConsultarTarifaPorTramo } from './consultar-tarifa-por-tramo.use-case';
import { CrearHorario } from './crear-horario.use-case';
import { DesactivarHorario } from './desactivar-horario.use-case';
import { EditarHorario } from './editar-horario.use-case';
import { ListarHorariosPorRuta } from './listar-horarios-por-ruta.use-case';
import { CrearTarifa } from './crear-tarifa.use-case';
import { DesactivarTarifa } from './desactivar-tarifa.use-case';
import { EditarTarifa } from './editar-tarifa.use-case';
import { ListarTarifasPorRuta } from './listar-tarifas-por-ruta.use-case';
import { TarifaNoEncontrada } from './errores-aplicacion';

const compA: ContextoSeguridad = { companyId: 'comp-a', rol: 'pasajero' };
const adminA: ContextoSeguridad = { companyId: 'comp-a', rol: 'administrador' };
const compB: ContextoSeguridad = { companyId: 'comp-b', rol: 'pasajero' };

const RUTA_A = Ruta.restaurar({
  id: 'ruta-a',
  companyId: 'comp-a',
  nombre: 'Tosagua–Chone',
  origen: 'Tosagua',
  destino: 'Chone',
  activa: true,
  paradas: [
    Parada.restaurar({ id: 'p-1', companyId: 'comp-a', rutaId: 'ruta-a', nombre: 'Terminal', direccion: 'Av. 24 de Mayo', latitud: -1.0436, longitud: -80.1581, orden: 1 }),
    Parada.restaurar({ id: 'p-2', companyId: 'comp-a', rutaId: 'ruta-a', nombre: 'La Paz', direccion: 'Av. Eloy Alfaro', latitud: -1.0512, longitud: -80.1643, orden: 2 }),
    Parada.restaurar({ id: 'p-3', companyId: 'comp-a', rutaId: 'ruta-a', nombre: 'Chone', direccion: 'Av. Amazonas', latitud: -0.6917, longitud: -80.3553, orden: 3 }),
  ],
});

/** Doble del puerto público de routes: devuelve las paradas en orden. */
class RutasMemoria implements RouteRepository {
  private readonly rutas = new Map<string, Ruta>();
  constructor() {
    void this.guardar(RUTA_A);
  }
  async listarActivas(): Promise<Ruta[]> {
    return [...this.rutas.values()];
  }
  async buscarPorId(companyId: string, id: string): Promise<Ruta | null> {
    const ruta = this.rutas.get(`${companyId}:${id}`);
    return ruta ?? null;
  }
  async guardar(ruta: Ruta): Promise<Ruta> {
    this.rutas.set(`${ruta.companyId}:${ruta.id}`, ruta);
    return ruta;
  }
  async actualizar(ruta: Ruta): Promise<Ruta | null> {
    return this.guardar(ruta);
  }
  async desactivar(companyId: string, id: string): Promise<Ruta | null> {
    const ruta = await this.buscarPorId(companyId, id);
    if (!ruta) return null;
    ruta.cambiarActiva(false);
    return ruta;
  }
  async listarParadas(): Promise<never[]> {
    return [];
  }
  async guardarParada(): Promise<never> {
    throw new Error('No usado en T-07');
  }
  async actualizarParada(): Promise<null> {
    return null;
  }
  async eliminarParada(): Promise<void> {}
  async reordenarParadas(): Promise<void> {}
}

describe('Casos de uso de horarios y tarifas (T-07, RF-07/RF-09/RF-40)', () => {
  let repositorio: RepositorioHorariosMemoria;
  let rutas: RutasMemoria;
  let crearHorario: CrearHorario;
  let editarHorario: EditarHorario;
  let desactivarHorario: DesactivarHorario;
  let listarHorarios: ListarHorariosPorRuta;
  let crearTarifa: CrearTarifa;
  let editarTarifa: EditarTarifa;
  let desactivarTarifa: DesactivarTarifa;
  let listarTarifas: ListarTarifasPorRuta;
  let consultarTarifa: ConsultarTarifaPorTramo;

  let siguienteIdTarifa: number;
  let siguienteIdHorario: number;

  beforeEach(() => {
    repositorio = new RepositorioHorariosMemoria();
    rutas = new RutasMemoria();
    siguienteIdTarifa = 0;
    siguienteIdHorario = 0;
    crearHorario = new CrearHorario(repositorio, () => `h-${++siguienteIdHorario}`);
    editarHorario = new EditarHorario(repositorio);
    desactivarHorario = new DesactivarHorario(repositorio);
    listarHorarios = new ListarHorariosPorRuta(repositorio);
    crearTarifa = new CrearTarifa(
      repositorio,
      rutas,
      () => `t-${++siguienteIdTarifa}`,
    );
    editarTarifa = new EditarTarifa(repositorio, rutas);
    desactivarTarifa = new DesactivarTarifa(repositorio);
    listarTarifas = new ListarTarifasPorRuta(repositorio);
    consultarTarifa = new ConsultarTarifaPorTramo(repositorio);
  });

  it('lista horarios activos ordenados por hora (RF-05/RF-08)', async () => {
    await crearHorario.ejecutar(
      { rutaId: 'ruta-a', horaSalida: '16:00', diasSemana: [1] },
      adminA,
    );
    await crearHorario.ejecutar(
      { rutaId: 'ruta-a', horaSalida: '06:30', diasSemana: [1] },
      adminA,
    );
    const listado = await listarHorarios.ejecutar('ruta-a', '2026-06-15', compA);
    expect(listado.map((h) => h.hora)).toEqual(['06:30', '16:00']);
  });

  it('edita y desactiva un horario; el desactivado desaparece (RF-08)', async () => {
    await crearHorario.ejecutar(
      { rutaId: 'ruta-a', horaSalida: '06:30', diasSemana: [1] },
      adminA,
    );
    await editarHorario.ejecutar(
      'h-1',
      { horaSalida: '07:00', diasSemana: [2], vigenteDesde: '2026-01-01', vigenteHasta: '2026-12-31' },
      adminA,
    );
    let listado = await listarHorarios.ejecutar('ruta-a', '2026-06-15', compA);
    expect(listado[0].hora).toBe('07:00');
    expect(listado[0].dias).toEqual([2]);

    await desactivarHorario.ejecutar('h-1', adminA);
    listado = await listarHorarios.ejecutar('ruta-a', '2026-06-15', compA);
    expect(listado).toHaveLength(0);
  });

  it('rechaza horario con hora inválida (RF-08)', async () => {
    await expect(
      crearHorario.ejecutar(
        { rutaId: 'ruta-a', horaSalida: '99:99', diasSemana: [1] },
        adminA,
      ),
    ).rejects.toBeInstanceOf(ErrorDominioHorario);
  });

  it('resuelve la tarifa vigente en la fecha (RF-07)', async () => {
    await crearTarifa.ejecutar(
      {
        rutaId: 'ruta-a',
        paradaOrigenId: 'p-1',
        paradaDestinoId: 'p-2',
        precio: 2.5,
        vigenteDesde: '2026-01-01',
        vigenteHasta: '2026-06-30',
      },
      adminA,
    );
    const tarifa = await consultarTarifa.ejecutar(
      {
        rutaId: 'ruta-a',
        paradaOrigenId: 'p-1',
        paradaDestinoId: 'p-2',
        fecha: '2026-06-15',
      },
      compA,
    );
    expect(tarifa.valor).toBe(2.5);
    expect(tarifa.divisa).toBe('USD');
  });

  it('un cambio de tarifa no altera reservas antiguas: resuelve por vigencia (RF-09)', async () => {
    await crearTarifa.ejecutar(
      {
        rutaId: 'ruta-a',
        paradaOrigenId: 'p-1',
        paradaDestinoId: 'p-2',
        precio: 2.5,
        vigenteDesde: '2026-01-01',
        vigenteHasta: '2026-06-30',
      },
      adminA,
    );
    // El cambio se publica como una tarifa nueva con vigencia futura. La
    // anterior se cierra en la fecha previa: sigue vigente para reservas
    // antiguas, que consultan por fecha (RF-09: no se muta su precio).
    await crearTarifa.ejecutar(
      {
        rutaId: 'ruta-a',
        paradaOrigenId: 'p-1',
        paradaDestinoId: 'p-2',
        precio: 3.0,
        vigenteDesde: '2026-07-01',
        vigenteHasta: null,
      },
      adminA,
    );

    const precioAntiguo = await consultarTarifa.ejecutar(
      { rutaId: 'ruta-a', paradaOrigenId: 'p-1', paradaDestinoId: 'p-2', fecha: '2026-06-15' },
      compA,
    );
    expect(precioAntiguo.valor).toBe(2.5);

    const precioNuevo = await consultarTarifa.ejecutar(
      { rutaId: 'ruta-a', paradaOrigenId: 'p-1', paradaDestinoId: 'p-2', fecha: '2026-08-15' },
      compA,
    );
    expect(precioNuevo.valor).toBe(3.0);
  });

  it('las vigencias solapadas eligen la de inicio más reciente (RF-09)', async () => {
    await crearTarifa.ejecutar(
      {
        rutaId: 'ruta-a',
        paradaOrigenId: 'p-1',
        paradaDestinoId: 'p-2',
        precio: 2.5,
        vigenteDesde: '2026-01-01',
        vigenteHasta: null,
      },
      adminA,
    );
    await crearTarifa.ejecutar(
      {
        rutaId: 'ruta-a',
        paradaOrigenId: 'p-1',
        paradaDestinoId: 'p-2',
        precio: 3.0,
        vigenteDesde: '2026-07-01',
        vigenteHasta: null,
      },
      adminA,
    );
    const antes = await consultarTarifa.ejecutar(
      { rutaId: 'ruta-a', paradaOrigenId: 'p-1', paradaDestinoId: 'p-2', fecha: '2026-06-15' },
      compA,
    );
    const despues = await consultarTarifa.ejecutar(
      { rutaId: 'ruta-a', paradaOrigenId: 'p-1', paradaDestinoId: 'p-2', fecha: '2026-08-15' },
      compA,
    );
    expect(antes.valor).toBe(2.5);
    expect(despues.valor).toBe(3.0);
  });

  it('edita y desactiva una tarifa (RF-09)', async () => {
    await crearTarifa.ejecutar(
      {
        rutaId: 'ruta-a',
        paradaOrigenId: 'p-1',
        paradaDestinoId: 'p-2',
        precio: 2.5,
      },
      adminA,
    );
    const editada = await editarTarifa.ejecutar(
      't-1',
      { precio: 2.75, moneda: 'USD' },
      adminA,
    );
    expect(editada.valor).toBe(2.75);

    await desactivarTarifa.ejecutar('t-1', adminA);
    expect(await listarTarifas.ejecutar('ruta-a', adminA)).toEqual([
      expect.objectContaining({ estaActiva: false }),
    ]);
  });

  it('falla con error claro si no hay tarifa vigente (RF-07)', async () => {
    await expect(
      consultarTarifa.ejecutar(
        { rutaId: 'ruta-a', paradaOrigenId: 'p-1', paradaDestinoId: 'p-2', fecha: '2026-06-15' },
        compA,
      ),
    ).rejects.toBeInstanceOf(TarifaNoEncontrada);
  });

  it('rechaza precio no positivo y tramo invertido (RF-07/RF-09)', async () => {
    await expect(
      crearTarifa.ejecutar(
        { rutaId: 'ruta-a', paradaOrigenId: 'p-1', paradaDestinoId: 'p-2', precio: 0 },
        adminA,
      ),
    ).rejects.toBeInstanceOf(ErrorDominioTarifa);
    await expect(
      crearTarifa.ejecutar(
        { rutaId: 'ruta-a', paradaOrigenId: 'p-3', paradaDestinoId: 'p-1', precio: 1 },
        adminA,
      ),
    ).rejects.toBeInstanceOf(ErrorDominioTarifa);
  });

  it('RF-40: la compañía A no ve horarios ni tarifas de la B', async () => {
    await crearHorario.ejecutar(
      { rutaId: 'ruta-a', horaSalida: '06:30', diasSemana: [1] },
      adminA,
    );
    await crearTarifa.ejecutar(
      { rutaId: 'ruta-a', paradaOrigenId: 'p-1', paradaDestinoId: 'p-2', precio: 2.5 },
      adminA,
    );
    expect(await listarHorarios.ejecutar('ruta-a', '2026-06-15', compB)).toEqual([]);
    expect(await listarTarifas.ejecutar('ruta-a', compB)).toEqual([]);
    await expect(
      consultarTarifa.ejecutar(
        { rutaId: 'ruta-a', paradaOrigenId: 'p-1', paradaDestinoId: 'p-2', fecha: '2026-06-15' },
        compB,
      ),
    ).rejects.toBeInstanceOf(TarifaNoEncontrada);
  });
});
