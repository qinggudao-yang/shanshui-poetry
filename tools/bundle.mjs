import { columns } from './columns.mjs';
import { build } from 'esbuild';
import { readFileSync } from 'node:fs';
const config = JSON.parse(readFileSync(0, 'utf8'));
config.edition.vertical = config.edition.layout.map((view, i) => columns(config.edition.books, view, i));
const base = {
  bundle: true,
  loader: { '.frag': 'text', '.vert': 'text' },
  write: false,
  platform: 'browser',
  format: 'iife',
  target: 'es2022',
  charset: 'utf8',
  legalComments: 'none',
  // Inline JS type assertions otherwise survive in the output, including worker strings.
  minifyWhitespace: true,
  logLevel: 'silent',
  treeShaking: true,
};
const plate = 'src/art/plate-worker.js';
const font = 'src/press/font-worker.js';
const entry = config.test ? 'tests/expose.js' : 'src/app/main.js';
const define = { PREPRESS: String(config.press) };
const copyFile =
  config.copy === 'keywords'
    ? 'src/edition/keywords.js'
    : config.copy === 'wenlun'
      ? 'src/edition/wenlun.js'
      : 'src/edition/copy.js';
function editionSource(plateCode, fontCode) {
  return [
    'export const FONT_WORKER=' + JSON.stringify(fontCode) + ';',
    'export const PLATE_SOURCE=' + JSON.stringify(plateCode) + ';',
    'export const EDITION = JSON.parse(document.getElementById("edition-data").content.textContent);',
    'EDITION.alpha = document.getElementById("atlas-data").content.textContent;',
  ].join('\n');
}
async function bundle() {
  const compile = async (path, extra) =>
    (await build({ ...base, entryPoints: [path], ...extra })).outputFiles[0].text;
  let plateCode;
  try {
    plateCode = await compile(plate);
  } catch (error) {
    // On Windows, a restricted process can lack permission to create the
    // named pipes used by the esbuild service. The CLI needs only file I/O.
    if (process.platform !== 'win32' || error.code !== 'EPERM' || error.syscall !== 'spawn') throw error;
    return bundleWithFiles();
  }
  const contents = editionSource(plateCode, await compile(font));
  const edition = {
    name: 'edition',
    setup(b) {
      b.onResolve({ filter: /^edition$/ }, () => ({ path: 'edition', namespace: 'inline' }));
      b.onLoad({ filter: /.*/, namespace: 'inline' }, () => ({ contents }));
      b.onResolve({ filter: /(?:^|\/)edition\/copy\.js$/ }, () => ({
        path: copyFile,
        namespace: 'edition-copy',
      }));
      b.onLoad({ filter: /.*/, namespace: 'edition-copy' }, () => ({
        contents: readFileSync(copyFile, 'utf8'),
        loader: 'js',
      }));
    },
  };
  return compile(entry, { plugins: [edition], define });
}
async function bundleWithFiles() {
  const { execFileSync } = await import('node:child_process');
  const { mkdtempSync, writeFileSync, rmSync } = await import('node:fs');
  const { resolve, join } = await import('node:path');
  const { createRequire } = await import('node:module');
  const binary = createRequire(import.meta.url).resolve('@esbuild/win32-' + process.arch + '/esbuild.exe');
  // All source paths are relative to the same depth for reproducible output.
  const cwd = mkdtempSync(resolve('.bundle-'));
  function compile(path, ...extra) {
    execFileSync(binary, [
      resolve(path), '--bundle', '--platform=' + base.platform, '--format=' + base.format,
      '--target=' + base.target, '--charset=' + base.charset, '--legal-comments=' + base.legalComments,
      ...Object.entries(base.loader).map(([ext, type]) => '--loader:' + ext + '=' + type),
      ...base.minifyWhitespace ? ['--minify-whitespace'] : [],
      '--outfile=output.js', '--log-level=warning', ...extra,
    ], { cwd, windowsHide: true, stdio: ['ignore', 'inherit', 'inherit'] });
    return readFileSync(join(cwd, 'output.js'), 'utf8');
  }
  try {
    writeFileSync(join(cwd, 'edition.js'), editionSource(compile(plate), compile(font)));
    return compile(
      entry,
      '--alias:edition=./edition.js',
      '--alias:../edition/copy.js=' + resolve(copyFile),
      '--define:PREPRESS=' + define.PREPRESS,
    );
  } finally {
    rmSync(cwd, { recursive: true, force: true });
  }
}
const code = await bundle();
// Keep the book and mask out of the JS compiler's input. Only the small
// bootstrap above needs to run before the rest of the modules can use them.
process.stdout.write(JSON.stringify({
  edition: JSON.stringify(config.edition),
  code: code.replace(/<\/script/gi, '<\\/script'),
}));
