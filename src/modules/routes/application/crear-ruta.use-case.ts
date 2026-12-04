import { ContextoSeguridad } from '../../companies/application/contexto-seguridad';
import { Ruta } from '../domain/ruta.entity';
import { RouteRepository } from '../domain/route.repository';

/** RF-08: da de alta una ruta activa en la compañía del token. */
export class CrearRuta {
  constructor(
    private readonly repositorio: RouteRepository,
    private readonly generadorId: () => string = () => crypto.randomUUID(),
  ) {}

  async ejecutar(
    datos: { nombre: string; origen: string; destino: string },
    contexto: ContextoSeguridad,
  ): Promise<Ruta> {
    const ruta = Ruta.crear({ ...datos, id: this.generadorId(), companyId: contexto.companyId });
    return this.repositorio.guardar(ruta);
  }
}
