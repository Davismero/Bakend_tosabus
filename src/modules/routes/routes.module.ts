import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { JwtAuthGuard } from '../auth/adapters/in/jwt-auth.guard';
import { RolesGuard } from '../auth/adapters/in/roles.guard';
import { CompaniesModule } from '../companies/companies.module';
import { DATABASE_PORT } from '../companies/infrastructure/tokens';
import { DatabasePort } from '../companies/infrastructure/database';
import { CrearRuta } from './application/crear-ruta.use-case';
import { DesactivarRuta } from './application/desactivar-ruta.use-case';
import { EditarRuta } from './application/editar-ruta.use-case';
import { GestionarParadas } from './application/gestionar-paradas.use-case';
import { ListarRutasActivas } from './application/listar-rutas-activas.use-case';
import { ObtenerRuta } from './application/obtener-ruta.use-case';
import { RouteRepository } from './domain/route.repository';
import { RoutesController } from './adapters/in/routes.controller';
import { PostgresRouteRepository } from './infrastructure/postgres-route.repository';
import { ROUTE_REPOSITORY } from './infrastructure/tokens';

/**
 * Módulo routes (T-06, RF-05 y RF-08). Reutiliza `DatabasePort`,
 * `CompanyContext`, `JwtAuthGuard` y `RolesGuard` sin duplicarlos (RF-40).
 * El repositorio es stateless: el companyId se pasa desde el contexto del JWT
 * en cada llamada, nunca se toma de un parámetro del cliente.
 */
@Module({
  imports: [CompaniesModule, AuthModule],
  controllers: [RoutesController],
  providers: [
    JwtAuthGuard,
    RolesGuard,
    {
      provide: ROUTE_REPOSITORY,
      inject: [DATABASE_PORT],
      useFactory: (base: DatabasePort): RouteRepository =>
        new PostgresRouteRepository(base),
    },
    {
      provide: ListarRutasActivas,
      inject: [ROUTE_REPOSITORY],
      useFactory: (repositorio: RouteRepository): ListarRutasActivas =>
        new ListarRutasActivas(repositorio),
    },
    {
      provide: ObtenerRuta,
      inject: [ROUTE_REPOSITORY],
      useFactory: (repositorio: RouteRepository): ObtenerRuta =>
        new ObtenerRuta(repositorio),
    },
    {
      provide: CrearRuta,
      inject: [ROUTE_REPOSITORY],
      useFactory: (repositorio: RouteRepository): CrearRuta =>
        new CrearRuta(repositorio),
    },
    {
      provide: EditarRuta,
      inject: [ROUTE_REPOSITORY],
      useFactory: (repositorio: RouteRepository): EditarRuta =>
        new EditarRuta(repositorio),
    },
    {
      provide: DesactivarRuta,
      inject: [ROUTE_REPOSITORY],
      useFactory: (repositorio: RouteRepository): DesactivarRuta =>
        new DesactivarRuta(repositorio),
    },
    {
      provide: GestionarParadas,
      inject: [ROUTE_REPOSITORY],
      useFactory: (repositorio: RouteRepository): GestionarParadas =>
        new GestionarParadas(repositorio),
    },
  ],
  exports: [ROUTE_REPOSITORY],
})
export class RoutesModule {}
