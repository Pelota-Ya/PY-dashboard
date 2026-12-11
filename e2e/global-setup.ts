import { execSync } from 'node:child_process';
import { resolve } from 'node:path';
import { API_DIR } from '../playwright.config';
import { STATE_FILE } from './support';

/** Recrea "Club E2E" en la base de la API (local o de CI) y deja las credenciales en e2e/.state.json. */
export default function globalSetup() {
  execSync(`npm run -s seed:e2e -- "${STATE_FILE}"`, {
    cwd: resolve(API_DIR),
    stdio: 'inherit',
    env: { ...process.env, E2E_ALLOW_RESET: '1' }, // el seed borra y recrea el club: solo cuando lo pide la prueba
  });
}
