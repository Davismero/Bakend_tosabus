import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { JwtAuthGuard } from '../auth/adapters/in/jwt-auth.guard';
import { RolesGuard } from '../auth/adapters/in/roles.guard';
import { CompaniesModule } from '../companies/companies.module';
import { DatabasePort } from '../companies/infrastructure/database';
import { DATABASE_PORT } from '../companies/infrastructure/tokens';
import { ReportsController } from './adapters/in/reports.controller';
import { GenerarReporteOcupacion } from './application/generar-reporte-ocupacion.use-case';
import { GenerarReporteVentas } from './application/generar-reporte-ventas.use-case';
import { ReportesRepository } from './domain/reportes.repository';
import { PostgresReportesRepository } from './infrastructure/postgres-reportes.repository';
import { REPORTES_REPOSITORY } from './infrastructure/tokens';

/**
 * Módulo reports (T-37, T-38, RF-35, RF-36, RF-37, RF-40).
 */
@Module({
  imports: [CompaniesModule, AuthModule],
  controllers: [ReportsController],
  providers: [
    JwtAuthGuard,
    RolesGuard,
    {
      provide: REPORTES_REPOSITORY,
      inject: [DATABASE_PORT],
      useFactory: (base: DatabasePort): ReportesRepository =>
        new PostgresReportesRepository(base),
    },
    {
      provide: GenerarReporteVentas,
      inject: [REPORTES_REPOSITORY],
      useFactory: (repo: ReportesRepository): GenerarReporteVentas =>
        new GenerarReporteVentas(repo),
    },
    {
      provide: GenerarReporteOcupacion,
      inject: [REPORTES_REPOSITORY],
      useFactory: (repo: ReportesRepository): GenerarReporteOcupacion =>
        new GenerarReporteOcupacion(repo),
    },
  ],
  exports: [REPORTES_REPOSITORY, GenerarReporteVentas, GenerarReporteOcupacion],
})
export class ReportsModule {}
