import { InjectionToken } from '@nestjs/core';

/** Tokens de inyección de dependencias del módulo fleet. */
export const BUS_REPOSITORY = new InjectionToken<symbol>('BUS_REPOSITORY');
export const CONDUCTOR_REPOSITORY = new InjectionToken<symbol>(
  'CONDUCTOR_REPOSITORY',
);
