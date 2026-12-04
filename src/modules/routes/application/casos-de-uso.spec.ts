import { ContextoSeguridad } from '../../companies/application/contexto-seguridad';
import { Ruta } from '../domain/ruta.entity';
import { ParadaNoEncontrada, RutaNoEncontrada } from './errores-aplicacion';
import { ErrorDominioRuta } from '../domain/errores-dominio';
import { CrearRuta } from './crear-ruta.use-case';
import { DesactivarRuta } from './desactivar-ruta.use-case';
import { EditarRuta } from './editar-ruta.use-case';
import { GestionarParadas } from './gestionar-paradas.use-case';
import { ListarRutasActivas } from './listar-rutas-activas.use-case';
import { ObtenerRuta } from './obtener-ruta.use-case';
import { RepositorioRutasMemoria } from './repositorio-memoria';

const compA: ContextoSeguridad = {
  companyId: 'comp-a',
  rol: 'pasajero',
};
const adminA: ContextoSeguridad = { companyId: 'comp-a', rol: 'administrador' };
const compB: ContextoSeguridad = {
  companyId: 'comp-b',
  rol: 'pasajero',
};

describe('Casos de uso de rutas (T-06, RF-05/RF-08/RF-40)', () => {
  let repositorio: RepositorioRutasMemoria;
  let listar: ListarRutasActivas;
  let obtener: ObtenerRuta;
  let crear: CrearRuta;
  let editar: EditarRuta;
  let desactivar: DesactivarRuta;
  let paradas: GestionarParadas;

  beforeEach(() => {
    repositorio = new RepositorioRutasMemoria();
    listar = new ListarRutasActivas(repositorio);
    obtener = new ObtenerRuta(repositorio);
    crear = new CrearRuta(repositorio, () => 'r-1');
    editar = new EditarRuta(repositorio);
    desactivar = new DesactivarRuta(repositorio);
    paradas = new GestionarParadas(repositorio, (() => {
      let n = 0;
      return () => `p-${++n}`;
    })());
  });

  it('lista solo rutas activas de la compañía del token (RF-05, RF-40)', async () => {
    await crear.ejecutar(
      { nombre: 'Tosagua–Chone', origen: 'Tosagua', destino: 'Chone' },
      adminA,
    );
    const otra = Ruta.crear({
      id: 'r-b',
      companyId: 'comp-b',
      nombre: 'Otra compañía',
      origen: 'X',
      destino: 'Y',
    });
    await repositorio.sembrarRutaDeOtraCompania(otra);

    const visiblesA = await listar.ejecutar(compA);
    expect(visiblesA).toHaveLength(1);
    expect(visiblesA[0].nombreRuta).toBe('Tosagua–Chone');

    const visiblesB = await listar.ejecutar(compB);
    expect(visiblesB).toHaveLength(1);
    expect(visiblesB[0].nombreRuta).toBe('Otra compañía');
  });

  it('no permite a la compañía A ver la ruta de la B por id (RF-40)', async () => {
    const otra = Ruta.crear({
      id: 'r-b',
      companyId: 'comp-b',
      nombre: 'Ruta B',
      origen: 'X',
      destino: 'Y',
    });
    await repositorio.sembrarRutaDeOtraCompania(otra);
    await expect(obtener.ejecutar('r-b', compA)).rejects.toBeInstanceOf(
      RutaNoEncontrada,
    );
    await expect(obtener.ejecutar('r-b', compB)).resolves.toMatchObject({
      nombreRuta: 'Ruta B',
    });
  });

  it('devuelve las paradas ordenadas y refleja cambios al volver a listar (RF-05, RF-08)', async () => {
    await crear.ejecutar(
      { nombre: 'Tosagua–Portoviejo', origen: 'Tosagua', destino: 'Portoviejo' },
      adminA,
    );
    await paradas.anadir(
      'r-1',
      {
        nombre: 'Terminal',
        direccion: 'Av. 24 de Mayo',
        latitud: -1.0436,
        longitud: -80.1581,
      },
      adminA,
    );
    await paradas.anadir(
      'r-1',
      {
        nombre: 'Parada Sur',
        direccion: 'Av. Eloy Alfaro',
        latitud: -1.05,
        longitud: -80.16,
      },
      adminA,
    );

    const listado = await listar.ejecutar(compA);
    expect(listado[0].paradasOrdenadas.map((p) => p.ordenParada)).toEqual([1, 2]);
    expect(listado[0].paradasOrdenadas.map((p) => p.nombreParada)).toEqual([
      'Terminal',
      'Parada Sur',
    ]);

    await paradas.reordenar('r-1', ['p-2', 'p-1'], adminA);
    const trasReordenar = await listar.ejecutar(compA);
    expect(
      trasReordenar[0].paradasOrdenadas.map((p) => p.nombreParada),
    ).toEqual(['Parada Sur', 'Terminal']);
    expect(
      trasReordenar[0].paradasOrdenadas.map((p) => p.ordenParada),
    ).toEqual([1, 2]);
  });

  it('edita y desactiva una ruta; la desactivada desaparece del listado (RF-08)', async () => {
    await crear.ejecutar(
      { nombre: 'Tosagua–Chone', origen: 'Tosagua', destino: 'Chone' },
      adminA,
    );
    await editar.ejecutar(
      'r-1',
      { nombre: 'Tosagua–Chone v2', origen: 'Tosagua', destino: 'Chone' },
      adminA,
    );
    let listado = await listar.ejecutar(compA);
    expect(listado[0].nombreRuta).toBe('Tosagua–Chone v2');

    await desactivar.ejecutar('r-1', adminA);
    listado = await listar.ejecutar(compA);
    expect(listado).toHaveLength(0);
  });

  it('da de alta, edita y elimina paradas compactando órdenes (RF-08)', async () => {
    await crear.ejecutar(
      { nombre: 'Ruta', origen: 'Tosagua', destino: 'Chone' },
      adminA,
    );
    await paradas.anadir(
      'r-1',
      { nombre: 'A', direccion: 'D', latitud: 0, longitud: 0 },
      adminA,
    );
    await paradas.editar(
      'r-1',
      'p-1',
      { nombre: 'A editada', direccion: 'D2', latitud: 1, longitud: 2 },
      adminA,
    );
    await paradas.anadir(
      'r-1',
      { nombre: 'B', direccion: 'D', latitud: 0, longitud: 0 },
      adminA,
    );
    await paradas.eliminar('r-1', 'p-1', adminA);

    const ruta = await obtener.ejecutar('r-1', compA);
    expect(ruta.paradasOrdenadas).toHaveLength(1);
    expect(ruta.paradasOrdenadas[0].nombreParada).toBe('B');
    expect(ruta.paradasOrdenadas[0].ordenParada).toBe(1);
  });

  it('rechaza reordenar con ids duplicados o foráneos (RF-08)', async () => {
    await crear.ejecutar(
      { nombre: 'Ruta', origen: 'Tosagua', destino: 'Chone' },
      adminA,
    );
    await paradas.anadir(
      'r-1',
      { nombre: 'A', direccion: 'D', latitud: 0, longitud: 0 },
      adminA,
    );
    await expect(paradas.reordenar('r-1', ['p-1', 'p-1'], adminA)).rejects.toBeInstanceOf(
      ErrorDominioRuta,
    );
  });

  it('falla con 404 lógico cuando no existe la ruta o la parada', async () => {
    await expect(
      obtener.ejecutar('inexistente', compA),
    ).rejects.toBeInstanceOf(RutaNoEncontrada);
    await crear.ejecutar(
      { nombre: 'Ruta', origen: 'Tosagua', destino: 'Chone' },
      adminA,
    );
    await expect(
      paradas.editar(
        'r-1',
        'p-inexistente',
        { nombre: 'A', direccion: 'D', latitud: 0, longitud: 0 },
        adminA,
      ),
    ).rejects.toBeInstanceOf(ParadaNoEncontrada);
  });
});
