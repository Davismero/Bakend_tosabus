import { ErrorDominioHorario } from './errores-dominio';
import {
  validarDiasSemana,
  validarHoraSalida,
  validarVigencia,
  vigenteEn,
} from './vigencia';

/** Datos editables de un horario (RF-08). */
export interface DatosHorario {
  horaSalida: string;
  diasSemana: number[];
  vigenteDesde: Date | null;
  vigenteHasta: Date | null;
}

/**
 * Entidad Horario del dominio TosaBus (RF-05, RF-08).
 * Reglas puras: sin NestJS, ORM ni SDKs externos (§8 de AGENTS.md).
 * La vigencia permite publicar cambios de horario sin borrar el histórico:
 * un horario nuevo se crea con otra fecha de inicio y el anterior se desactiva.
 */
export class Horario {
  private constructor(
    readonly id: string,
    readonly companyId: string,
    readonly rutaId: string,
    private horaSalida: string,
    private diasSemana: number[],
    private activo: boolean,
    private vigenteDesde: Date | null,
    private vigenteHasta: Date | null,
  ) {}

  static crear(datos: {
    id: string;
    companyId: string;
    rutaId: string;
    horaSalida: string;
    diasSemana: number[];
    vigenteDesde?: Date | null;
    vigenteHasta?: Date | null;
  }): Horario {
    const vigencia = validarVigencia(
      datos.vigenteDesde ?? null,
      datos.vigenteHasta ?? null,
      'La fecha de inicio de vigencia no puede ser posterior a la de fin',
      ErrorDominioHorario,
    );
    return new Horario(
      datos.id,
      datos.companyId,
      datos.rutaId,
      validarHoraSalida(datos.horaSalida),
      validarDiasSemana(datos.diasSemana),
      true,
      vigencia.desde,
      vigencia.hasta,
    );
  }

  /** Reconstruye un horario desde persistencia, sin revalidar reglas de alta. */
  static restaurar(datos: {
    id: string;
    companyId: string;
    rutaId: string;
    horaSalida: string;
    diasSemana: number[];
    activo: boolean;
    vigenteDesde: Date | null;
    vigenteHasta: Date | null;
  }): Horario {
    return new Horario(
      datos.id,
      datos.companyId,
      datos.rutaId,
      datos.horaSalida,
      [...datos.diasSemana].sort((a, b) => a - b),
      datos.activo,
      datos.vigenteDesde,
      datos.vigenteHasta,
    );
  }

  get hora(): string {
    return this.horaSalida;
  }

  get dias(): number[] {
    return [...this.diasSemana];
  }

  get estaActivo(): boolean {
    return this.activo;
  }

  get inicioVigencia(): Date | null {
    return this.vigenteDesde ? new Date(this.vigenteDesde.getTime()) : null;
  }

  get finVigencia(): Date | null {
    return this.vigenteHasta ? new Date(this.vigenteHasta.getTime()) : null;
  }

  /** Edita hora, días y vigencia (RF-08). */
  editar(datos: DatosHorario): void {
    const vigencia = validarVigencia(
      datos.vigenteDesde,
      datos.vigenteHasta,
      'La fecha de inicio de vigencia no puede ser posterior a la de fin',
      ErrorDominioHorario,
    );
    this.horaSalida = validarHoraSalida(datos.horaSalida);
    this.diasSemana = validarDiasSemana(datos.diasSemana);
    this.vigenteDesde = vigencia.desde;
    this.vigenteHasta = vigencia.hasta;
  }

  /** Desactiva el horario: deja de listarse (RF-08). */
  desactivar(): void {
    this.activo = false;
  }

  /** Activo y vigente en la fecha indicada (RF-05, RF-08). */
  aplicaEn(fecha: Date): boolean {
    return this.activo && vigenteEn(fecha, this.vigenteDesde, this.vigenteHasta);
  }

  /** `dia` usa la convención 1 = domingo ... 7 = sábado. */
  aplicaElDia(dia: number): boolean {
    return this.diasSemana.includes(dia);
  }
}
