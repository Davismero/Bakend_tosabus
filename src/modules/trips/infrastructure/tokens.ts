import { InjectionToken } from '@nestjs/core';

/** Tokens de inyección de dependencias del módulo trips. */
export const VIAJE_REPOSITORY = new InjectionToken<symbol>('VIAJE_REPOSITORY');
