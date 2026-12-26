// Presentation only: preserve raw sources and import identities in storage.
export function contactOriginLabel(source) {
  const original = String(source || 'Cadastro manual');
  const key = original.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const year = key.match(/(?:19|20)\d{2}/)?.[0];
  if (/cannabis|abaixo.?assinado/.test(key)) return 'Abaixo-assinado · Cannabis';
  if (/fejef/.test(key)) return 'FEJEF' + (year ? ' ' + year : ' · Sem ano');
  if (/(?:^|[^a-z])eja(?:[^a-z]|$)/.test(key)) return 'EJA' + (year ? ' ' + year : ' · Sem ano');
  if (/formand|formatur|autorizac|convidad|df2026/.test(key))
    return 'Formaturas' + (year ? ' ' + year : ' · Sem ano');
  return /^wordpress\s*[·:]/i.test(original) ? 'WordPress · Outras origens' : original;
}
export function contactOriginGroups(row) {
  return [...new Set([row.origin || "Cadastro manual", ...(row.sources || [])].filter(Boolean).map(contactOriginLabel))];
}
