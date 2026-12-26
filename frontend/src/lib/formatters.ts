/** Calendar-only and legacy local dates retain their day; ISO instants use São Paulo time. */
export function formatDate(value: unknown): string {
  if (!value) return 'Não informada';
  const text = String(value).trim();
  const local = text.match(
    /^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{2}):(\d{2})(?::\d{2}(?:\.\d+)?)?)?$/,
  );
  if (local)
    return `${local[3]}/${local[2]}/${local[1]}${local[4] ? ` ${local[4]}:${local[5]}` : ''}`;
  if (/^\d{4}-\d{2}-\d{2}T.*(?:Z|[+-]\d{2}:?\d{2})$/i.test(text)) {
    const instant = new Date(text);
    if (Number.isFinite(instant.getTime()))
      return new Intl.DateTimeFormat('pt-BR', {
        timeZone: 'America/Sao_Paulo',
        dateStyle: 'short',
        timeStyle: 'short',
      }).format(instant);
  }
  return text;
}
