import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  NotFoundException,
  Param,
  Patch,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { Request } from 'express';
import { Roles, RolesGuard } from '../../../auth/adapters/in/roles.guard';
import { JwtAuthGuard } from '../../../auth/adapters/in/jwt-auth.guard';
import { ContextoSeguridad } from '../../../companies/application/contexto-seguridad';
import { CrearRuta } from '../../application/crear-ruta.use-case';
import { DesactivarRuta } from '../../application/desactivar-ruta.use-case';
import { EditarRuta } from '../../application/editar-ruta.use-case';
import {
  ParadaNoEncontrada,
  RutaNoEncontrada,
} from '../../application/errores-aplicacion';
import { GestionarParadas } from '../../application/gestionar-paradas.use-case';
import { ListarRutasActivas } from '../../application/listar-rutas-activas.use-case';
import { ObtenerRuta } from '../../application/obtener-ruta.use-case';
import { ErrorDominioRuta } from '../../domain/errores-dominio';
import { Parada } from '../../domain/parada.entity';
import { Ruta } from '../../domain/ruta.entity';
import {
  CrearRutaDto,
  DatosParadaDto,
  EditarRutaDto,
  ParadaResponseDto,
  ReordenarParadasDto,
  RutaResponseDto,
} from './dto';

type ContextoRequest = Request & { contexto?: ContextoSeguridad };

function contextoDe(peticion: ContextoRequest): ContextoSeguridad {
  if (!peticion.contexto) {
    throw new BadRequestException('No se pudo identificar al solicitante');
  }
  return peticion.contexto;
}

function aRespuestaParada(parada: Parada): ParadaResponseDto {
  return {
    id: parada.id,
    nombre: parada.nombreParada,
    direccion: parada.direccionParada,
    latitud: parada.posicion.latitud,
    longitud: parada.posicion.longitud,
    orden: parada.ordenParada,
  };
}

function aRespuesta(ruta: Ruta): RutaResponseDto {
  return {
    id: ruta.id,
    nombre: ruta.nombreRuta,
    origen: ruta.origenRuta,
    destino: ruta.destinoRuta,
    activa: ruta.estaActiva,
    paradas: ruta.paradasOrdenadas.map(aRespuestaParada),
  };
}

function traducirError(error: unknown): never {
  if (error instanceof RutaNoEncontrada || error instanceof ParadaNoEncontrada) {
    throw new NotFoundException(error.message);
  }
  if (error instanceof ErrorDominioRuta) {
    throw new BadRequestException(error.message);
  }
  throw error;
}

/**
 * Adaptadores de entrada REST del módulo routes (T-06, RF-05 y RF-08).
 * Pasajero consulta; administrador y superadministrador gestionan.
 * El companyId se toma siempre del JWT del servidor (RF-40).
 */
@ApiTags('routes')
@Controller('routes')
@UseGuards(JwtAuthGuard, RolesGuard)
export class RoutesController {
  constructor(
    private readonly listar: ListarRutasActivas,
    private readonly obtener: ObtenerRuta,
    private readonly crear: CrearRuta,
    private readonly editar: EditarRuta,
    private readonly desactivarCaso: DesactivarRuta,
    private readonly paradas: GestionarParadas,
  ) {}

  @Get()
  @ApiOperation({
    summary: 'Lista las rutas activas con origen, destino y paradas ordenadas (RF-05)',
  })
  @ApiOkResponse({ type: [RutaResponseDto] })
  @ApiUnauthorizedResponse({ description: 'Token ausente o inválido' })
  async listarRutas(@Req() peticion: ContextoRequest): Promise<RutaResponseDto[]> {
    try {
      const rutas = await this.listar.ejecutar(contextoDe(peticion));
      return rutas.map(aRespuesta);
    } catch (error) {
      return traducirError(error);
    }
  }

  @Get(':id')
  @ApiOperation({ summary: 'Consulta una ruta con sus paradas ordenadas (RF-05)' })
  @ApiOkResponse({ type: RutaResponseDto })
  @ApiNotFoundResponse({ description: 'Ruta no encontrada' })
  async obtenerRuta(
    @Param('id') id: string,
    @Req() peticion: ContextoRequest,
  ): Promise<RutaResponseDto> {
    try {
      return aRespuesta(await this.obtener.ejecutar(id, contextoDe(peticion)));
    } catch (error) {
      return traducirError(error);
    }
  }

  @Post()
  @Roles('administrador', 'superadministrador')
  @ApiOperation({ summary: 'Da de alta una ruta (RF-08)' })
  @ApiCreatedResponse({ type: RutaResponseDto })
  @ApiForbiddenResponse({ description: 'Se requiere rol de administrador' })
  async crearRuta(
    @Body() datos: CrearRutaDto,
    @Req() peticion: ContextoRequest,
  ): Promise<RutaResponseDto> {
    try {
      const ruta = await this.crear.ejecutar(datos, contextoDe(peticion));
      return aRespuesta(ruta);
    } catch (error) {
      return traducirError(error);
    }
  }

