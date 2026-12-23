// Genera el hash de la contraseña del admin de comercios.
// pnpm --filter @ritorna/api clave-admin   y escribí la contraseña (no se muestra ni se guarda).
// El resultado va en el secreto ADMIN_CLAVE_HASH (GitHub, o .dev.vars entre comillas simples). No lo subas al repo.
import { createInterface } from 'node:readline';
import { hashContrasena } from '../src/seguridad/contrasena.ts';

const rl = createInterface({ input: process.stdin, output: process.stdout, terminal: true });
// Oculta lo que se escribe.
(rl as unknown as { _writeToOutput: (s: string) => void })._writeToOutput = (s: string) => {
  if (s.includes('Contraseña')) process.stdout.write(s);
};
const contrasena = await new Promise<string>((r) => rl.question('Contraseña del admin (mínimo 12 caracteres): ', r));
rl.close();
process.stdout.write('\n');
if (contrasena.length < 12) {
  console.error('Muy corta: usá al menos 12 caracteres.');
  process.exit(1);
}
console.log(`ADMIN_CLAVE_HASH=${await hashContrasena(contrasena)}`);
