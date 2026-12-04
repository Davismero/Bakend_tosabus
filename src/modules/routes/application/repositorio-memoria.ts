import { Parada } from '../domain/parada.entity';
import { RouteRepository } from '../domain/route.repository';
import { Ruta } from '../domain/ruta.entity';

/**
 * Doble de `RouteRepository` para pruebas sin base de datos.
 * Refuerza el aislamiento por compañía (RF-40): ninguna operación devuelve o
 * modifica filas de otra compañía, igual que haría RLS en PostgreSQL.
 */
export class RepositorioRutasMemoria implements RouteRepository {
  private readonly rutas = new Map<string, Ruta>();
  private readonly paradas = new Map<string, Parada>();

  constructor(private readonly companiasConDatos: string[] = []) {}

  private clave(companyId: string, id: string): string {
    return `${companyId}:${id}`;
  }

  private esDeCompania<T extends { companyId: string }>(
    entidad: T,
    companyId: string,
  ): boolean {
    return entidad.companyId === companyId;
  }

  async listarActivas(companyId: string): Promise<Ruta[]> {
    return [...this.rutas.values()]
      .filter((r) => this.esDeCompania(r, companyId) && r.estaActiva)
      .map((r) => Ruta.restaurar({
        id: r.id,
        companyId: r.companyId,
        nombre: r.nombreRuta,
        origen: r.origenRuta,
        destino: r.destinoRuta,
        activa: r.estaActiva,
        paradas: this.paradasDe(r.id, companyId),
      }));
  }

  async buscarPorId(companyId: string, id: string): Promise<Ruta | null> {
    const ruta = this.rutas.get(this.clave(companyId, id));
    if (!ruta || !this.esDeCompania(ruta, companyId)) {
      return null;
    }
    return Ruta.restaurar({
      id: ruta.id,
      companyId: ruta.companyId,
      nombre: ruta.nombreRuta,
      origen: ruta.origenRuta,
      destino: ruta.destinoRuta,
      activa: ruta.estaActiva,
      paradas: this.paradasDe(ruta.id, companyId),
    });
  }

  async guardar(ruta: Ruta): Promise<Ruta> {
    this.rutas.set(this.clave(ruta.companyId, ruta.id), ruta);
    return ruta;
  }

  async actualizar(ruta: Ruta): Promise<Ruta | null> {
    const clave = this.clave(ruta.companyId, ruta.id);
    if (!this.rutas.has(clave)) {
      return null;
    }
    this.rutas.set(clave, ruta);
    return ruta;
  }

  async desactivar(companyId: string, id: string): Promise<Ruta | null> {
    const ruta = await this.buscarPorId(companyId, id);
    if (!ruta) {
      return null;
    }
    ruta.cambiarActiva(false);
    await this.guardar(ruta);
    return ruta;
  }

  async listarParadas(companyId: string, rutaId: string): Promise<Parada[]> {
    return this.paradasDe(rutaId, companyId);
  }

  async guardarParada(parada: Parada): Promise<Parada> {
    this.paradas.set(this.clave(parada.companyId, parada.id), parada);
    return parada;
  }

  async actualizarParada(parada: Parada): Promise<Parada | null> {
    const clave = this.clave(parada.companyId, parada.id);
    if (!this.paradas.has(clave)) {
      return null;
    }
    this.paradas.set(clave, parada);
    return parada;
  }

  async eliminarParada(companyId: string, paradaId: string): Promise<void> {
    const clave = this.clave(companyId, paradaId);
    const parada = this.paradas.get(clave);
    if (parada && this.esDeCompania(parada, companyId)) {
      this.paradas.delete(clave);
    }
  }

  async reordenarParadas(
    companyId: string,
    rutaId: string,
    idsEnOrden: string[],
  ): Promise<void> {
    const paradas = this.paradasDe(rutaId, companyId);
    idsEnOrden.forEach((id, indice) => {
      const parada = this.paradas.get(this.clave(companyId, id));
      if (parada && paradas.includes(parada)) {
        parada.reordenar(indice + 1);
      }
    });
  }

  private paradasDe(rutaId: string, companyId: string): Parada[] {
    return [...this.paradas.values()]
      .filter(
        (p) =>
          p.rutaId === rutaId &&
          this.esDeCompania(p, companyId),
      )
      .sort((a, b) => a.ordenParada - b.ordenParada);
  }

  /** Utilidad de prueba: precarga una ruta de otra compañía (RF-40). */
  async sembrarRutaDeOtraCompania(ruta: Ruta): Promise<void> {
    if (!this.companiasConDatos.includes(ruta.companyId)) {
      this.companiasConDatos.push(ruta.companyId);
    }
    await this.guardar(ruta);
  }
}