  @Patch(':id')
  @Roles('administrador', 'superadministrador')
  @ApiOperation({ summary: 'Edita nombre, origen y destino de una ruta (RF-08)' })
  @ApiOkResponse({ type: RutaResponseDto })
  @ApiNotFoundResponse({ description: 'Ruta no encontrada' })
  @ApiForbiddenResponse({ description: 'Se requiere rol de administrador' })
  async editarRuta(
    @Param('id') id: string,
    @Body() datos: EditarRutaDto,
    @Req() peticion: ContextoRequest,
  ): Promise<RutaResponseDto> {
    try {
      return aRespuesta(
        await this.editar.ejecutar(id, datos, contextoDe(peticion)),
      );
    } catch (error) {
      return traducirError(error);
    }
  }

  @Patch(':id/desactivar')
  @Roles('administrador', 'superadministrador')
  @ApiOperation({ summary: 'Desactiva una ruta; deja de listarse (RF-08)' })
  @ApiOkResponse({ type: RutaResponseDto })
  @ApiNotFoundResponse({ description: 'Ruta no encontrada' })
  async desactivarRuta(
    @Param('id') id: string,
    @Req() peticion: ContextoRequest,
  ): Promise<RutaResponseDto> {
    try {
      return aRespuesta(
        await this.desactivarCaso.ejecutar(id, contextoDe(peticion)),
      );
    } catch (error) {
      return traducirError(error);
    }
  }

  @Patch(':id/paradas/reordenar')
  @Roles('administrador', 'superadministrador')
  @ApiOperation({ summary: 'Reordena todas las paradas de una ruta (RF-08)' })
  @ApiOkResponse({ type: RutaResponseDto })
  @ApiBadRequestResponse({ description: 'Ids repetidos, foráneos o incompletos' })
  async reordenarParadas(
    @Param('id') id: string,
    @Body() datos: ReordenarParadasDto,
    @Req() peticion: ContextoRequest,
  ): Promise<RutaResponseDto> {
    try {
      await this.paradas.reordenar(id, datos.idsEnOrden, contextoDe(peticion));
      return aRespuesta(await this.obtener.ejecutar(id, contextoDe(peticion)));
    } catch (error) {
      return traducirError(error);
    }
  }

  @Post(':id/paradas')
  @Roles('administrador', 'superadministrador')
  @ApiOperation({ summary: 'Da de alta una parada al final de la ruta (RF-08)' })
  @ApiCreatedResponse({ type: ParadaResponseDto })
  @ApiNotFoundResponse({ description: 'Ruta no encontrada' })
  async anadirParada(
    @Param('id') id: string,
    @Body() datos: DatosParadaDto,
    @Req() peticion: ContextoRequest,
  ): Promise<ParadaResponseDto> {
    try {
      return aRespuestaParada(
        await this.paradas.anadir(id, datos, contextoDe(peticion)),
      );
    } catch (error) {
      return traducirError(error);
    }
  }

  @Patch(':id/paradas/:paradaId')
  @Roles('administrador', 'superadministrador')
  @ApiOperation({ summary: 'Edita una parada de la ruta (RF-08)' })
  @ApiOkResponse({ type: ParadaResponseDto })
  @ApiNotFoundResponse({ description: 'Ruta o parada no encontrada' })
  async editarParada(
    @Param('id') id: string,
    @Param('paradaId') paradaId: string,
    @Body() datos: DatosParadaDto,
    @Req() peticion: ContextoRequest,
  ): Promise<ParadaResponseDto> {
    try {
      return aRespuestaParada(
        await this.paradas.editar(id, paradaId, datos, contextoDe(peticion)),
      );
    } catch (error) {
      return traducirError(error);
    }
  }

  @Delete(':id/paradas/:paradaId')
  @Roles('administrador', 'superadministrador')
  @ApiOperation({ summary: 'Elimina una parada y compacta los órdenes (RF-08)' })
  @ApiOkResponse({ description: 'Parada eliminada' })
  @ApiNotFoundResponse({ description: 'Ruta o parada no encontrada' })
  async eliminarParada(
    @Param('id') id: string,
    @Param('paradaId') paradaId: string,
    @Req() peticion: ContextoRequest,
  ): Promise<{ eliminada: boolean }> {
    try {
      await this.paradas.eliminar(id, paradaId, contextoDe(peticion));
      return { eliminada: true };
    } catch (error) {
      return traducirError(error);
    }
  }
}
