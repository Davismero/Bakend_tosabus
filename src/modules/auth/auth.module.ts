import { Module, Scope } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { REQUEST } from '@nestjs/core';
import { Request } from 'express';
import { CompaniesModule } from '../companies/companies.module';
import { DatabasePort } from '../companies/infrastructure/database';
import { DATABASE_PORT } from '../companies/infrastructure/tokens';
import { RegistrarUsuario } from './application/registrar-usuario.use-case';
import { PasswordHasher } from './application/password-hasher';
import { UserRepository } from './domain/user.repository';
import { AuthController } from './adapters/in/auth.controller';
import { RegistroContexto } from './adapters/in/registro-contexto';
import { BcryptHasher } from './infrastructure/bcrypt-hasher';
import { PostgresUserRepository } from './infrastructure/postgres-user.repository';
import { PASSWORD_HASHER, USER_REPOSITORY } from './infrastructure/tokens';

/**
 * Módulo auth (T-04). Reutiliza DatabasePort y CompanyContext de T-03 sin
 * duplicar la infraestructura de compañías. El repositorio y el caso de uso son
 * por petición para que el companyId salga siempre del contexto del servidor
 * (RF-40). La emisión de JWT (login/logout) se añade en T-05.
 */
@Module({
  imports: [ConfigModule, CompaniesModule],
  controllers: [AuthController],
  providers: [
    RegistroContexto,
    {
      provide: PASSWORD_HASHER,
      useFactory: (): PasswordHasher => new BcryptHasher(),
    },
    {
      provide: USER_REPOSITORY,
      scope: Scope.REQUEST,
      inject: [DATABASE_PORT, RegistroContexto, REQUEST],
      useFactory: (
        base: DatabasePort,
        registroContexto: RegistroContexto,
        peticion: Request,
      ): UserRepository => {
        // RegistroContexto usa CompanyContext de T-03 cuando hay token (RF-40)
        // y la compañía demo por entorno cuando no lo hay (política T-04).
        const companyId = registroContexto.obtener(peticion).companyId;
        return new PostgresUserRepository(base, companyId);
      },
    },
    {
      provide: RegistrarUsuario,
      scope: Scope.REQUEST,
      inject: [USER_REPOSITORY, PASSWORD_HASHER],
      useFactory: (
        repositorio: UserRepository,
        hasher: PasswordHasher,
      ): RegistrarUsuario => new RegistrarUsuario(repositorio, hasher),
    },
  ],
  exports: [RegistrarUsuario, PASSWORD_HASHER],
})
export class AuthModule {}
