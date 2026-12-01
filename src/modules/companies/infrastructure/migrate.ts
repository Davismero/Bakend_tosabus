import { migrar, urlPorDefecto } from '../../../config/migrate';

/** Punto de entrada legado de T-03; hoy aplica 001 a 004 (T-06, RF-05/RF-08). */
void migrar(urlPorDefecto()).catch((error: unknown) => {
  const mensaje = error instanceof Error ? error.message : String(error);
  process.stderr.write(`Error al aplicar las migraciones: ${mensaje}\n`);
  process.exitCode = 1;
});
