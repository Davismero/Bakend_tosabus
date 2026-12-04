import { ContextoSeguridad } from '../../companies/application/contexto-seguridad';
import { Horario } from '../domain/horario.entity';
import { ScheduleRepository } from '../domain/schedule.repository';
import { fechaObligatoria } from '../domain/vigencia';

/** RF-08: da de alta un horario activo en la compañía del token (RF-40). */
export class CrearHorario {
  constructor(
    private readonly repositorio: ScheduleRepository,
    private readonly generadorId: () => string = () => crypto.randomUUID(),
  ) {}

  async ejecutar(
    datos: {
      rutaId: string;
      horaSalida: string;
      diasSemana: number[];
      vigenteDesde?: string | null;
      vigenteHasta?: string | null;
    },
    contexto: ContextoSeguridad,
  ): Promise<Horario> {
    return this.repositorio.guardarHorario(
      Horario.crear({
        id: this.generadorId(),
        companyId: contexto.companyId,
        rutaId: datos.rutaId,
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
      }),
    );
  }
}
