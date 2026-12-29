import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempDisposableSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, posix } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse } from '@babel/parser';
import babel from '@babel/traverse';

const root = new URL('../src/', import.meta.url);
const files = new Set(readdirSync(root, { recursive: true }).map(p => p.replaceAll('\\', '/')));
const modules = [...files].filter(p => /\.(js|ts)$/.test(p)).sort();

// The inline edition, JSON data and shader text are assets, not JS modules.
function resolve(file, source) {
  if (source === 'edition') return source;
  assert.match(source, /^\.\.?\//, file + ' imports unknown module ' + source);
  const path = posix.join(posix.dirname(file), source);
  if (/\.(json|vert|frag)$/.test(path) && existsSync(new URL(path, root))) return path;
  const target = [path, path + '.ts', path + '.js', path.replace(/\.js$/, '.ts')]
    .find(p => files.has(p) && /\.(js|ts)$/.test(p));
  assert.ok(target, file + ' cannot resolve ' + source);
  return target;
}

// These are the existing edition-to-app edges, by caller. Removing an edge
// is fine. A new caller cannot reuse another module's exception.
const appImports = {
  'types/env.d.ts': ['session', 'depth-state'],
  'types/render.d.ts': ['session'],
  'poetry/currents.js': ['session'],
  'poetry/flow.js': ['depth-state', 'session'],
  'poetry/flow-sky.js': ['session'],
  'poetry/flow-tide.js': ['session'],
  'poetry/folio.js': ['commands', 'depth', 'records', 'session', 'reading'],
  'poetry/folio-chrome.js': ['depth', 'projection', 'hits', 'session'],
  'poetry/folio-proof.js': ['session'],
  'poetry/folio-shelf.js': ['depth', 'records', 'session'],
  'poetry/library.js': ['session', 'projection'],
  'poetry/overview.js': ['session', 'projection'],
  'poetry/page-art.js': ['session'],
  'poetry/ridge.js': ['session'],
  'poetry/scenery.js': ['depth-state', 'session'],
  'poetry/signs.js': ['session'],
  'poetry/strokes.js': ['session'],
  'poetry/typography.js': ['session', 'compositor'],
  'poetry/unfurl.js': ['session'],
  'poetry/wake.js': ['session'],
  'press/atlas.js': ['invalidation', 'session', 'depth-state', 'hover'],
  'press/composition.js': ['session'],
  'press/faces.js': ['invalidation', 'session'],
  'press/motion.js': ['depth-state', 'session'],
  'press/packing.js': ['session'],
  'press/studio.js': ['session', 'depth-state', 'hover'],
  'press/studio-state.js': ['session'],
  'press/studio-view.js': ['session', 'depth-state'],
  'press/unfold.js': ['session'],
  'winter/branches.js': ['session'],
  'winter/inward.js': ['invalidation', 'session', 'depth-state', 'hits', 'hover', 'wayfinding'],
  'winter/journey.js': ['session', 'depth', 'input-state', 'hover', 'wayfinding', 'edge'],
  'winter/letter.js': ['session'],
  'winter/treat.js': ['session', 'depth-state'],
  // Application leaves cannot grow dependencies on the controllers they serve.
  'app/session.js': [],
  'app/depth-state.js': [],
  'app/input-state.js': ['session', 'depth-state'],
  'app/records.js': ['session', 'depth-state', 'feedback', 'invalidation'],
  'app/viewState.js': ['session', 'depth-state', 'trail-state', 'projection', 'invalidation'],
  'app/commands.js': ['session', 'feedback', 'invalidation', 'records'],
};
const layers = {
  shared: [],
  engine: ['engine', 'shared'],
  render: ['render', 'engine', 'shared'],
  theme: ['theme', 'shared'],
  art: ['art', 'theme', 'shared'],
};
function allowed(file, target) {
  const from = file.split('/')[0], to = target.split('/')[0];
  if (layers[from]) return layers[from].includes(to);
  if (file === 'app/trail-state.js') return false;
  if (file === 'app/feedback.js') return target === 'app/session.js';
  if (file === 'app/commands.js' && to !== 'app') return false;
  if (file === 'app/records.js' && to === 'press') return false;
  if (to !== 'app') return true;
  if (target === 'app/main.js') return false;
  if (from === 'app' && !Object.hasOwn(appImports, file)) return true;
  return appImports[file]?.some(name => target === 'app/' + name + '.js') ?? false;
}

const browserHandlers = {
  'app/input-keys.js': ['window.onkeydown', 'window.onkeyup'],
  'art/plate-worker.js': ['self.onmessage'],
  'press/font-worker.js': ['self.onmessage'],
};
const globalObjects = new Set(['window', 'globalThis', 'self', 'global']);
const pureGlobals = new Set(['Object', 'Array', 'Number', 'String', 'Boolean', 'Math', 'JSON',
  'Map', 'Set', 'parseInt', 'parseFloat', 'Infinity', 'NaN', 'undefined', 'arguments']);

// Follow only assignment targets. Keys and default values are reads.
function* writtenMembers(node) {
  if (!node) return;
  switch (node.type) {
    case 'ObjectPattern':
      for (const p of node.properties) yield* writtenMembers(p.type === 'RestElement' ? p.argument : p.value);
      break;
    case 'ArrayPattern':
      for (const element of node.elements) yield* writtenMembers(element);
      break;
    case 'RestElement': yield* writtenMembers(node.argument); break;
    case 'AssignmentPattern': yield* writtenMembers(node.left); break;
    case 'MemberExpression':
    case 'OptionalMemberExpression': yield node; break;
  }
}

function inspect(file, text) {
  const ast = parse(text, {
    sourceFilename: file, sourceType: 'module', createImportExpressions: true,
    plugins: file.endsWith('.ts') ? ['typescript'] : [],
  });
  const imports = new Set(), violations = [];
  for (const comment of ast.comments) {
    if (comment.type !== 'CommentBlock' || !comment.value.startsWith('*')) continue;
    for (const match of comment.value.matchAll(/\bimport\s*\(\s*(['"])([^'"]+)\1\s*\)/g)) imports.add(match[2]);
  }
  const report = (node, rule) => violations.push(file + ':' + node.loc.start.line + ' ' + rule);
  babel.default(ast, {
    'ImportDeclaration|ExportNamedDeclaration|ExportAllDeclaration'({ node }) {
      if (node.source) imports.add(node.source.value);
    },
    TSImportType({ node }) {
      imports.add(node.argument.value);
    },
    'ImportExpression|TSExternalModuleReference'({ node }) {
      report(node, 'use static ES imports');
    },
    ReferencedIdentifier(path) {
      const { node, parent, scope } = path;
      const name = node.name;
      if (scope.getBinding(name)) return;
      if (path.findParent(p => p.isTSType() || p.isTSTypeAliasDeclaration() ||
          p.isTSInterfaceDeclaration() || p.isTSDeclareFunction())) return;
      if (name === 'require') report(node, 'use static ES imports');
      // Constructing a local exception has no ambient reads or writes.
      const localError = file === 'shared/required.js' && name === 'Error' &&
        parent.type === 'NewExpression' && parent.callee === node;
      if (/^(theme|shared)\//.test(file) && !pureGlobals.has(name) && !localError)
        report(node, 'non-pure global ' + name);
      // Passing the global object to Object.assign/defineProperty or aliasing
      // it would bypass a check limited to window.x = value.
      if (globalObjects.has(name) && parent.object !== node)
        report(node, 'global object escapes: ' + name);
    },
    'AssignmentExpression|UpdateExpression|ForXStatement|UnaryExpression'(path) {
      const { node, scope } = path;
      if (path.isUnaryExpression() && node.operator !== 'delete') return;
      for (const name of Object.keys(path.getBindingIdentifiers()))
        if (!scope.getBinding(name)) report(node, 'undeclared write: ' + name);
      for (const target of writtenMembers(node.left ?? node.argument)) {
        let base = target;
        const keys = [];
        while (base.type === 'MemberExpression' || base.type === 'OptionalMemberExpression') {
          keys.unshift(base.computed ? base.property.value ?? '*' : base.property.name);
          base = base.object;
        }
        if (!globalObjects.has(base.name) || scope.getBinding(base.name)) continue;
        const name = [base.name, ...keys].join('.');
        if (node.left === target && node.operator === '=' && browserHandlers[file]?.includes(name) &&
            node.right.type === 'ArrowFunctionExpression') continue;
        report(target, 'global write: ' + name);
      }
    },
  });
  return { imports, violations };
}

// Tarjan's stack contains only vertices whose component is still open.
function cyclicComponents(graph) {
  const index = new Map(), low = new Map(), stack = [], active = new Set(), cycles = [];
  function visit(v) {
    index.set(v, index.size);
    low.set(v, index.get(v));
    stack.push(v);
    active.add(v);
    for (const w of graph.get(v)) {
      if (!index.has(w)) {
        visit(w);
        low.set(v, Math.min(low.get(v), low.get(w)));
      } else if (active.has(w)) low.set(v, Math.min(low.get(v), index.get(w)));
    }
    if (low.get(v) !== index.get(v)) return;
    const component = [];
    let w;
    do {
      w = stack.pop();
      active.delete(w);
      component.push(w);
    } while (w !== v);
    if (component.length > 1 || graph.get(v).has(v)) cycles.push(component.sort());
  }
  for (const file of graph.keys()) if (!index.has(file)) visit(file);
  return cycles;
}

// Only static woodcut geometry and the declarative theme catalogue may exceed the limit.
const dataTables = new Set(['art/architecture.js', 'art/sprig.js', 'theme/registry.js']);
const oversized = [], suppressions = [];
const graph = new Map(), boundaries = [], violations = [];
for (const file of modules) {
  const text = readFileSync(new URL(file, root), 'utf8');
  const lines = text.split(/\r\n?|\n/).length - Number(text.endsWith('\n'));
  if (lines > 480 && !dataTables.has(file)) oversized.push(file + ': ' + lines);
  if (/@ts-(?:nocheck|ignore|expect-error)\b/i.test(text)) suppressions.push(file);
  const result = inspect(file, text);
  violations.push(...result.violations);
  const edges = new Set();
  for (const source of result.imports) {
    const target = resolve(file, source);
    if (!allowed(file, target)) boundaries.push(file + ' -> ' + target);
    if (/\.(js|ts)$/.test(target)) edges.add(target);
  }
  graph.set(file, edges);
}

test('architecture: keep each logic module within 480 physical lines', () => {
  assert.deepEqual(oversized, []);
});

// Have the project compiler resolve inferred JS exports and nested signatures.
// Parse only the public declarations, so a private implementation cast is harmless.
function emitDeclarations(out, args) {
  const tsc = new URL('bin/tsc', import.meta.resolve('typescript/package.json'));
  execFileSync(process.execPath, [fileURLToPath(tsc), ...args, '--noEmit', 'false',
    '--declaration', '--emitDeclarationOnly', '--outDir', out], { stdio: 'inherit' });
}
function exportedAny(file, text) {
  const ast = parse(text, { sourceType: 'module', plugins: [['typescript', { dts: true }]] });
  const found = [];
  babel.default(ast, {
    TSAnyKeyword({ node }) { found.push(file + ':' + node.loc.start.line); },
  });
  return found;
}

test('architecture: every JS and TS source participates in strict checking without suppressions', () => {
  const config = JSON.parse(readFileSync(new URL('../tsconfig.json', root), 'utf8'));
  const options = config.compilerOptions;
  for (const key of ['strict', 'allowJs', 'checkJs', 'noUnusedLocals']) assert.equal(options[key], true, key);
  for (const key of ['noImplicitAny', 'noImplicitThis', 'strictNullChecks', 'strictBindCallApply', 'strictFunctionTypes'])
    assert.notEqual(options[key], false, key);
  assert.notEqual(options.noCheck, true);
  assert.deepEqual(config.include, ['src/**/*.ts', 'src/**/*.js', 'src/**/*.d.ts']);
  assert.deepEqual(config.exclude ?? [], []);
  assert.deepEqual(suppressions, []);
});

test('architecture: public types contain no explicit or inferred any', () => {
  using out = mkdtempDisposableSync(join(tmpdir(), 'm8-types-'));
  emitDeclarations(out.path, ['-p', fileURLToPath(new URL('../tsconfig.json', root)), '--rootDir', fileURLToPath(root)]);
  const violations = modules.flatMap(file => {
    const declaration = file.endsWith('.d.ts') ? new URL(file, root) : join(out.path, file.replace(/\.[jt]s$/, '.d.ts'));
    return exportedAny(file, readFileSync(declaration, 'utf8'));
  });
  assert.deepEqual(violations, []);
});

test('architecture: exported any is caught in TS annotations and inferred JS', () => {
  using dir = mkdtempDisposableSync(join(tmpdir(), 'm8-probe-'));
  const ts = join(dir.path, 'explicit.ts'), js = join(dir.path, 'inferred.js');
  writeFileSync(ts, 'export const x: any = 42');
  writeFileSync(js, 'export const x = /** @type {any} */ (42)');
  emitDeclarations(dir.path, ['--ignoreConfig', '--strict', '--allowJs', '--checkJs', '--rootDir', dir.path, ts, js]);
  for (const name of ['explicit.d.ts', 'inferred.d.ts'])
    assert.equal(exportedAny(name, readFileSync(join(dir.path, name), 'utf8')).length, 1, name);
});

test('architecture: all source modules form a DAG, including workers and type imports', t => {
  assert.ok(graph.has('app/main.js'));
  assert.ok(graph.get('app/wayfinding.js').has('edition/flow.js'));
  const cycles = cyclicComponents(graph);
  const edges = [...graph.values()].reduce((n, deps) => n + deps.size, 0);
  t.diagnostic(graph.size + ' modules, ' + edges + ' edges, ' + cycles.length + ' cyclic SCCs');
  assert.deepEqual(cycles, []);
});
test('architecture: layers and application leaves respect their import boundaries', () => {
  assert.deepEqual(boundaries, []);
});
test('architecture: the shell reaches poetry only through the edition seam', () => {
  const leaks = [];
  for (const [file, deps] of graph) {
    const from = file.split('/')[0];
    if (from !== 'app' && from !== 'press' && from !== 'winter') continue;
    for (const dep of deps) if (dep.startsWith('poetry/')) leaks.push(file + ' -> ' + dep);
  }
  assert.deepEqual(leaks, []);
  assert.ok(graph.get('app/session.js')?.has('edition/font.js'));
  assert.ok(graph.get('edition/font.js')?.has('poetry/font.js'));
});
test('architecture: pure themes, static imports and no implicit global state', () => {
  assert.deepEqual(violations, []);
});

test('architecture: the guard catches detached cycles, side effects and re-exports', () => {
  const { imports } = inspect('app/probe.ts', `
    import './a.js';
    import type { Item } from './b.ts';
    export { item } from './c.js';
    export * from './d.js';
    // import './comment.js';
    const text = "import('./string.js')";
  `);
  assert.deepEqual([...imports], ['./a.js', './b.ts', './c.js', './d.js']);
  const graph = new Map([
    ['main', new Set(['leaf'])], ['leaf', new Set()],
    ['a', new Set(['b', 'leaf'])], ['b', new Set(['a'])], ['c', new Set(['c'])],
  ]);
  assert.deepEqual(cyclicComponents(graph), [['a', 'b'], ['c']]);
  assert.ok(!allowed('shared/a.js', 'shared/b.js'));
  assert.ok(!allowed('poetry/flow.js', 'app/commands.js'));
  assert.ok(!allowed('theme/registry.js', 'app/session.js'));
});

test('architecture: dynamic loading and global writes cannot hide a dependency', () => {
  for (const code of [
    "import('./a.js')", "require('./a.js')", 'leak = 1', 'window.state = {}',
    "globalThis['state'] ||= {}", 'Object.assign(window, { state: 1 })',
    "Object.defineProperty(self, 'state', {})", 'const root = window; root.state = 1',
    '({ x: window.name } = obj)', '[globalThis.name] = arr', 'window.window.name = "x"',
    '({ x: [, self.state = 0] } = obj)', 'delete window.window.name',
  ]) assert.ok(inspect('app/probe.js', code).violations.length, code);
  assert.ok(inspect('theme/probe.js', 'document.body').violations.length);
  assert.deepEqual(inspect('app/probe.js', 'let state; state = window.innerWidth').violations, []);
});

test('architecture: JSDoc imports participate in layer checks without scanning string literals', () => {
  const file = 'theme/probe.js';
  const { imports } = inspect(file, `
    /** @type {import('../app/session.js').State} */
    /** @param {typeof import("../poetry/flow.js").echoLine} stroke */
    const text = "import('./string.js')";
  `);
  assert.deepEqual([...imports], ['../app/session.js', '../poetry/flow.js']);
  for (const source of imports) assert.ok(!allowed(file, resolve(file, source)));
});

test('architecture: pure modules may declare types but cannot read runtime globals', () => {
  for (const file of ['shared/probe.ts', 'theme/probe.ts']) {
    assert.deepEqual(inspect(file, 'export type Point = { x: number; y: number }; type View = Readonly<Point>').violations, []);
    assert.deepEqual(inspect(file, 'export interface Shape { node: HTMLElement }').violations, []);
    assert.ok(inspect(file, 'export const node = document.body as HTMLElement').violations
      .some(v => v.includes('non-pure global document')));
  }
});
