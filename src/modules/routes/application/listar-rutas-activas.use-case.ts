import { ContextoSeguridad } from '../../companies/application/contexto-seguridad';
import { Ruta } from '../domain/ruta.entity';
import { RouteRepository } from '../domain/route.repository';

/** RF-05: lista las rutas activas con origen, destino y paradas ordenadas. */
export class ListarRutasActivas {
  constructor(private readonly repositorio: RouteRepository) {}

  async ejecutar(contexto: ContextoSeguridad): Promise<Ruta[]> {
    // El companyId sale del token del servidor, nunca del cliente (RF-40).
    return this.repositorio.listarActivas(contexto.companyId);
  }
}
