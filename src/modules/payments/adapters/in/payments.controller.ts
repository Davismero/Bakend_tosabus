import {
  BadRequestException,
  Body,
  ConflictException,
  Controller,
  ForbiddenException,
  Get,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  Post,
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
} from '@nestjs/swagger';
import { Request } from 'express';
import { JwtAuthGuard } from '../../../auth/adapters/in/jwt-auth.guard';
import { Roles, RolesGuard } from '../../../auth/adapters/in/roles.guard';
import { ContextoSeguridad } from '../../../companies/application/contexto-seguridad';
import { AnularOReembolsarPago } from '../../application/anular-reembolsar-pago.use-case';
import { ConfirmarPago } from '../../application/confirmar-pago.use-case';
import {
  AccesoPagoDenegado,
  BoletoNoPagable,
  BoletoPagoNoEncontrado,
  ComprobanteNoDisponible,
  ConfirmacionPasarelaInvalida,
  PagoNoEncontrado,
  ReembolsoNoPermitido,
} from '../../application/errores-aplicacion';
import { IniciarPago } from '../../application/iniciar-pago.use-case';
import { ObtenerComprobantePago } from '../../application/obtener-comprobante-pago.use-case';
import { RegistrarFalloPago } from '../../application/registrar-fallo-pago.use-case';
import { ErrorDominioPago } from '../../domain/errores-dominio';
import {
  ComprobantePagoResponseDto,
  ConfirmarPagoDto,
  IniciarPagoDto,
  PagoConfirmadoResponseDto,
  PagoIniciadoResponseDto,
  PagoRechazadoResponseDto,
  PagoReembolsadoResponseDto,
  ReembolsarPagoDto,
  RegistrarFalloPagoDto,
} from './payments.dto';

type ContextoRequest = Request & { contexto?: ContextoSeguridad };

function contextoDe(peticion: ContextoRequest): ContextoSeguridad {
  if (!peticion.contexto) {
    throw new BadRequestException('No se pudo identificar al solicitante');
  }
  return peticion.contexto;
}

function traducirError(error: unknown): never {
  if (error instanceof AccesoPagoDenegado) {
    throw new ForbiddenException(error.message);
  }
  if (
    error instanceof BoletoPagoNoEncontrado ||
    error instanceof PagoNoEncontrado
  ) {
    throw new NotFoundException(error.message);
  }
  if (
    error instanceof BoletoNoPagable ||
    error instanceof ComprobanteNoDisponible ||
    error instanceof ReembolsoNoPermitido
  ) {
    throw new ConflictException(error.message);
  }
  if (
    error instanceof ErrorDominioPago ||
    error instanceof ConfirmacionPasarelaInvalida
  ) {
    throw new BadRequestException(error.message);
  }
  throw error;
}

/**
 * Adaptador REST para pagos detrás de puerto de pasarela en modo de pruebas (T-28, RF-17, RF-22, RF-40).
 */
@ApiTags('payments')
@ApiBearerAuth()
@Controller('payments')
@UseGuards(JwtAuthGuard, RolesGuard)
export class PaymentsController {
  constructor(
    private readonly iniciarPago: IniciarPago,
    private readonly confirmarPago: ConfirmarPago,
    private readonly registrarFalloPago: RegistrarFalloPago,
    private readonly obtenerComprobantePago: ObtenerComprobantePago,
    private readonly anularOReembolsarPago: AnularOReembolsarPago,
  ) {}

  @Post('iniciar')
  @Roles('pasajero', 'administrador', 'superadministrador')
  @ApiOperation({
    summary:
      'Inicia un intento de pago en modo de pruebas sin almacenar datos de tarjeta (T-28, RF-17, RF-22)',
  })
  @ApiCreatedResponse({ type: PagoIniciadoResponseDto })
  @ApiBadRequestResponse({ description: 'Datos inválidos o monto no válido' })
  @ApiForbiddenResponse({ description: 'No tienes permiso para pagar este boleto' })
  @ApiNotFoundResponse({ description: 'Boleto no encontrado' })
  @ApiConflictResponse({ description: 'La reserva no está vigente o ya fue pagada' })
  async iniciar(
    @Body() datos: IniciarPagoDto,
    @Req() peticion: ContextoRequest,
  ): Promise<PagoIniciadoResponseDto> {
    try {
      const resultado = await this.iniciarPago.ejecutar(
        datos,
        contextoDe(peticion),
      );
      return {
        id: resultado.pago.id,
        boletoId: resultado.pago.boletoId,
        pasajeroId: resultado.pago.pasajeroId,
        monto: resultado.pago.monto,
        moneda: resultado.pago.moneda,
        estado: resultado.pago.estadoActual,
        proveedor: resultado.pago.proveedor,
        referenciaExterna: resultado.pago.referenciaPasarela,
        claveIdempotencia: resultado.pago.claveIdempotencia,
        urlCheckout: resultado.urlCheckout,
        modoPruebas: resultado.modoPruebas,
        idempotente: resultado.idempotente,
        creadoEn: resultado.pago.creadoEn,
      };
    } catch (error) {
      return traducirError(error);
    }
  }

