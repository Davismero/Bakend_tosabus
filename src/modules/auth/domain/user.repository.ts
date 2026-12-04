import { Usuario } from './usuario.entity';

/**
 * Puerto de salida del repositorio de usuarios (arquitectura hexagonal).
 * La implementación PostgreSQL filtra siempre por compañía (RF-40).
 * El dominio no conoce NestJS, `pg` ni ningún SDK externo.
 */
export interface UserRepository {
  guardar(usuario: Usuario): Promise<Usuario>;
  buscarPorCorreo(correo: string, companyId: string): Promise<Usuario | null>;
  existeCorreo(correo: string, companyId: string): Promise<boolean>;
}
