#!/usr/bin/env node
// Hook PostToolUse: formatea con Prettier el archivo que Claude acaba de editar.
// Busca el package.json más cercano que tenga prettier instalado. Si no hay, no hace nada.
// Nunca falla (exit 0) para no cortar el trabajo de Claude.
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

let input = '';
process.stdin.on('data', (c) => (input += c));
process.stdin.on('end', () => {
  try {
    const data = JSON.parse(input || '{}');
    const file = data.tool_input && (data.tool_input.file_path || data.tool_input.path);
    if (!file || !/\.(ts|tsx|js|jsx|mjs|cjs|json|css|scss|md|html)$/i.test(file)) return;
    if (/node_modules|[\\/]dist[\\/]|[\\/]\.next[\\/]/.test(file)) return;

    let dir = path.dirname(path.resolve(file));
    while (true) {
      const bin = path.join(dir, 'node_modules', '.bin', process.platform === 'win32' ? 'prettier.cmd' : 'prettier');
      if (fs.existsSync(bin)) {
        spawnSync(bin, ['--write', '--log-level', 'silent', file], { cwd: dir, shell: process.platform === 'win32', timeout: 20000 });
        return;
      }
      const parent = path.dirname(dir);
      if (parent === dir) return;
      dir = parent;
    }
  } catch {
    /* nunca bloquear */
  }
});
