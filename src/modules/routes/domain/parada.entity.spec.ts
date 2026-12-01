import { ErrorDominioRuta } from './errores-dominio';
import { Parada, validarCoordenadas } from './parada.entity';

describe('Parada (dominio, RF-05/RF-08)', () => {
  const datos = {
    id: 'p-1',
    companyId: 'comp-a',
    rutaId: 'r-1',
    nombre: 'Parada Central',
    direccion: 'Av. 24 de Mayo y Sucre',
    latitud: -1.0436,
    longitud: -80.1581,
  };

  it('crea una parada con coordenadas válidas', () => {
    const parada = Parada.crear(datos);
    expect(parada.nombreParada).toBe('Parada Central');
    expect(parada.posicion).toEqual({
      latitud: -1.0436,
      longitud: -80.1581,
    });
    expect(parada.ordenParada).toBe(0);
  });

  it('rechaza coordenadas fuera de rango', () => {
    expect(() => validarCoordenadas(91, 0)).toThrow(ErrorDominioRuta);
    expect(() => validarCoordenadas(0, -181)).toThrow(ErrorDominioRuta);
    expect(() => validarCoordenadas(Number.NaN, 0)).toThrow(ErrorDominioRuta);
  });

  it('rechaza una parada sin nombre o sin dirección', () => {
    expect(() => Parada.crear({ ...datos, nombre: '   ' })).toThrow(
      ErrorDominioRuta,
    );
    expect(() => Parada.crear({ ...datos, direccion: '   ' })).toThrow(
      ErrorDominioRuta,
    );
  });

  it('edita nombre, dirección y coordenadas', () => {
    const parada = Parada.crear(datos);
    parada.editar({
      nombre: 'Terminal',
      direccion: 'Av. Eloy Alfaro',
      latitud: -1.05,
      longitud: -80.16,
    });
    expect(parada.nombreParada).toBe('Terminal');
    expect(parada.posicion.latitud).toBe(-1.05);
  });

  it('rechaza un orden no entero o menor a 1 al reordenar', () => {
    const parada = Parada.crear({ ...datos, orden: 1 });
    expect(() => parada.reordenar(0)).toThrow(ErrorDominioRuta);
    expect(() => parada.reordenar(1.5)).toThrow(ErrorDominioRuta);
    parada.reordenar(3);
    expect(parada.ordenParada).toBe(3);
  });
});
