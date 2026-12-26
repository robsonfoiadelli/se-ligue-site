import { useEffect } from 'react';
import { confirmAction } from './confirmation';
let approvedNavigation = false;
/** Browser tab close/reload can only use the browser's own beforeunload prompt. */
export function useUnsaved(dirty: boolean) {
  useEffect(() => {
    if (!dirty) return;
    const unload = (e: BeforeUnloadEvent) => {
      if (approvedNavigation) return;
      e.preventDefault();
      e.returnValue = '';
    };
    const leave = async (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey)
        return;
      const anchor = (e.target as Element)?.closest('a');
      if (!anchor || anchor.target === '_blank' || anchor.hasAttribute('download')) return;
      const url = new URL(anchor.href, location.href);
      if (url.href === location.href || !['http:', 'https:'].includes(url.protocol)) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      if (
        await confirmAction('Há alterações não salvas. Sair sem salvar?', {
          title: 'Alterações não salvas',
          confirmLabel: 'Sair sem salvar',
          destructive: true,
        })
      ) {
        approvedNavigation = true;
        location.assign(url.href);
        setTimeout(() => {
          approvedNavigation = false;
        }, 0);
      }
    };
    addEventListener('beforeunload', unload);
    document.addEventListener('click', leave, true);
    return () => {
      removeEventListener('beforeunload', unload);
      document.removeEventListener('click', leave, true);
    };
  }, [dirty]);
}
