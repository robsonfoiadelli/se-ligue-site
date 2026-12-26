import ts from 'typescript';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
const failures = [];
function scan(directory) {
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) { scan(path); continue; }
    if (!/\.tsx?$/.test(entry.name)) continue;
    const source = ts.createSourceFile(path, readFileSync(path, 'utf8'), ts.ScriptTarget.Latest, true);
    function visit(node) {
      if (ts.isCallExpression(node)) {
        const callee = node.expression;
        const native = ts.isIdentifier(callee) && callee.text === 'confirm' ||
          ts.isPropertyAccessExpression(callee) && callee.name.text === 'confirm' &&
          ['window', 'globalThis'].includes(callee.expression.getText(source));
        if (native) failures.push(`${path}:${source.getLineAndCharacterOfPosition(node.getStart()).line + 1}`);
      }
      ts.forEachChild(node, visit);
    }
    visit(source);
  }
}
scan(fileURLToPath(new URL('../src', import.meta.url)));
if (failures.length) {
  throw new Error('Use confirmAction instead of native confirm: ' + failures.join(', '));
}
console.log('PASS: no native confirm calls in React source.');
