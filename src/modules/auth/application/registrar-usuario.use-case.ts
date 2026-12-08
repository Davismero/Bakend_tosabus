import { ContextoSeguridad } from '../../companies/application/contexto-seguridad';
import {
  ErrorDominioUsuario,
  Usuario,
  esCorreoValido,
  validarLongitudContrasena,
} from '../domain/usuario.entity';
import { UserRepository } from '../domain/user.repository';
import { CorreoYaRegistrado } from './errores-aplicacion';
import { PasswordHasher } from './password-hasher';

/**
 * Registro de usuarios (T-04, RF-01).
 * El companyId y el rol vienen SIEMPRE del contexto de seguridad calculado en
 * el servidor; nunca del DTO ni de parámetros del cliente (RF-40).
 * T-05 reutilizará el hash y el repositorio para emitir el JWT de sesión.
 */
export class RegistrarUsuario {
  constructor(
    private readonly repositorio: UserRepository,
    private readonly hasher: PasswordHasher,
    private readonly generadorId: () => string = () => crypto.randomUUID(),
  ) {}

  async ejecutar(datos: {
    correo: string;
    contrasena: string;
    contexto: ContextoSeguridad;
  }): Promise<Usuario> {
    const correo = datos.correo.trim().toLowerCase();

    // Validación temprana de dominio, antes de hashear o consultar la BD.
    if (!esCorreoValido(correo)) {
      throw new ErrorDominioUsuario('El correo electrónico no es válido');
    }
    validarLongitudContrasena(datos.contrasena);

    if (await this.repositorio.existeCorreo(correo, datos.contexto.companyId)) {
      throw new CorreoYaRegistrado(correo);
    }

    const hashContrasena = await this.hasher.hash(datos.contrasena);
    const usuario = Usuario.crear({
      id: this.generadorId(),
      correo,
      hashContrasena,
      companyId: datos.contexto.companyId,
      rol: datos.contexto.rol,
    });

    try {
      return await this.repositorio.guardar(usuario);
    } catch (error) {
      // La restricción única de la BD es la última línea de defensa ante
      // dos peticiones concurrentes con el mismo correo (RF-01).
      if (this.esConflictoDeCorreo(error)) {
        throw new CorreoYaRegistrado(correo);
      }
      throw error;
    }
  }

  private esConflictoDeCorreo(error: unknown): boolean {
    return (
      error instanceof Error && error.message.toLowerCase().includes('correo')
    );
  }

  async restablecerContrasenaPorAdmin(
    usuarioId: string,
    nuevaContrasena: string,
    companyId: string,
  ): Promise<void> {
    validarLongitudContrasena(nuevaContrasena);
    const usuario = await this.repositorio.buscarPorId(usuarioId, companyId);
    if (!usuario) {
      throw new ErrorDominioUsuario('No se encontró la cuenta del conductor');
    }
    const nuevoHash = await this.hasher.hash(nuevaContrasena);
    usuario.cambiarHashContrasena(nuevoHash);
    await this.repositorio.actualizar(usuario);
  }
}
