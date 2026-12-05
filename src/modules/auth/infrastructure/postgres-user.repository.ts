import { DatabasePort } from '../../companies/infrastructure/database';
import { Usuario } from '../domain/usuario.entity';
import { UserRepository } from '../domain/user.repository';

interface FilaUsuario {
  id: string;
  correo: string;
  hash_contraseña: string;
  company_id: string;
  rol: Usuario['rol'];
  nombre: string | null;
  telefono: string | null;
  activo: boolean;
  creado_en: Date;
}

/**
 * Adaptador de salida PostgreSQL del repositorio de usuarios (RF-01).
 * Reutiliza el DatabasePort de T-03, que fija el contexto de compañía del JWT
 * con SET LOCAL. Todas las consultas llevan además el filtro company_id (RF-40)
 * y usan parámetros, nunca concatenación de texto.
 */
export class PostgresUserRepository implements UserRepository {
  constructor(
    private readonly baseDeDatos: DatabasePort,
    private readonly companyId: string,
  ) {}

  async guardar(usuario: Usuario): Promise<Usuario> {
    const filas = await this.baseDeDatos.conContexto<FilaUsuario>(
      this.companyId,
      `INSERT INTO usuarios
         (id, correo, hash_contraseña, company_id, rol, nombre, telefono, activo)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       RETURNING id, correo, hash_contraseña, company_id, rol, nombre, telefono, activo, creado_en`,
      [
        usuario.id,
        usuario.correo,
        usuario.hashContrasena,
        usuario.companyId,
        usuario.rol,
        usuario.nombreUsuario ?? null,
        usuario.telefonoUsuario ?? null,
        usuario.estaActivo,
      ],
    );
    return aDominio(filas[0]);
  }

  async buscarPorId(id: string, companyId: string): Promise<Usuario | null> {
    const filas = await this.baseDeDatos.conContexto<FilaUsuario>(
      this.companyId,
      `SELECT id, correo, hash_contraseña, company_id, rol, nombre, telefono, activo, creado_en
         FROM usuarios
        WHERE company_id = $1 AND id = $2`,
      [companyId, id],
    );
    return filas.length > 0 ? aDominio(filas[0]) : null;
  }

  async buscarPorCorreo(
    correo: string,
    companyId: string,
  ): Promise<Usuario | null> {
    const filas = await this.baseDeDatos.conContexto<FilaUsuario>(
      this.companyId,
      `SELECT id, correo, hash_contraseña, company_id, rol, nombre, telefono, activo, creado_en
         FROM usuarios
        WHERE company_id = $1 AND lower(correo) = lower($2)`,
      [companyId, correo.trim()],
    );
    return filas.length > 0 ? aDominio(filas[0]) : null;
  }

  async existeCorreo(correo: string, companyId: string): Promise<boolean> {
    const filas = await this.baseDeDatos.conContexto<{ existe: boolean }>(
      this.companyId,
      `SELECT EXISTS (
         SELECT 1 FROM usuarios
          WHERE company_id = $1 AND lower(correo) = lower($2)
       ) AS existe`,
      [companyId, correo.trim()],
    );
    return filas[0]?.existe === true;
  }

  async actualizar(usuario: Usuario): Promise<Usuario | null> {
    const filas = await this.baseDeDatos.conContexto<FilaUsuario>(
      this.companyId,
      `UPDATE usuarios
          SET hash_contraseña = $3,
              nombre = $4,
              telefono = $5
        WHERE company_id = $1 AND id = $2
        RETURNING id, correo, hash_contraseña, company_id, rol, nombre, telefono, activo, creado_en`,
      [
        usuario.companyId,
        usuario.id,
        usuario.hashContrasena,
        usuario.nombreUsuario ?? null,
        usuario.telefonoUsuario ?? null,
      ],
    );
    return filas.length > 0 ? aDominio(filas[0]) : null;
  }
}

function aDominio(fila: FilaUsuario): Usuario {
  return Usuario.restaurar({
    id: fila.id,
    correo: fila.correo,
    hashContrasena: fila.hash_contraseña,
    companyId: fila.company_id,
    rol: fila.rol,
    nombre: fila.nombre ?? undefined,
    telefono: fila.telefono ?? undefined,
    activo: fila.activo,
    creadoEn: fila.creado_en,
  });
}
