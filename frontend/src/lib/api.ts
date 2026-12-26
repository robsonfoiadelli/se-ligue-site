export const boot = JSON.parse(document.getElementById('react-bootstrap')?.textContent || '{}');
export let season = Number(boot.season);
export function setSeason(value: number) {
  season = value;
}
export async function request(
  action: string,
  data?: FormData | Record<string, any>,
  params: Record<string, any> = {},
  directory = false,
  signal?: AbortSignal,
) {
  const ctrl = new AbortController();
  const abort = () => ctrl.abort();
  signal?.addEventListener('abort', abort, { once: true });
  const timeout = setTimeout(
    abort,
    action === 'wp_package_prepare'
      ? 900000
      : [
            'backup_restore',
            'backup_create',
            'backup_upload',
            'wp_import_preview',
            'wp_import_apply',
            'wp_package_prepare',
            'wp_package_step',
          ].includes(action)
        ? 180000
        : data
          ? 30000
          : 20000,
  );
  const body =
    data instanceof FormData
      ? data
      : data
        ? new URLSearchParams(Object.entries(data).map(([k, v]) => [k, String(v ?? '')]))
        : undefined;
  try {
    const r = await fetch(
      (directory ? 'directory-api.php' : 'api.php') +
        '?' +
        new URLSearchParams({
          action,
          ...(!directory ? { season: String(season) } : {}),
          ...params,
        }),
      {
        method: body ? 'POST' : 'GET',
        body,
        credentials: 'same-origin',
        cache: 'no-store',
        headers: body ? { 'X-CSRF-Token': boot.csrf } : {},
        signal: ctrl.signal,
      },
    );
    let d;
    try {
      d = await r.json();
    } catch {
      throw Error('O servidor não retornou uma resposta válida. Atualize a tela.');
    }
    if (!r.ok)
      throw Error(
        r.status === 401
          ? 'Sua sessão expirou. Entre novamente pelo acesso da equipe.'
          : d.error || 'Não foi possível concluir a operação.',
      );
    return d;
  } catch (e: any) {
    if (e.name === 'AbortError' && !signal?.aborted)
      throw Error(
        data
          ? 'Não foi possível confirmar o resultado. Atualize a lista antes de reenviar para evitar duplicidade.'
          : 'A consulta demorou demais. Tente atualizar a lista.',
      );
    throw e;
  } finally {
    clearTimeout(timeout);
    signal?.removeEventListener('abort', abort);
  }
}
export function maskPhone(value: string) {
  const d = String(value || '')
    .replace(/\D/g, '')
    .slice(0, 11);
  if (d.length < 3) return d;
  return (
    '(' +
    d.slice(0, 2) +
    ') ' +
    (d.length <= 10
      ? d.slice(2, 6) + (d.length > 6 ? '-' + d.slice(6) : '')
      : d.slice(2, 7) + '-' + d.slice(7))
  );
}
export const money = (v: any) =>
  Number(v || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
export { formatDate as date } from './formatters';
