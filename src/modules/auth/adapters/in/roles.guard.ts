import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  SetMetadata,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Request } from 'express';
import { ContextoSeguridad } from '../../../companies/application/contexto-seguridad';

export const ROLES_KEY = 'roles';

/** Decorador para exigir uno o varios roles en un endpoint (RF-02). */
export function Roles(...roles: ContextoSeguridad['rol'][]): MethodDecorator {
  return SetMetadata(ROLES_KEY, roles);
}

/**
 * Guard de roles (T-05, RF-02). Se usa después de `JwtAuthGuard`, que ya puso
 * el contexto del token en `request.contexto`. Si el rol no está entre los
 * permitidos, responde 403. Las pantallas por rol de app/panel se implementan
 * en tareas posteriores; aquí sólo se exponen los claims y se protegen los
 * endpoints del servidor.
 */
@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(contexto: ExecutionContext): boolean {
    const roles = this.reflector.getAllAndOverride<ContextoSeguridad['rol'][]>(
      ROLES_KEY,
      [contexto.getHandler(), contexto.getClass()],
    );
    if (!roles || roles.length === 0) {
      return true;
    }

    const peticion = contexto
      .switchToHttp()
      .getRequest<Request & { contexto?: ContextoSeguridad }>();
    const seguridad = peticion.contexto;
    if (!seguridad || !roles.includes(seguridad.rol)) {
      throw new ForbiddenException('No tiene permiso para esta operación');
    }
    return true;
  }
}
