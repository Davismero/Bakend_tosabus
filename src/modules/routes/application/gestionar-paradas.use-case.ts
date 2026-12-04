import { ContextoSeguridad } from '../../companies/application/contexto-seguridad';
import { ErrorDominioRuta } from '../domain/errores-dominio';
import { Parada } from '../domain/parada.entity';
import { RouteRepository } from '../domain/route.repository';
import { Ruta } from '../domain/ruta.entity';
import { ParadaNoEncontrada, RutaNoEncontrada } from './errores-aplicacion';

/** Datos de entrada para alta y edición de paradas (RF-08). */
export interface DatosParadaEntrada {
  nombre: string;
  direccion: string;
  latitud: number;
  longitud: number;
}

/** RF-08: alta, edición, baja y reordenamiento de paradas de una ruta. */
export class GestionarParadas {
  constructor(
    private readonly repositorio: RouteRepository,
    private readonly generadorId: () => string = () => crypto.randomUUID(),
  ) {}

  /** Da de alta una parada al final de la ruta (orden consecutivo desde 1). */
  async anadir(
    rutaId: string,
    datos: DatosParadaEntrada,
    contexto: ContextoSeguridad,
  ): Promise<Parada> {
    const ruta = await this.obtenerRuta(rutaId, contexto);
    const guardadas = await this.repositorio.listarParadas(
      contexto.companyId,
      rutaId,
    );
    // Se reconstruye la ruta con las paradas actuales para calcular el orden.
    const conParadas = Ruta.restaurar({
      id: ruta.id,
      companyId: ruta.companyId,
      nombre: ruta.nombreRuta,
      origen: ruta.origenRuta,
      destino: ruta.destinoRuta,
      activa: ruta.estaActiva,
      paradas: guardadas,
    });
    const parada = conParadas.anadirParada({ ...datos, id: this.generadorId() });
    return this.repositorio.guardarParada(parada);
  }

  /** Edita nombre, dirección y coordenadas de una parada de la ruta. */
  async editar(
    rutaId: string,
    paradaId: string,
    datos: DatosParadaEntrada,
    contexto: ContextoSeguridad,
  ): Promise<Parada> {
    const parada = await this.obtenerParada(rutaId, paradaId, contexto);
    parada.editar(datos);
    const actualizada = await this.repositorio.actualizarParada(parada);
    if (!actualizada) {
      throw new ParadaNoEncontrada();
    }
    return actualizada;
  }

  /** Elimina una parada y compacta los órdenes restantes desde 1. */
  async eliminar(
    rutaId: string,
    paradaId: string,
    contexto: ContextoSeguridad,
  ): Promise<void> {
    await this.obtenerParada(rutaId, paradaId, contexto);
    await this.repositorio.eliminarParada(contexto.companyId, paradaId);
    const restantes = await this.repositorio.listarParadas(
      contexto.companyId,
      rutaId,
    );
    const ids = [...restantes]
      .sort((a, b) => a.ordenParada - b.ordenParada)
      .map((p) => p.id);
    await this.repositorio.reordenarParadas(
      contexto.companyId,
      rutaId,
      ids,
    );
  }

  /** Reordena todas las paradas según el listado de ids (sin duplicados). */
  async reordenar(
    rutaId: string,
    idsEnOrden: string[],
    contexto: ContextoSeguridad,
  ): Promise<void> {
    const paradas = await this.repositorio.listarParadas(
      contexto.companyId,
      rutaId,
    );
    const idsActuales = new Set(paradas.map((p) => p.id));
    if (
      idsEnOrden.length !== idsActuales.size ||
      new Set(idsEnOrden).size !== idsEnOrden.length ||
      idsEnOrden.some((id) => !idsActuales.has(id))
    ) {
      throw new ErrorDominioRuta(
        'El reordenamiento debe incluir cada parada una sola vez',
      );
    }
    await this.repositorio.reordenarParadas(
      contexto.companyId,
      rutaId,
      idsEnOrden,
    );
  }

  private async obtenerRuta(
    rutaId: string,
    contexto: ContextoSeguridad,
  ): Promise<Ruta> {
    const ruta = await this.repositorio.buscarPorId(contexto.companyId, rutaId);
    if (!ruta) {
      throw new RutaNoEncontrada();
    }
    return ruta;
  }

  private async obtenerParada(
    rutaId: string,
    paradaId: string,
    contexto: ContextoSeguridad,
  ): Promise<Parada> {
    await this.obtenerRuta(rutaId, contexto);
    const paradas = await this.repositorio.listarParadas(
      contexto.companyId,
      rutaId,
    );
    const parada = paradas.find((p) => p.id === paradaId);
    if (!parada) {
      throw new ParadaNoEncontrada();
    }
    return parada;
  }
}
