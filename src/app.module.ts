import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AppController } from './app.controller';
import { validarVariablesEntorno } from './config/env.validation';
import { AuthModule } from './modules/auth/auth.module';
import { CompaniesModule } from './modules/companies/companies.module';
import { RoutesModule } from './modules/routes/routes.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: '.env',
      validate: validarVariablesEntorno,
      cache: true,
    }),
    CompaniesModule,
    AuthModule,
    RoutesModule,
  ],
  controllers: [AppController],
})
export class AppModule {}
