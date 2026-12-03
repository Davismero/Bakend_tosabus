import { InjectionToken } from '@nestjs/core';

/** Tokens de inyección de dependencias del módulo bookings. */
export const BOLETO_REPOSITORY = new InjectionToken<symbol>('BOLETO_REPOSITORY');
