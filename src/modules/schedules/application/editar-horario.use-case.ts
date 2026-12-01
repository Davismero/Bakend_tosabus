import { ContextoSeguridad } from '../../companies/application/contexto-seguridad';
import { Horario } from '../domain/horario.entity';
import { ScheduleRepository } from '../domain/schedule.repository';
import { fechaObligatoria } from '../domain/vigencia';
import { HorarioNoEncontrado } from './errores-aplicacion';

/** RF-08: edita hora, días y vigencia de un horario de la compañía del token. */
export class EditarHorario {
  constructor(private readonly repositorio: ScheduleRepository) {}

  async ejecutar(
    id: string,
    datos: {
      horaSalida: string;
      diasSemana: number[];
      vigenteDesde?: string | null;
      vigenteHasta?: string | null;
    },
    contexto: ContextoSeguridad,
  ): Promise<Horario> {
    const horario = await this.repositorio.buscarHorarioPorId(
      contexto.companyId,
      id,
    );
    if (!horario) {
      throw new HorarioNoEncontrado();
    }
    horario.editar({
      horaSalida: datos.horaSalida,
      diasSemana: datos.diasSemana,
      vigenteDesde: datos.vigenteDesde
        ? fechaObligatoria(
            datos.vigenteDesde,
            'La fecha de inicio de vigencia debe tener el formato YYYY-MM-DD',
          )
        : null,
      vigenteHasta: datos.vigenteHasta
        ? fechaObligatoria(
            datos.vigenteHasta,
            'La fecha de fin de vigencia debe tener el formato YYYY-MM-DD',
          )
        : null,
    });
    const actualizado = await this.repositorio.actualizarHorario(horario);
    if (!actualizado) {
      throw new HorarioNoEncontrado();
    }
    return actualizado;
  }
}
