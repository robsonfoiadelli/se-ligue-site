import { PanelSelect } from '@/components/ui/panel-select';
import { QueryActivity } from './list-tools';
import React, { useState } from 'react';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Textarea } from './ui/textarea';
import { Card, CardContent } from './ui/card';
import { Table, TableHead, TableHeader, TableBody, TableRow, TableCell } from './ui/table';
import { Modal, ErrorBox, SaveButton, Busy, useQuery, Pager } from './shared';
import { request, date, money, season } from '@/lib/api';

export function Block({ title, children }: any) {
  return (
    <Card>
      <CardContent className="space-y-4">
        {title && <h2 className="text-lg font-semibold">{title}</h2>}
        {children}
      </CardContent>
    </Card>
  );
}
export function SchoolFilters({
  catalog,
  value,
  onChange,
  query = true,
  searchLabel = 'Buscar aluno',
  searchPlaceholder = 'Buscar aluno…',
}: any) {
  return (
    <div className="grid gap-3 sm:grid-cols-3">
      {query && (
        <Input
          aria-label={searchLabel}
          placeholder={searchPlaceholder}
          value={value.q || ''}
          onChange={(e) => onChange({ ...value, q: e.target.value })}
        />
      )}
      <PanelSelect
        aria-label="Escola"
        value={value.school_id || ''}
        onChange={(e) => onChange({ ...value, school_id: e.target.value, class_id: '' })}
      >
        <option value="">Todas as escolas</option>
        {catalog.schools.map((s) => (
          <option key={s.id} value={s.id}>
            {s.name}
          </option>
        ))}
      </PanelSelect>
      <PanelSelect
        aria-label="Turma"
        value={value.class_id || ''}
        onChange={(e) => onChange({ ...value, class_id: e.target.value })}
      >
        <option value="">Todas as turmas</option>
        {catalog.classes
          .filter((c) => !value.school_id || String(c.school_id) === value.school_id)
          .map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
      </PanelSelect>
    </div>
  );
}
export function QueryView({ state, children, retry }: any) {
  return state.loading || (state.data == null && !state.error) ? (
    <Busy />
  ) : state.error ? (
    <ErrorBox message={state.error} retry={retry} />
  ) : (
    <>
      <QueryActivity state={state} />
      {children(state.data)}
    </>
  );
}

export { Grid } from './data-grid';
export { Fields, F } from './schema-fields';
export { ActionForm } from './action-form';
