import { ContextoSeguridad } from '../../companies/application/contexto-seguridad';
import { RutaNoEncontrada } from './errores-aplicacion';
import { RouteRepository } from '../domain/route.repository';
import { Ruta } from '../domain/ruta.entity';

/** Obtiene una ruta con sus paradas ordenadas, dentro de la compañía del token. */
export class ObtenerRuta {
  constructor(private readonly repositorio: RouteRepository) {}

  async ejecutar(id: string, contexto: ContextoSeguridad): Promise<Ruta> {
    const ruta = await this.repositorio.buscarPorId(contexto.companyId, id);
    if (!ruta) {
      throw new RutaNoEncontrada();
    }
    return ruta;
  }
}