  @Post('confirmar')
  @Roles('pasajero', 'administrador', 'superadministrador')
  @ApiOperation({
    summary:
      'Confirma automáticamente un pago aprobado por la pasarela y emite el boleto con QR de forma idempotente (T-29, RF-18)',
  })
  @ApiCreatedResponse({ type: PagoConfirmadoResponseDto })
  @ApiBadRequestResponse({
    description: 'Faltan identificadores o confirmación de pasarela inválida',
  })
  @ApiNotFoundResponse({ description: 'Pago o boleto no encontrado' })
  @ApiConflictResponse({
    description: 'La reserva expiró o no está en estado pagable',
  })
  async confirmar(
    @Body() datos: ConfirmarPagoDto,
    @Req() peticion: ContextoRequest,
  ): Promise<PagoConfirmadoResponseDto> {
    if (!datos.pagoId && !datos.referenciaExterna) {
      throw new BadRequestException(
        'Debes enviar pagoId o referenciaExterna para confirmar el pago',
      );
    }
    try {
      const resultado = await this.confirmarPago.ejecutar(
        datos,
        contextoDe(peticion),
      );
      return {
        pagoId: resultado.pago.id,
        boletoId: resultado.boleto.id,
        estadoPago: resultado.pago.estadoActual,
        estadoBoleto: resultado.boleto.getEstado,
        codigoQR: resultado.boleto.getCodigoQR,
        referenciaExterna: resultado.pago.referenciaPasarela,
        idempotente: resultado.idempotente,
      };
    } catch (error) {
      return traducirError(error);
    }
  }

  @Post('rechazar')
  @Roles('pasajero', 'administrador', 'superadministrador')
  @ApiOperation({
    summary:
      'Registra un pago rechazado o fallido sin emitir el boleto e informa si se puede reintentar (T-30, RF-19)',
  })
  @ApiCreatedResponse({ type: PagoRechazadoResponseDto })
  @ApiBadRequestResponse({
    description: 'Faltan identificadores o el pago ya fue aprobado',
  })
  @ApiNotFoundResponse({ description: 'Pago o boleto no encontrado' })
  async rechazar(
    @Body() datos: RegistrarFalloPagoDto,
    @Req() peticion: ContextoRequest,
  ): Promise<PagoRechazadoResponseDto> {
    if (!datos.pagoId && !datos.referenciaExterna) {
      throw new BadRequestException(
        'Debes enviar pagoId o referenciaExterna para registrar el rechazo',
      );
    }
    try {
      const resultado = await this.registrarFalloPago.ejecutar(
        datos,
        contextoDe(peticion),
      );
      return {
        pagoId: resultado.pago.id,
        boletoId: resultado.boleto.id,
        estadoPago: resultado.pago.estadoActual,
        estadoBoleto: resultado.boleto.getEstado,
        motivo: resultado.motivo,
        puedeReintentar: resultado.puedeReintentar,
      };
    } catch (error) {
      return traducirError(error);
    }
  }

  @Get(':pagoId/comprobante')
  @Roles('pasajero', 'administrador', 'superadministrador')
  @ApiOperation({
    summary:
      'Genera el comprobante de un pago aprobado o reembolsado sin datos de tarjeta (T-31, RF-20, RF-22)',
  })
  @ApiOkResponse({ type: ComprobantePagoResponseDto })
  @ApiNotFoundResponse({ description: 'Pago o boleto no encontrado' })
  @ApiConflictResponse({
    description: 'El pago aún no está aprobado para emitir comprobante',
  })
  async comprobante(
    @Param('pagoId', new ParseUUIDPipe({ version: '4' })) pagoId: string,
    @Req() peticion: ContextoRequest,
  ): Promise<ComprobantePagoResponseDto> {
    try {
      return await this.obtenerComprobantePago.ejecutar(
        pagoId,
        contextoDe(peticion),
      );
    } catch (error) {
      return traducirError(error);
    }
  }

  @Post(':pagoId/reembolsar')
  @Roles('administrador', 'superadministrador')
  @ApiOperation({
    summary:
      'Anula un pago pendiente o reembolsa un pago aprobado liberando el asiento (T-32, RF-21)',
  })
  @ApiCreatedResponse({ type: PagoReembolsadoResponseDto })
  @ApiNotFoundResponse({ description: 'Pago o boleto no encontrado' })
  @ApiConflictResponse({
    description: 'El estado del pago o del boleto no permite reembolso',
  })
  async reembolsar(
    @Param('pagoId', new ParseUUIDPipe({ version: '4' })) pagoId: string,
    @Body() datos: ReembolsarPagoDto,
    @Req() peticion: ContextoRequest,
  ): Promise<PagoReembolsadoResponseDto> {
    try {
      const resultado = await this.anularOReembolsarPago.ejecutar(
        { pagoId, motivo: datos.motivo },
        contextoDe(peticion),
      );
      return {
        pagoId: resultado.pago.id,
        boletoId: resultado.boleto.id,
        estadoPago: resultado.pago.estadoActual,
        estadoBoleto: resultado.boleto.getEstado,
        referenciaExterna: resultado.pago.referenciaPasarela,
        motivo: resultado.pago.motivoRechazo,
        idempotente: resultado.idempotente,
      };
    } catch (error) {
      return traducirError(error);
    }
  }
}
