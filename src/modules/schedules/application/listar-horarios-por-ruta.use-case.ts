import { ContextoSeguridad } from '../../companies/application/contexto-seguridad';
import { Horario } from '../domain/horario.entity';
import { ScheduleRepository } from '../domain/schedule.repository';
import { fechaDesdeTexto } from '../domain/vigencia';

/**
 * RF-05/RF-08: lista los horarios activos y vigentes de una ruta, ordenados
 * por hora de salida. El companyId sale del JWT (RF-40).
 */
export class ListarHorariosPorRuta {
  constructor(private readonly repositorio: ScheduleRepository) {}

  async ejecutar(
    rutaId: string,
    fecha: string,
    contexto: ContextoSeguridad,
  ): Promise<Horario[]> {
    const dia = fechaDesdeTexto(fecha);
    if (!dia) {
      throw new Error('La fecha debe tener el formato YYYY-MM-DD');
    }
    return this.repositorio.listarHorarios(contexto.companyId, rutaId, dia);
  }
}
