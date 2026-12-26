import { PanelSelect } from '@/components/ui/panel-select';
import React, { useState } from 'react';
import { Button } from './ui/button';
import { Badge } from './ui/badge';
import { Block, Grid, ActionForm, F, QueryView } from './admin-kit';
import { Pager, useQuery, Modal, Phone } from './shared';
import { request, date, money, season } from '@/lib/api';
import { Admissions } from './admissions';
export const statusLabels: any = {
  pending: 'Aguardando pagamento',
  paid: 'Pago',
  expired: 'Reserva vencida',
  cancelled: 'Cancelado',
  refunded: 'Estornado',
};
export function Events({ notify }: any) {
  const [event, setEvent] = useState(''),
    [status, setStatus] = useState(''),
    [page, setPage] = useState(1),
    [version, refresh] = useState(0),
    [editor, edit] = useState<any>(null),
    [order, setOrder] = useState<any>(null),
    [change, setChange] = useState<any>(null),
    [admissions, setAdmissions] = useState<any>(null),
    [error, setError] = useState(''),
    [sort, setSort] = useState<any>({ key: '', direction: 'asc' });
  const state = useQuery(
      'ticket_admin',
      { event_id: event, status, page, sort: sort.key, direction: sort.direction },
      false,
      version,
    ),
    d = state.data;
  const saved = () => {
    refresh((v) => v + 1);
    notify('Agenda atualizada.');
  };
  return (
    <div className="space-y-5">
      <QueryView state={state} retry={() => refresh((v) => v + 1)}>
        {(r) => (
          <>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {[
                ['Convites pagos', r.summary.paid_quantity],
                ['Reservados', r.summary.pending_quantity],
                ...(r.can_finance
                  ? [
                      ['Recebido', money(Number(r.summary.paid_cents) / 100)],
                      ['Aguardando pagamento', money(Number(r.summary.pending_cents) / 100)],
                    ]
                  : []),
              ].map(([k, v]) => (
                <Block key={k} title={k}>
                  <p className="text-2xl font-bold">{v}</p>
                </Block>
              ))}
            </div>
            <Block title="Cerimônias">
              {r.can_manage && <Button onClick={() => edit({})}>Nova cerimônia</Button>}
              <div className="grid gap-4 md:grid-cols-2">
                {r.events.map((e) => (
                  <article key={e.id} className="space-y-3 rounded-xl border p-4">
                    <Badge variant="secondary">
                      {e.accepting ? 'Vendas abertas' : 'Vendas encerradas'}
                    </Badge>
                    <h3 className="font-semibold">{e.title}</h3>
                    <p className="text-sm">
                      {date(e.starts_at)} · {e.venue}
                      <br />
                      {e.address}
                    </p>
                    <p className="whitespace-pre-wrap text-sm text-muted-foreground">
                      {e.description}
                    </p>
                    <p>
                      {Math.max(0, e.capacity - e.reserved)} de {e.capacity} extras disponíveis ·{' '}
                      {money(e.price_cents / 100)} cada
                    </p>
                    <p className="text-xs text-muted-foreground">
                      Até {e.student_limit} por aluno · reserva {e.hold_hours} h · vendas até{' '}
                      {date(e.sales_until)}
                    </p>
                    <details>
                      <summary>Turmas vinculadas ({e.class_ids.length})</summary>
                      <ul className="mt-2 text-xs">
                        {r.classes
                          .filter((c) => e.class_ids.includes(Number(c.id)))
                          .map((c) => (
                            <li key={c.id}>
                              {c.school_name} · {c.name}
                            </li>
                          ))}
                      </ul>
                    </details>
                    {r.can_manage && (
                      <Button variant="outline" onClick={() => edit(e)}>
                        Editar cerimônia
                      </Button>
                    )}
                  </article>
                ))}
              </div>
            </Block>
            <Block title="Pedidos">
              <div className="flex flex-wrap gap-3">
                <PanelSelect
                  className="w-64"
                  value={event}
                  onChange={(e) => {
                    setEvent(e.target.value);
                    setPage(1);
                  }}
                  aria-label="Cerimônia dos pedidos"
                >
                  <option value="">Todas as cerimônias</option>
                  {r.events.map((e) => (
                    <option key={e.id} value={e.id}>
                      {e.title}
                    </option>
                  ))}
                </PanelSelect>
                <PanelSelect
                  className="w-52"
                  value={status}
                  onChange={(e) => {
                    setStatus(e.target.value);
                    setPage(1);
                  }}
                  aria-label="Situação dos pedidos"
                >
                  <option value="">Todas as situações</option>
                  {Object.entries(statusLabels).map(([k, v]: any) => (
                    <option key={k} value={k}>
                      {v}
                    </option>
                  ))}
                </PanelSelect>
                <Button variant="outline" onClick={saved}>
                  Atualizar
                </Button>
                <Button asChild variant="outline">
                  <a
                    href={
                      'api.php?' +
                      new URLSearchParams({
                        action: 'ticket_export',
                        season: String(season),
                        event_id: event,
                        status,
                      })
                    }
                  >
                    Exportar CSV
                  </a>
                </Button>
              </div>
              <Grid
                rows={r.orders}
                sort={sort}
                onSort={(s) => {
                  setSort(s);
                  setPage(1);
                }}
                columns={[
                  ['guardian', 'Comprador'],
                  ['student_name', 'Aluno'],
                  ['school_name', 'Escola', undefined, false],
                  ['quantity', 'Quantidade'],
                  ['status', 'Situação', (v) => statusLabels[v]],
                  ...(r.can_finance ? [['total_cents', 'Total', (v) => money(v / 100)]] : []),
                ]}
                actions={(o) => (
                  <Button size="sm" variant="outline" onClick={() => setOrder(o)}>
                    Abrir pedido #{o.id}
                  </Button>
                )}
              />
              <Pager page={r.page} pages={r.pages} total={r.total} onPage={setPage} />
            </Block>
          </>
        )}
      </QueryView>
      {editor && d && (
        <ActionForm
          title={editor.id ? 'Editar cerimônia' : 'Nova cerimônia'}
          action="event_save"
          values={{
            ...editor,
            starts_at: editor.starts_at?.slice(0, 16).replace(' ', 'T'),
            sales_until: editor.sales_until?.slice(0, 16).replace(' ', 'T'),
            price: (Number(editor.price_cents || 0) / 100).toFixed(2),
          }}
          extra={{ id: editor.id || '' }}
          fields={[
            F('title', 'Nome da cerimônia'),
            F('starts_at', 'Data e horário', 'datetime-local'),
            F('venue', 'Local'),
            F('address', 'Endereço'),
            F('description', 'Descrição', 'textarea', false),
            F('capacity', 'Estoque de convites extras', 'number', true, {
              value: 100,
              min: 0,
              max: 100000,
            }),
            F('student_limit', 'Limite de extras por aluno', 'number', true, {
              value: 2,
              min: 1,
              max: 100,
            }),
            F('price', 'Preço por convite (R$)', 'number', true, {
              min: 0,
              max: 99999.99,
              step: '0.01',
              value: 0,
            }),
            F('hold_hours', 'Prazo de reserva (horas)', 'number', true, {
              min: 1,
              max: 168,
              value: 24,
            }),
            F('sales_until', 'Encerrar vendas', 'datetime-local'),
            F('sales_open', 'Liberar vendas', 'checkbox', false),
            F('pix_key', 'Chave PIX', 'text', false),
            F('pix_name', 'Favorecido PIX', 'text', false),
            F('payment_instructions', 'Orientações de pagamento', 'textarea', false),
          ]}
          onClose={() => edit(null)}
          onSaved={saved}
        >
          <fieldset className="space-y-3 rounded-lg border p-4">
            <legend>Turmas participantes</legend>
            {d.schools?.length ? null : null}
            {d.classes.map((c) => (
              <label className="flex gap-2 text-sm" key={c.id}>
                <input
                  type="checkbox"
                  name="class_ids[]"
                  value={c.id}
                  defaultChecked={editor.class_ids?.includes(Number(c.id))}
                />
                {c.school_name} · {c.name}
              </label>
            ))}
          </fieldset>
          <p className="text-xs text-muted-foreground">
            Alterar o preço não modifica pedidos anteriores. A confirmação do PIX é feita pela
            equipe.
          </p>
        </ActionForm>
      )}
      {order && d && !change && !admissions && (
        <Modal title={'Pedido #' + order.id} open onClose={() => setOrder(null)}>
          <div className="space-y-4 text-sm">
            <Badge>{statusLabels[order.status]}</Badge>
            <p>
              {order.event_title} · {order.student_name}
              <br />
              {order.school_name} · {order.class_name}
            </p>
            <p>
              {order.guardian} · <Phone value={order.whatsapp} />
              <br />
              {order.email}
            </p>
            <p>
              {order.quantity} convites{d.can_finance ? ' · ' + money(order.total_cents / 100) : ''}
            </p>
            <p>
              Criado: {date(order.created_at)} · Reserva: {date(order.expires_at)}
            </p>
            {d.can_finance && (
              <p>
                Recebimento: {date(order.paid_at)} · {order.payment_method}
                <br />
                {order.payment_reference}
                <br />
                {order.notes}
              </p>
            )}
            <div className="flex flex-wrap gap-2">
              {d.can_pay &&
                (['pending', 'expired'].includes(order.status)
                  ? [
                      ['paid', 'Confirmar recebimento'],
                      ['cancelled', 'Cancelar pedido'],
                    ]
                  : order.status === 'paid'
                    ? [['refunded', 'Registrar estorno']]
                    : []
                ).map(([s, l]) => (
                  <Button key={s} onClick={() => setChange({ status: s })}>
                    {l}
                  </Button>
                ))}
              {order.status === 'paid' && (
                <Button
                  variant="outline"
                  onClick={async () => {
                    try {
                      setAdmissions(await request('admission_admin', { order_id: order.id }));
                    } catch (e: any) {
                      setError(e.message);
                    }
                  }}
                >
                  Ver ingressos
                </Button>
              )}
            </div>
            {error && <p role="alert">{error}</p>}
          </div>
        </Modal>
      )}
      {change && order && (
        <ActionForm
          title={statusLabels[change.status] + ' · pedido #' + order.id}
          action="ticket_status"
          extra={{ id: order.id, status: change.status }}
          fields={[
            ...(change.status === 'paid'
              ? [
                  F('payment_method', 'Forma de recebimento', 'select', true, {
                    options: [
                      '',
                      'PIX',
                      'Dinheiro',
                      'Cartão',
                      'Transferência',
                      ...(Number(order.total_cents) === 0 ? ['Sem cobrança'] : []),
                    ],
                  }),
                  F('payment_reference', 'Referência do recebimento', 'text', false),
                ]
              : []),
            F('notes', change.status === 'paid' ? 'Registro da conferência' : 'Motivo', 'textarea'),
          ]}
          description={
            change.status === 'paid'
              ? 'Confirme somente após conferir o recebimento.'
              : 'Registra uma operação realizada pela equipe; não transfere dinheiro.'
          }
          onClose={() => setChange(null)}
          onSaved={() => {
            setOrder(null);
            saved();
          }}
        />
      )}
      {admissions && (
        <Modal title="Ingressos" open onClose={() => setAdmissions(null)}>
          <Admissions data={admissions} />
        </Modal>
      )}
    </div>
  );
}
