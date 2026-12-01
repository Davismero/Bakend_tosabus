import { ContextoSeguridad } from '../../companies/application/contexto-seguridad';
import { Horario } from '../domain/horario.entity';
import { ScheduleRepository } from '../domain/schedule.repository';
import { HorarioNoEncontrado } from './errores-aplicacion';

/** RF-08: desactiva un horario; deja de aparecer en el listado de RF-05. */
export class DesactivarHorario {
  constructor(private readonly repositorio: ScheduleRepository) {}

  async ejecutar(id: string, contexto: ContextoSeguridad): Promise<Horario> {
    const horario = await this.repositorio.desactivarHorario(
      contexto.companyId,
      id,
    );
    if (!horario) {
      throw new HorarioNoEncontrado();
    }
    return horario;
  }
}
