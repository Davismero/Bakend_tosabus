/**
 * Puerto de salida para el hash de contraseñas. La aplicación no importa
 * bcrypt: el adaptador concreto se inyecta desde infraestructura (T-04).
 */
export interface PasswordHasher {
  hash(contrasenaPlana: string): Promise<string>;
  comparar(contrasenaPlana: string, hash: string): Promise<boolean>;
}
