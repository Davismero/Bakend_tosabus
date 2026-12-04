import bcrypt from 'bcrypt';
import { PasswordHasher } from '../application/password-hasher';

/** Coste del hash. 10 es el equilibrio demo (T-41 ajustará datos de ejemplo). */
const COSTE_HASH = 10;

/**
 * Adaptador de salida del puerto PasswordHasher. bcrypt se usa aquí, nunca en
 * el dominio. Las credenciales en texto plano no se registran en logs.
 */
export class BcryptHasher implements PasswordHasher {
  async hash(contrasenaPlana: string): Promise<string> {
    return bcrypt.hash(contrasenaPlana, COSTE_HASH);
  }

  async comparar(contrasenaPlana: string, hash: string): Promise<boolean> {
    return bcrypt.compare(contrasenaPlana, hash);
  }
}
