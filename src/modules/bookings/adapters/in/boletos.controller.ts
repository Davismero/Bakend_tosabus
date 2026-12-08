import {
  BadRequestException,
  Body,
  ConflictException,
  Controller,
  Delete,
  Get,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { Request } from 'express';
import { JwtAuthGuard } from '../../../auth/adapters/in/jwt-auth.guard';
import { Roles, RolesGuard } from '../../../auth/adapters/in/roles.guard';
import { ContextoSeguridad } from '../../../companies/application/contexto-seguridad';
import { CancelarReserva } from '../../application/cancelar-reserva.use-case';
import { CrearReserva } from '../../application/crear-reserva.use-case';
import { ExpirarReservas } from '../../application/expirar-reservas.use-case';
import { ListarBoletos } from '../../application/listar-boletos.use-case';
import { ObtenerBoleto } from '../../application/obtener-boleto.use-case';
import { ValidarQR } from '../../application/validar-qr.use-case';
import { Boleto } from '../../domain/boleto.entity';
import { ErrorDominioBoleto } from '../../domain/errores-dominio';
import {
  AsientoOcupado,
  BoletoNoEmitido,
  BoletoNoEncontrado,
  BoletoQRInvalido,
  BoletoYaUsado,
  ViajeNoCoincide,
} from '../../application/errores-aplicacion';
import {
  BoletoResponseDto,
  CrearReservaDto,
  ListarBoletosQueryDto,
  ValidarQRDto,
} from './boletos.dto';

type ContextoRequest = Request & { contexto?: ContextoSeguridad };

function contextoDe(peticion: ContextoRequest): ContextoSeguridad {
  if (!peticion.contexto) {
    throw new BadRequestException('No se pudo identificar al solicitante');
  }
  return peticion.contexto;
}

function aRespuesta(boleto: Boleto): BoletoResponseDto {
  return {
    id: boleto.id,
    viajeId: boleto.viajeId,
    pasajeroId: boleto.pasajeroId,
    numeroAsiento: boleto.getNumeroAsiento,
    estado: boleto.getEstado,
    codigoQR: boleto.getCodigoQR,
    fechaUso: boleto.getFechaUso,
    creadoEn: boleto.creadoEn,
    expiraEn: boleto.getExpiraEn,
  };
}

function traducirError(error: unknown): never {
  if (error instanceof BoletoNoEncontrado) {
    throw new NotFoundException(error.message);
  }
  if (
    error instanceof BoletoQRInvalido ||
    error instanceof BoletoNoEmitido ||
    error instanceof ViajeNoCoincide ||
    error instanceof ErrorDominioBoleto
  ) {
    throw new BadRequestException(error.message);
  }
  if (error instanceof AsientoOcupado || error instanceof BoletoYaUsado) {
    throw new ConflictException(error.message);
  }
  throw error;
}

/**
 * Adaptador de entrada REST para reservas y boletos (T-15, T-17, T-20).
 * El companyId se toma siempre del JWT del servidor (RF-40).
 * Nunca se manejan datos de tarjeta (RF-22).
 */
@ApiTags('bookings')
@ApiBearerAuth()
@Controller('bookings')
@UseGuards(JwtAuthGuard, RolesGuard)
export class BoletosController {
  constructor(
    private readonly crearReserva: CrearReserva,
    private readonly listarBoletos: ListarBoletos,
    private readonly obtenerBoleto: ObtenerBoleto,
    private readonly validarQrCaso: ValidarQR,
    private readonly expirarReservas: ExpirarReservas,
    private readonly cancelarReserva: CancelarReserva,
  ) {}

  @Post()
  @Roles('pasajero', 'administrador', 'superadministrador')
  @ApiOperation({ summary: 'Reserva un asiento en un viaje (RF-10, RF-11)' })
  @ApiCreatedResponse({ type: BoletoResponseDto })
  @ApiBadRequestResponse({ description: 'Datos de reserva inválidos' })
  @ApiConflictResponse({ description: 'El asiento ya está ocupado' })
  @ApiForbiddenResponse({
    description: 'Se requiere rol de pasajero o administrador',
  })
  async reservar(
    @Body() datos: CrearReservaDto,
    @Req() peticion: ContextoRequest,
  ): Promise<BoletoResponseDto> {
    try {
      const boleto = await this.crearReserva.ejecutar(
        {
          viajeId: datos.viajeId,
          pasajeroId: datos.pasajeroId,
          numeroAsiento: datos.numeroAsiento,
        },
        contextoDe(peticion),
      );
      return aRespuesta(boleto);
    } catch (error) {
      return traducirError(error);
    }
  }

  @Get()
  @Roles('pasajero', 'conductor', 'administrador', 'superadministrador')
  @ApiOperation({ summary: 'Lista los boletos de la compañía (RF-15)' })
  @ApiOkResponse({ type: [BoletoResponseDto] })
  @ApiUnauthorizedResponse({ description: 'Token ausente o inválido' })
  @ApiForbiddenResponse({ description: 'Se requiere rol válido' })
  async listar(
    @Query() consulta: ListarBoletosQueryDto,
    @Req() peticion: ContextoRequest,
  ): Promise<BoletoResponseDto[]> {
    const lista = await this.listarBoletos.ejecutar(contextoDe(peticion), {
      estado: consulta.estado,
      pasajeroId: consulta.pasajeroId,
      viajeId: consulta.viajeId,
    });
    return lista.map(aRespuesta);
  }

  @Get(':id')
  @Roles('pasajero', 'conductor', 'administrador', 'superadministrador')
  @ApiOperation({ summary: 'Consulta un boleto por id (RF-15)' })
  @ApiOkResponse({ type: BoletoResponseDto })
  @ApiNotFoundResponse({ description: 'Boleto no encontrado' })
  @ApiForbiddenResponse({ description: 'Se requiere rol válido' })
  async obtener(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Req() peticion: ContextoRequest,
  ): Promise<BoletoResponseDto> {
    try {
      return aRespuesta(
        await this.obtenerBoleto.ejecutar(id, contextoDe(peticion)),
      );
    } catch (error) {
      return traducirError(error);
    }
  }

  @Post(':id/cancelar')
  @Roles('pasajero', 'administrador', 'superadministrador')
  @ApiOperation({
    summary: 'Cancela una reserva y libera el asiento (T-18, RF-14)',
  })
  @ApiOkResponse({ type: BoletoResponseDto })
  @ApiBadRequestResponse({
    description: 'El boleto no puede cancelarse en su estado actual',
  })
  @ApiNotFoundResponse({ description: 'Boleto no encontrado' })
  @ApiForbiddenResponse({ description: 'Rol no autorizado' })
  async cancelar(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Req() peticion: ContextoRequest,
  ): Promise<BoletoResponseDto> {
    try {
      const boleto = await this.cancelarReserva.ejecutar(
        id,
        contextoDe(peticion),
      );
      return aRespuesta(boleto);
    } catch (error) {
      return traducirError(error);
    }
  }

  @Delete(':id')
  @Roles('pasajero', 'administrador', 'superadministrador')
  @ApiOperation({
    summary:
      'Elimina del historial un boleto cancelado, usado o expirado (retención 15 días)',
  })
  @ApiOkResponse({ description: 'Boleto eliminado del historial' })
  @ApiBadRequestResponse({
    description: 'Solo se pueden eliminar boletos inactivos',
  })
  @ApiNotFoundResponse({ description: 'Boleto no encontrado' })
  async eliminar(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Req() peticion: ContextoRequest,
  ): Promise<{ eliminado: boolean }> {
    try {
      await this.obtenerBoleto.eliminarDeHistorial(id, contextoDe(peticion));
      return { eliminado: true };
    } catch (error) {
      return traducirError(error);
    }
  }

  @Post('expirar')
  @Roles('administrador', 'superadministrador')
  @ApiOperation({
    summary:
      'Expira reservas `reservado` vencidas y libera asientos (T-16, RF-12)',
  })
  @ApiOkResponse({ description: 'Número de reservas expiradas' })
  @ApiForbiddenResponse({ description: 'Se requiere rol de administrador' })
  async expirar(
    @Req() peticion: ContextoRequest,
  ): Promise<{ expiradas: number }> {
    const expiradas = await this.expirarReservas.ejecutar(
      contextoDe(peticion).companyId,
    );
    return { expiradas };
  }

  @Post('validar-qr')
  @Roles('conductor', 'administrador', 'superadministrador')
  @ApiOperation({
    summary: 'Valida el código QR de un boleto por el conductor (T-20, RF-16)',
  })
  @ApiOkResponse({ type: BoletoResponseDto })
  @ApiBadRequestResponse({
    description: 'Código QR inválido o boleto no emitido',
  })
  @ApiConflictResponse({ description: 'El boleto ya fue usado' })
  @ApiNotFoundResponse({ description: 'Boleto no encontrado' })
  @ApiForbiddenResponse({
    description: 'Se requiere rol de conductor o administrador',
  })
  async validarQR(
    @Body() datos: ValidarQRDto,
    @Req() peticion: ContextoRequest,
  ): Promise<BoletoResponseDto> {
    try {
      const boleto = await this.validarQrCaso.ejecutar(
        {
          codigoQR: datos.codigoQR,
          conductorId: datos.conductorId,
          viajeId: datos.viajeId,
        },
        contextoDe(peticion),
      );
      return aRespuesta(boleto);
    } catch (error) {
      return traducirError(error);
    }
  }
}
