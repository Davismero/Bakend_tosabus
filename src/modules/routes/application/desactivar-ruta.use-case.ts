import { ContextoSeguridad } from '../../companies/application/contexto-seguridad';
import { Ruta } from '../domain/ruta.entity';
import { RouteRepository } from '../domain/route.repository';
import { RutaNoEncontrada } from './errores-aplicacion';

/** RF-08: desactiva una ruta; deja de aparecer en el listado de RF-05. */
export class DesactivarRuta {
  constructor(private readonly repositorio: RouteRepository) {}

  async ejecutar(id: string, contexto: ContextoSeguridad): Promise<Ruta> {
    const ruta = await this.repositorio.desactivar(contexto.companyId, id);
    if (!ruta) {
      throw new RutaNoEncontrada();
    }
    return ruta;
  }
}
