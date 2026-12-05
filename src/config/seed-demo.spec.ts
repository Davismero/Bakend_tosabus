import { COMPANIA_DEMO_ID, DATOS_DEMO_TOSABUS } from './seed-demo';

describe('seed-demo (T-41)', () => {
  it('define datos de ejemplo realistas para Tosagua/Manabí sin datos reales de personas', () => {
    expect(DATOS_DEMO_TOSABUS.compania.id).toBe(COMPANIA_DEMO_ID);
    expect(DATOS_DEMO_TOSABUS.rutas.length).toBeGreaterThanOrEqual(2);
    expect(DATOS_DEMO_TOSABUS.usuarios.map((u) => u.rol)).toEqual([
      'administrador',
      'superadministrador',
      'conductor',
      'pasajero',
    ]);

    for (const ruta of DATOS_DEMO_TOSABUS.rutas) {
      expect(ruta.paradas.length).toBeGreaterThanOrEqual(2);
      for (const parada of ruta.paradas) {
        expect(parada.latitud).toBeGreaterThan(-2);
        expect(parada.latitud).toBeLessThan(0);
        expect(parada.longitud).toBeGreaterThan(-82);
        expect(parada.longitud).toBeLessThan(-79);
      }
    }
  });
});
