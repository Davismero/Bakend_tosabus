import { ContextoSeguridad } from '../../companies/application/contexto-seguridad';
import { Ruta } from '../domain/ruta.entity';
import { RouteRepository } from '../domain/route.repository';
import { RutaNoEncontrada } from './errores-aplicacion';

/** RF-08: edita nombre, origen y destino de una ruta de la compañía del token. */
export class EditarRuta {
  constructor(private readonly repositorio: RouteRepository) {}

  async ejecutar(
    id: string,
    datos: { nombre: string; origen: string; destino: string },
    contexto: ContextoSeguridad,
  ): Promise<Ruta> {
    const ruta = await this.repositorio.buscarPorId(contexto.companyId, id);
    if (!ruta) {
      throw new RutaNoEncontrada();
    }
    ruta.editar(datos);
    const actualizada = await this.repositorio.actualizar(ruta);
    if (!actualizada) {
      throw new RutaNoEncontrada();
    }
    return actualizada;
  }
}
