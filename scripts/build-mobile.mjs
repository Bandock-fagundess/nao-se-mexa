// v1.3: build do jogo para o app Android (Capacitor) → mobile/www
// Igual ao build do itch.io: caminhos relativos e VITE_STANDALONE=1 (solo e multiplayer usam o servidor online).
// Servidor: VITE_SERVER_URL (padrão: o mesmo do site, client/src/serverUrl.js).
import { execFileSync } from 'node:child_process';
import { rmSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(ROOT, 'mobile', 'www');
rmSync(OUT, { recursive: true, force: true });
execFileSync(process.execPath, [join(ROOT, 'scripts/gen-manifest.mjs')], { stdio: 'inherit', cwd: ROOT });
execFileSync(process.execPath, [join(ROOT, 'node_modules/vite/bin/vite.js'), 'build', '--base', './', '--outDir', OUT, '--emptyOutDir'], { stdio: 'inherit', cwd: ROOT, env: { ...process.env, VITE_STANDALONE: '1', VITE_NATIVE: '1' } });
if (!existsSync(join(OUT, 'index.html'))) throw new Error('index.html não gerado');
// o app não usa service worker nem a página de laboratório
for (const f of ['sw.js', 'lab.html']) rmSync(join(OUT, f), { force: true });
console.log('[android] web pronta em', OUT, '· servidor:', process.env.VITE_SERVER_URL || '(padrão de client/src/serverUrl.js)');
