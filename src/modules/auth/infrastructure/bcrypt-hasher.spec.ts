import { BcryptHasher } from './bcrypt-hasher';

describe('BcryptHasher (RF-01)', () => {
  const hasher = new BcryptHasher();

  it('genera un hash bcrypt que no es texto plano', async () => {
    const contrasena = 'contraseña-segura';
    const hash = await hasher.hash(contrasena);

    expect(hash).not.toBe(contrasena);
    expect(hash).toMatch(/^\$2[aby]\$\d{2}\$/);
    expect(hash).not.toContain(contrasena);
  });

  it('compara correctamente la contraseña correcta y rechaza otra', async () => {
    const hash = await hasher.hash('contraseña-segura');

    expect(await hasher.comparar('contraseña-segura', hash)).toBe(true);
    expect(await hasher.comparar('contraseña-incorrecta', hash)).toBe(false);
  });

  it('dos hashes de la misma contraseña son distintos (salt aleatorio)', async () => {
    const primero = await hasher.hash('contraseña-segura');
    const segundo = await hasher.hash('contraseña-segura');

    expect(primero).not.toBe(segundo);
    expect(await hasher.comparar('contraseña-segura', segundo)).toBe(true);
  });
});
