import { ContextoSeguridad } from '../../companies/application/contexto-seguridad';
import { Conductor } from '../domain/conductor.entity';
import { ConductorRepository } from '../domain/conductor.repository';
import { LicenciaConductorDuplicada } from './errores-aplicacion';

/** RF-33: da de alta un conductor en la compañía del token verificando licencia única. */
export class CrearConductor {
  constructor(
    private readonly repositorio: ConductorRepository,
    private readonly generadorId: () => string = () => crypto.randomUUID(),
  ) {}

  async ejecutar(
    datos: {
      nombre: string;
      licencia: string;
      telefono?: string | null;
      usuarioId?: string | null;
    },
    contexto: ContextoSeguridad,
  ): Promise<Conductor> {
    const conductor = Conductor.crear({
      id: this.generadorId(),
      companyId: contexto.companyId,
      nombre: datos.nombre,
      licencia: datos.licencia,
      telefono: datos.telefono,
      usuarioId: datos.usuarioId,
    });
    const duplicada = await this.repositorio.existeLicencia(
      contexto.companyId,
      conductor.numeroLicencia,
    );
    if (duplicada) {
      throw new LicenciaConductorDuplicada();
    }
    return this.repositorio.guardar(conductor);
  }
}
