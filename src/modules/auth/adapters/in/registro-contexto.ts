import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Request } from 'express';
import { ContextoSeguridad } from '../../../companies/application/contexto-seguridad';
import { CompanyContext } from '../../../companies/infrastructure/company-context';

/**
 * Política explícita de registro (T-04, RF-01).
 *
 * Con token: se reutiliza CompanyContext (T-03), por lo que companyId y rol
 * vienen del JWT verificado, nunca del body (RF-40).
 * Sin token: se permite el alta de un pasajero nuevo usando DEFAULT_COMPANY_ID
 * de entorno y el rol fijo 'pasajero'. Es una concesión SOLO de la demo; el
 * registro anónimo es un punto sensible que el revisor debe validar (ver
 * README y notas del PR). Nunca se acepta companyId ni rol del cuerpo.
 */
@Injectable()
export class RegistroContexto {
  constructor(
    private readonly companyContext: CompanyContext,
    private readonly configuracion: ConfigService,
  ) {}

  obtener(peticion: Request): ContextoSeguridad {
    const cabecera = peticion.headers.authorization;
    if (cabecera?.startsWith('Bearer ')) {
      return this.companyContext.obtener(peticion);
    }

    const companyId = this.configuracion.get<string>('DEFAULT_COMPANY_ID');
    if (!companyId) {
      // Sin valor por defecto no se permite el registro anónimo: evitar crear
      // usuarios huérfanos de compañía (RF-40).
      throw new Error('DEFAULT_COMPANY_ID no está configurado');
    }
    return { companyId, rol: 'pasajero' };
  }
}
