import { PanelSelect } from '@/components/ui/panel-select';
import React, { useState } from 'react';
import { usePanelState } from '@/lib/panel-state';
import { Button } from './ui/button';
import { Input } from './ui/input';
export function QueryActivity({ state }: any) {
  return (
    <>
      {state.refreshing && (
        <p role="status" className="py-2 text-xs text-sky-700">
          Atualizando dados… A lista permanece visível.
        </p>
      )}
      {state.refreshError && (
        <p
          role="alert"
          className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900"
        >
          Não foi possível atualizar: {state.refreshError}. Os dados anteriores continuam abaixo;
          tente atualizar novamente.
        </p>
      )}
    </>
  );
}
export function ListTools({ name, filters, onApply, pageSize, onPageSize }: any) {
  const [saved, setSaved] = usePanelState<any[]>('favorites:' + name, [], true);
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [choice, setChoice] = useState('');
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <details className="max-w-full">
        <summary className="cursor-pointer text-sm font-medium text-slate-700">
          Filtros salvos ({saved.length})
        </summary>
        <div className="mt-3 flex flex-wrap items-center gap-2 rounded-xl bg-slate-50 p-3">
          <PanelSelect
            aria-label="Filtro salvo"
            value={choice}
            onChange={(e) => setChoice(e.target.value)}
          >
            <option value="">Selecione um filtro</option>
            {saved.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </PanelSelect>
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={!choice}
            onClick={() => {
              const v = saved.find((s) => s.id === choice);
              if (v) onApply(v.filters);
            }}
          >
            Aplicar
          </Button>
          <Button
            type="button"
            size="sm"
            variant="ghost"
            disabled={!choice}
            onClick={() => {
              setSaved(saved.filter((s) => s.id !== choice));
              setChoice('');
              setMessage('Filtro removido.');
            }}
          >
            Remover filtro
          </Button>
          <Input
            className="w-48"
            maxLength={60}
            aria-label="Nome do filtro"
            placeholder="Ex.: Pendentes da escola"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
          <Button
            type="button"
            size="sm"
            disabled={!title.trim() || saved.length >= 20}
            onClick={() => {
              const id = crypto.randomUUID();
              setSaved([...saved, { id, name: title.trim(), filters }]);
              setChoice(id);
              setTitle('');
              setMessage('Filtro salvo neste navegador por até 90 dias.');
            }}
          >
            Salvar filtro atual
          </Button>
          <p className="w-full text-xs text-muted-foreground">
            Até 20 filtros por usuário, temporada e tela. Evite salvar buscas com dados pessoais em
            computadores compartilhados.
          </p>
          {message && (
            <p role="status" className="text-xs">
              {message}
            </p>
          )}
        </div>
      </details>
      {onPageSize && (
        <label className="flex items-center gap-2 text-xs text-muted-foreground">
          Por página
          <PanelSelect
            aria-label="Registros por página"
            value={pageSize}
            onChange={(e) => onPageSize(Number(e.target.value))}
          >
            {[15, 30, 50, 100].map((n) => (
              <option key={n}>{n}</option>
            ))}
          </PanelSelect>
        </label>
      )}
    </div>
  );
}
