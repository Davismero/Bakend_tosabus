import { migrar, urlPorDefecto } from '../../../config/migrate';

/** Punto de entrada legado de T-03; hoy aplica 001 y 002 (T-04, RF-01). */
void migrar(urlPorDefecto()).catch((error: unknown) => {
  const mensaje = error instanceof Error ? error.message : String(error);
  process.stderr.write(`Error al aplicar las migraciones: ${mensaje}\n`);
  process.exitCode = 1;
});
