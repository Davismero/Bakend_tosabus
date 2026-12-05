import { Module, Scope } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { JwtModule, JwtService } from '@nestjs/jwt';
import { REQUEST } from '@nestjs/core';
import { Request } from 'express';
import { CompaniesModule } from '../companies/companies.module';
import { DatabasePort } from '../companies/infrastructure/database';
import { DATABASE_PORT } from '../companies/infrastructure/tokens';
import { CerrarSesion } from './application/cerrar-sesion.use-case';
import { IniciarSesion } from './application/iniciar-sesion.use-case';
import { PasswordHasher } from './application/password-hasher';
import { EditarPerfil, ObtenerPerfil } from './application/perfil.use-cases';
import { RecuperacionRepository } from './application/recuperacion.repository';
import {
  RestablecerContrasena,
  SolicitarRecuperacionContrasena,
} from './application/recuperar-contrasena.use-case';
import { RefreshRepository } from './application/refresh.repository';
import { RegistrarUsuario } from './application/registrar-usuario.use-case';
import { RenovarToken } from './application/renovar-token.use-case';
import { TokenIssuer } from './application/token-issuer';
import { UserRepository } from './domain/user.repository';
import { AuthController } from './adapters/in/auth.controller';
import { AuthSesionController } from './adapters/in/auth-sesion.controller';
import { JwtAuthGuard } from './adapters/in/jwt-auth.guard';
import { RegistroContexto } from './adapters/in/registro-contexto';
import { RolesGuard } from './adapters/in/roles.guard';
import { BcryptHasher } from './infrastructure/bcrypt-hasher';
import { JwtTokenIssuer } from './infrastructure/jwt-token-issuer';
import { PostgresRefreshRepository } from './infrastructure/postgres-refresh.repository';
import { PostgresRecuperacionRepository } from './infrastructure/postgres-recuperacion.repository';
import { PostgresUserRepository } from './infrastructure/postgres-user.repository';
import {
  PASSWORD_HASHER,
  RECUPERACION_REPOSITORY,
  REFRESH_REPOSITORY,
  TOKEN_ISSUER,
  USER_REPOSITORY,
} from './infrastructure/tokens';

/**
 * Módulo auth (T-04 y T-05). Reutiliza DatabasePort y CompanyContext de T-03
 * sin duplicar infraestructura. El repositorio de usuarios y el caso de uso de
 * registro son por petición para que el companyId salga siempre del contexto
 * del servidor (RF-40). La emisión de JWT, renovación y cierre de sesión se
 * añaden en T-05 (RF-02).
 */
@Module({
  imports: [ConfigModule, JwtModule.register({}), CompaniesModule],
  controllers: [AuthController, AuthSesionController],
  providers: [
    RegistroContexto,
    JwtAuthGuard,
    RolesGuard,
    {
      provide: PASSWORD_HASHER,
      useFactory: (): PasswordHasher => new BcryptHasher(),
    },
    {
      provide: TOKEN_ISSUER,
      useFactory: (
        jwt: JwtService,
        configuracion: ConfigService,
      ): TokenIssuer => new JwtTokenIssuer(jwt, configuracion),
      inject: [JwtService, ConfigService],
    },
    {
      provide: REFRESH_REPOSITORY,
      inject: [DATABASE_PORT],
      useFactory: (base: DatabasePort): RefreshRepository =>
        new PostgresRefreshRepository(base),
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
    {
      provide: IniciarSesion,
      scope: Scope.REQUEST,
      inject: [USER_REPOSITORY, PASSWORD_HASHER, TOKEN_ISSUER, REFRESH_REPOSITORY],
      useFactory: (
        repositorio: UserRepository,
        hasher: PasswordHasher,
        emisor: TokenIssuer,
        refrescos: RefreshRepository,
      ): IniciarSesion =>
        new IniciarSesion(repositorio, hasher, emisor, refrescos),
    },
    {
      provide: RenovarToken,
      inject: [TOKEN_ISSUER, REFRESH_REPOSITORY],
      useFactory: (
        emisor: TokenIssuer,
        refrescos: RefreshRepository,
      ): RenovarToken => new RenovarToken(emisor, refrescos),
    },
    {
      provide: CerrarSesion,
      inject: [TOKEN_ISSUER, REFRESH_REPOSITORY],
      useFactory: (
        emisor: TokenIssuer,
        refrescos: RefreshRepository,
      ): CerrarSesion => new CerrarSesion(emisor, refrescos),
    },
    {
      provide: RECUPERACION_REPOSITORY,
      inject: [DATABASE_PORT],
      useFactory: (base: DatabasePort): RecuperacionRepository =>
        new PostgresRecuperacionRepository(base),
    },
    {
      provide: SolicitarRecuperacionContrasena,
      scope: Scope.REQUEST,
      inject: [USER_REPOSITORY, RECUPERACION_REPOSITORY],
      useFactory: (
        usuarios: UserRepository,
        recuperacion: RecuperacionRepository,
      ): SolicitarRecuperacionContrasena =>
        new SolicitarRecuperacionContrasena(usuarios, recuperacion),
    },
    {
      provide: RestablecerContrasena,
      scope: Scope.REQUEST,
      inject: [USER_REPOSITORY, RECUPERACION_REPOSITORY, PASSWORD_HASHER],
      useFactory: (
        usuarios: UserRepository,
        recuperacion: RecuperacionRepository,
        hasher: PasswordHasher,
      ): RestablecerContrasena =>
        new RestablecerContrasena(usuarios, recuperacion, hasher),
    },
    {
      provide: ObtenerPerfil,
      scope: Scope.REQUEST,
      inject: [USER_REPOSITORY],
      useFactory: (usuarios: UserRepository): ObtenerPerfil =>
        new ObtenerPerfil(usuarios),
    },
    {
      provide: EditarPerfil,
      scope: Scope.REQUEST,
      inject: [USER_REPOSITORY],
      useFactory: (usuarios: UserRepository): EditarPerfil =>
        new EditarPerfil(usuarios),
    },
  ],
  exports: [RegistrarUsuario, PASSWORD_HASHER, TOKEN_ISSUER],
})
export class AuthModule {}
