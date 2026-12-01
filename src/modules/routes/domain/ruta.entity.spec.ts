import { ErrorDominioRuta } from './errores-dominio';
import { Parada } from './parada.entity';
import { Ruta } from './ruta.entity';

function rutaDePrueba(): Ruta {
  return Ruta.crear({
    id: 'r-1',
    companyId: 'comp-a',
    nombre: 'Tosagua–Chone',
    origen: 'Tosagua',
    destino: 'Chone',
  });
}

function datosParada(nombre: string) {
  return {
    id: `p-${nombre}`,
    nombre,
    direccion: 'Centro de la ciudad',
    latitud: -1.0436,
    longitud: -80.1581,
  };
}

describe('Ruta (dominio, RF-05/RF-08)', () => {
  it('crea una ruta activa sin paradas', () => {
    const ruta = rutaDePrueba();
    expect(ruta.estaActiva).toBe(true);
    expect(ruta.paradasOrdenadas).toEqual([]);
    expect(ruta.nombreRuta).toBe('Tosagua–Chone');
  });

  it('rechaza nombre, origen o destino vacíos', () => {
    expect(() =>
      Ruta.crear({
        id: 'r',
        companyId: 'c',
        nombre: '',
        origen: 'Tosagua',
        destino: 'Chone',
      }),
    ).toThrow(ErrorDominioRuta);
    expect(() =>
      Ruta.crear({
        id: 'r',
        companyId: 'c',
        nombre: 'Ruta',
        origen: 'Tosagua',
        destino: '   ',
      }),
    ).toThrow(ErrorDominioRuta);
  });

  it('edita nombre, origen y destino', () => {
    const ruta = rutaDePrueba();
    ruta.editar({ nombre: 'Tosagua–Portoviejo', origen: 'Tosagua', destino: 'Portoviejo' });
    expect(ruta.nombreRuta).toBe('Tosagua–Portoviejo');
    expect(ruta.destinoRuta).toBe('Portoviejo');
  });

  it('activa y desactiva la ruta', () => {
    const ruta = rutaDePrueba();
    ruta.cambiarActiva(false);
    expect(ruta.estaActiva).toBe(false);
    ruta.cambiarActiva(true);
    expect(ruta.estaActiva).toBe(true);
  });

  it('añade paradas con orden consecutivo empezando en 1', () => {
    const ruta = rutaDePrueba();
    ruta.anadirParada(datosParada('A'));
    ruta.anadirParada(datosParada('B'));
    expect(ruta.paradasOrdenadas.map((p) => p.ordenParada)).toEqual([1, 2]);
    expect(ruta.paradasOrdenadas.map((p) => p.nombreParada)).toEqual(['A', 'B']);
  });

  it('las paradas añadidas heredan companyId y rutaId de la ruta', () => {
    const ruta = rutaDePrueba();
    const parada = ruta.anadirParada(datosParada('Central'));
    expect(parada.companyId).toBe('comp-a');
    expect(parada.rutaId).toBe('r-1');
  });

  it('quita una parada y compacta los órdenes sin huecos', () => {
    const ruta = rutaDePrueba();
    ruta.anadirParada(datosParada('A'));
    ruta.anadirParada(datosParada('B'));
    ruta.anadirParada(datosParada('C'));
    ruta.quitarParada('p-B');
    expect(ruta.paradasOrdenadas.map((p) => p.ordenParada)).toEqual([1, 2]);
    expect(ruta.paradasOrdenadas.map((p) => p.nombreParada)).toEqual(['A', 'C']);
  });

  it('rechaza quitar una parada que no pertenece a la ruta', () => {
    const ruta = rutaDePrueba();
    expect(() => ruta.quitarParada('p-inexistente')).toThrow(ErrorDominioRuta);
  });

  it('reordena paradas sin duplicados de orden', () => {
    const ruta = rutaDePrueba();
    ruta.anadirParada(datosParada('A'));
    ruta.anadirParada(datosParada('B'));
    ruta.reordenarParadas(['p-B', 'p-A']);
    expect(ruta.paradasOrdenadas.map((p) => p.nombreParada)).toEqual(['B', 'A']);
    expect(ruta.paradasOrdenadas.map((p) => p.ordenParada)).toEqual([1, 2]);
  });

  it('rechaza un reordenamiento con duplicados o ids foráneos', () => {
    const ruta = rutaDePrueba();
    ruta.anadirParada(datosParada('A'));
    ruta.anadirParada(datosParada('B'));
    expect(() => ruta.reordenarParadas(['p-A', 'p-A'])).toThrow(ErrorDominioRuta);
    expect(() => ruta.reordenarParadas(['p-A'])).toThrow(ErrorDominioRuta);
    expect(() => ruta.reordenarParadas(['p-A', 'p-X'])).toThrow(ErrorDominioRuta);
  });

  it('restaura paradas desordenadas y las deja ordenadas', () => {
    const posteriores = [
      Parada.restaurar({
        id: 'p-2',
        companyId: 'comp-a',
        rutaId: 'r-1',
        nombre: 'B',
        direccion: 'D',
        latitud: 0,
        longitud: 0,
        orden: 2,
      }),
      Parada.restaurar({
        id: 'p-1',
        companyId: 'comp-a',
        rutaId: 'r-1',
        nombre: 'A',
        direccion: 'D',
        latitud: 0,
        longitud: 0,
        orden: 1,
      }),
    ];
    const ruta = Ruta.restaurar({
      id: 'r-1',
      companyId: 'comp-a',
      nombre: 'Ruta',
      origen: 'Tosagua',
      destino: 'Chone',
      activa: true,
      paradas: posteriores,
    });
    expect(ruta.paradasOrdenadas.map((p) => p.ordenParada)).toEqual([1, 2]);
  });
});
