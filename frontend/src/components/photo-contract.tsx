import React, { useState } from 'react';
import { Button } from './ui/button';
import { Badge } from './ui/badge';
import { Textarea } from './ui/textarea';
import { Modal, Field, SelectField, Phone, ErrorBox, SaveButton } from './shared';
import { MoneyField } from './money-field';
import { request, money, date, season } from '@/lib/api';
export const productionFlags = [
  ['school_photo', 'Foto na escola realizada'],
  ['ceremony_photo', 'Foto na formatura realizada'],
  ['take_ceremony_photo', 'Fazer foto na formatura'],
  ['album', 'Álbum concluído'],
  ['printed', 'Impressão concluída'],
];
export const deliveryFlags = [
  ['drive', 'Fotos no Drive'],
  ['frame', 'Quadro entregue'],
  ['portrait', 'Porta-retrato entregue'],
];
export function PhotoContract({ row: r, can, onClose, onSaved, initialSection = 'detail' }: any) {
  const [section, setSection] = useState(initialSection),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [paid, setPaid] = useState(Number(r.paid)),
    [delivery, setDelivery] = useState(r.delivery || 'Pendente');
  const tabs = [
    ['detail', 'Dados do contrato', true],
    ['finance', 'Financeiro', can('finance', true)],
    ['production', 'Produção', can('photos', true)],
    ['delivery', 'Entrega', can('photos', true)],
  ].filter((v) => v[2]);
  async function submit(e: any) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      await request(
        {
          finance: 'save_photo_finance',
          production: 'save_photo_production',
          delivery: 'save_photo_delivery',
        }[section],
        new FormData(e.currentTarget),
      );
      onSaved();
      onClose();
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <Modal
      title={'Contrato · ' + r.student_name}
      description="Os valores e termos originais ficam preservados. Cada etapa possui sua própria permissão."
      open
      onClose={onClose}
      busy={busy}
    >
      <div className="space-y-5">
        <div className="grid gap-3 rounded-xl border bg-slate-50 p-4 sm:grid-cols-3">
          {[
            ['Contratado', r.total],
            ['Recebido', r.paid],
            ['Saldo', Number(r.total) - Number(r.paid)],
          ].map(([label, v]) => (
            <div key={label}>
              <p className="text-xs text-muted-foreground">{label}</p>
              <p className="mt-1 font-semibold">{money(v)}</p>
            </div>
          ))}
        </div>
        <nav aria-label="Etapas do contrato" className="flex flex-wrap gap-2">
          {tabs.map(([id, label]) => (
            <Button
              key={id as string}
              type="button"
              variant={section === id ? 'default' : 'outline'}
              size="sm"
              disabled={busy}
              onClick={() => {
                setSection(id);
                setPaid(Number(r.paid));
                setDelivery(r.delivery || 'Pendente');
                setError('');
              }}
            >
              {label}
            </Button>
          ))}
        </nav>
        {section === 'detail' ? (
          <div className="space-y-4 text-sm">
            <section className="space-y-2 rounded-xl border p-4">
              <h3 className="font-semibold">Aluno e responsável</h3>
              <p>
                {r.student_name} · {r.school_name} · {r.class_name}
              </p>
              <p>{r.guardian}</p>
              {r.cpf && <p>CPF: {r.cpf}</p>}
              <Phone value={r.whatsapp} />
              {r.email && (
                <p>
                  <a className="text-sky-700" href={'mailto:' + r.email}>
                    {r.email}
                  </a>
                </p>
              )}
              {r.address && <p>{r.address}</p>}
            </section>
            <section className="space-y-3 rounded-xl border p-4">
              <h3 className="font-semibold">{r.package_name}</h3>
              <p>Entrada prevista: {money(r.entry_amount || 0)}</p>
              <p>Forma de pagamento: {r.payment_method || 'Não informada'}</p>
              <p>
                Pagamento: {date(r.payment_date)} · Vencimento: {date(r.due_date)}
              </p>
              <p className="whitespace-pre-wrap text-muted-foreground">{r.finance_notes}</p>
              <div className="flex flex-wrap gap-2">
                <Badge variant="secondary">Produção: {r.production}</Badge>
                <Badge variant="outline">Entrega: {r.delivery}</Badge>
              </div>
              <ul className="space-y-1 text-xs text-muted-foreground">
                {[...productionFlags, ...deliveryFlags].map(([k, label]) => (
                  <li key={k}>
                    {Number(r[k]) ? '✓' : '○'} {label}
                  </li>
                ))}
              </ul>
              <p>Data da entrega: {date(r.delivery_date)}</p>
              <p className="whitespace-pre-wrap">{r.delivery_notes}</p>
              <p>Atendimento: {r.attendance}</p>
              <p className="whitespace-pre-wrap">{r.notes}</p>
            </section>
            <details className="rounded-xl border p-4">
              <summary className="cursor-pointer font-semibold">
                Termos e aceite registrados
              </summary>
              <p className="mt-3 text-xs text-muted-foreground">
                Assinatura: {r.signature || 'Não consta no registro'} · {date(r.created_at)}
              </p>
              <p className="mt-3 whitespace-pre-wrap text-sm leading-relaxed">
                {r.terms || 'Termos não disponíveis neste registro.'}
              </p>
            </details>
            {can('photos') && (
              <Button asChild variant="outline">
                <a
                  href={
                    'contrato-pdf.php?' +
                    new URLSearchParams({ id: String(r.id), season: String(season) })
                  }
                >
                  Baixar contrato em PDF
                </a>
              </Button>
            )}
          </div>
        ) : (
          <form key={section} className="space-y-4" onSubmit={submit}>
            <input name="id" type="hidden" value={r.id} />
            {section === 'finance' ? (
              <>
                <MoneyField
                  name="paid"
                  label="Valor total já recebido"
                  value={r.paid}
                  max={r.total}
                  onValue={setPaid}
                />
                <p className="text-xs text-muted-foreground">
                  Informe o total acumulado recebido neste contrato. Saldo após salvar:{' '}
                  {money(Number(r.total) - paid)}.
                </p>
                <Field
                  name="payment_method"
                  label="Forma de pagamento"
                  required={paid > 0}
                  defaultValue={r.payment_method || ''}
                  maxLength={80}
                />
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field
                    name="payment_date"
                    label="Data do pagamento"
                    type="date"
                    required={paid > 0}
                    defaultValue={r.payment_date || ''}
                  />
                  <Field
                    name="due_date"
                    label="Vencimento do saldo"
                    type="date"
                    required={false}
                    defaultValue={r.due_date || ''}
                  />
                </div>
                <label className="block space-y-2">
                  Observações financeiras
                  <Textarea
                    name="finance_notes"
                    maxLength={5000}
                    defaultValue={r.finance_notes || ''}
                  />
                </label>
              </>
            ) : section === 'production' ? (
              <>
                <SelectField
                  name="production"
                  label="Situação geral da produção"
                  defaultValue={r.production || 'A produzir'}
                >
                  {['A produzir', 'Em produção', 'Impresso', 'Pronto'].map((v) => (
                    <option key={v}>{v}</option>
                  ))}
                </SelectField>
                <div className="grid gap-3 rounded-xl border p-4">
                  {productionFlags.map(([k, label]) => (
                    <label key={k} className="flex items-center gap-3 text-sm">
                      <input name={k} type="checkbox" value="1" defaultChecked={!!Number(r[k])} />
                      {label}
                    </label>
                  ))}
                </div>
              </>
            ) : (
              <>
                <SelectField
                  name="delivery"
                  label="Situação geral da entrega"
                  defaultValue={r.delivery || 'Pendente'}
                  onChange={(e: any) => setDelivery(e.target.value)}
                >
                  <option>Pendente</option>
                  <option>Entregue</option>
                </SelectField>
                <Field
                  name="delivery_date"
                  label="Data da entrega"
                  type="date"
                  required={delivery === 'Entregue'}
                  defaultValue={r.delivery_date || ''}
                />
                <div className="grid gap-3 rounded-xl border p-4">
                  {deliveryFlags.map(([k, label]) => (
                    <label key={k} className="flex items-center gap-3 text-sm">
                      <input name={k} type="checkbox" value="1" defaultChecked={!!Number(r[k])} />
                      {label}
                    </label>
                  ))}
                </div>
                <label className="block space-y-2">
                  Observações da entrega
                  <Textarea
                    name="delivery_notes"
                    maxLength={5000}
                    defaultValue={r.delivery_notes || ''}
                  />
                </label>
              </>
            )}
            {error && <ErrorBox message={error} />}
            <div className="flex justify-end gap-2 border-t pt-4">
              <Button
                type="button"
                variant="outline"
                disabled={busy}
                onClick={() => setSection('detail')}
              >
                Voltar ao contrato
              </Button>
              <SaveButton busy={busy}>Salvar etapa</SaveButton>
            </div>
          </form>
        )}
      </div>
    </Modal>
  );
}
