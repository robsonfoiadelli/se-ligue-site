/** Resolve a visual custom selector to its native form control for legacy form-flow tests.
 * Keyboard, popup and required behavior are exercised separately in design-system.tsx. */
export function resolveControl<T extends Element>(node: T): T {
  if (node?.tagName !== 'BUTTON' || node.getAttribute('role') !== 'combobox') return node;
  let next = node.nextElementSibling;
  while (next && !next.matches('input.sl-select-validation')) next = next.nextElementSibling;
  if (!next) throw Error('Custom selector has no associated form control');
  return next as unknown as T;
}
