import React, { useEffect, useRef, useState } from 'react';
import { Button } from './components/ui/button';
import { Field, PhoneField, Busy, ErrorBox, useQuery } from './components/shared';
import { Block } from './components/admin-kit';
import { PublicWizard, StudentPicker, LegalConsent, PublicConfirmation } from './public-forms';
import { Admissions, reference } from './components/admissions';
import { statusLabels } from './components/events';
import { request, boot, date, money, season } from './lib/api';
const receiptLink = (token: string) =>
  new URL('convites?season=' + season + '#pedido=' + token, location.href).href;
export function PublicTickets() {
  const state = useQuery('ticket_catalog'),
    [chosen, setChosen] = useState<any>(null),
    [receipt, setReceipt] = useState<any>(null),
    [token, setToken] = useState(''),
    [error, setError] = useState(''),
    [confirmation, setConfirmation] = useState<any>(null);
  async function open(raw: string) {
    try {
      let t = raw.trim();
      if (!/^[a-f0-9]{64}$/.test(t)) {
        const u = new URL(t);
        if (u.origin !== location.origin) throw Error('Use um link deste site.');
        if (u.searchParams.get('season') && u.searchParams.get('season') !== String(season)) {
          location.assign(
            'convites?season=' + encodeURIComponent(u.searchParams.get('season')!) + u.hash,
          );
          return;
        }
        t = new URLSearchParams(u.hash.slice(1)).get('pedido') || '';
      }
      if (!/^[a-f0-9]{64}$/.test(t)) throw Error('Link de acompanhamento inválido.');
      const r = await request('ticket_receipt', { receipt_token: t });
      setToken(t);
      setReceipt(r);
      setChosen(null);
      history.replaceState(null, '', receiptLink(t));
      setError('');
    } catch (e: any) {
      setError(e.message);
    }
  }
  useEffect(() => {
    const t = new URLSearchParams(location.hash.slice(1)).get('pedido');
    if (t) open(t);
  }, []);
  if (state.loading) return <Busy />;
  if (state.error) return <ErrorBox message={state.error} />;
  const cat = state.data;
  return (
    <div className="space-y-5">
      {confirmation && (
        <PublicConfirmation result={confirmation} onClose={() => setConfirmation(null)} />
      )}{' '}
      {error && <ErrorBox message={error} />}{' '}
      {receipt ? (
        <Block title={'Pedido #' + receipt.id}>
          <p>{statusLabels[receipt.status]}</p>
          <h3 className="font-semibold">{receipt.event.title}</h3>
          <p>
            {receipt.student_name} · {receipt.quantity} convites ·{' '}
            {money(receipt.total_cents / 100)}
          </p>
          <p>
            {date(receipt.event.starts_at)} · {receipt.event.venue}
            <br />
            {receipt.event.address}
          </p>
          {receipt.status === 'pending' ? (
            <div className="space-y-4">
              <p>
                Informe o pagamento à equipe até {date(receipt.expires_at)}. A confirmação depende
                da conferência do recebimento.
              </p>
              {receipt.pix_key && (
                <>
                  <Field label="Chave PIX" name="pix" readOnly value={receipt.pix_key} />
                  <p>Favorecido: {receipt.pix_name}</p>
                  <Button
                    variant="outline"
                    onClick={() => navigator.clipboard.writeText(receipt.pix_key).catch(() => {})}
                  >
                    Copiar chave PIX
                  </Button>
                </>
              )}
              <p className="whitespace-pre-wrap">{receipt.payment_instructions}</p>
            </div>
          ) : (
            <p>
              {receipt.status === 'paid'
                ? 'Pagamento confirmado em ' + date(receipt.paid_at)
                : receipt.status === 'expired'
                  ? 'Reserva vencida. Se já pagou, procure a equipe antes de fazer outro pedido.'
                  : 'Pedido encerrado. Procure a equipe em caso de dúvida.'}
            </p>
          )}
          {receipt.admissions_ready && (
            <Button asChild>
              <a href={'ingressos?season=' + season + '#pedido=' + token}>
                Abrir ingressos com QR Code
              </a>
            </Button>
          )}
          <Field
            label="Guarde seu link privado de acompanhamento"
            name="receipt_link"
            readOnly
            value={receiptLink(token)}
          />
          <div className="flex flex-wrap gap-2">
            <Button
              variant="outline"
              onClick={() => navigator.clipboard.writeText(receiptLink(token)).catch(() => {})}
            >
              Copiar link
            </Button>
            <Button onClick={() => open(token)}>Atualizar situação</Button>
            <Button
              variant="outline"
              onClick={() => {
                setReceipt(null);
                history.replaceState(null, '', location.pathname + location.search);
              }}
            >
              Ver cerimônias
            </Button>
          </div>
        </Block>
      ) : chosen ? (
        <Purchase
          event={chosen}
          catalog={cat}
          onClose={() => setChosen(null)}
          onDone={(t, r, confirmation) => {
            setConfirmation(confirmation);
            setToken(t);
            setReceipt(r);
            setChosen(null);
            history.replaceState(null, '', receiptLink(t));
          }}
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {cat.events.map((e) => (
            <Block key={e.id} title={e.title}>
              <p>
                {date(e.starts_at)} · {e.venue}
                <br />
                {e.address}
              </p>
              <p className="whitespace-pre-wrap text-sm">{e.description}</p>
              <p>
                {money(e.price_cents / 100)} por convite · até {e.student_limit} por aluno
              </p>
              <p>
                {e.available} disponíveis · vendas até {date(e.sales_until)}
              </p>
              <Button disabled={!e.accepting || !e.available} onClick={() => setChosen(e)}>
                {!e.accepting
                  ? 'Vendas encerradas'
                  : !e.available
                    ? 'Esgotado'
                    : 'Solicitar convites'}
              </Button>
            </Block>
          ))}
          {!cat.events.length && <p>Nenhuma cerimônia disponível.</p>}
        </div>
      )}
      <Block title="Já fez um pedido?">
        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            open(String(new FormData(e.currentTarget).get('receipt_link')));
          }}
        >
          <Field label="Link privado de acompanhamento" name="receipt_link" />
          <Button>Consultar pedido</Button>
        </form>
      </Block>
    </div>
  );
}
function Purchase({ event: e, catalog, onClose, onDone }: any) {
  const [school, setSchool] = useState(''),
    [cls, setCls] = useState(''),
    [student, setStudent] = useState<any>(null),
    [quantity, setQuantity] = useState(1),
    [busy, setBusy] = useState(false),
    [error, setError] = useState('');
  const token = useRef(
      crypto
        .getRandomValues(new Uint8Array(32))
        .reduce((s, v) => s + v.toString(16).padStart(2, '0'), ''),
    ),
    classes = catalog.classes.filter((c) => e.class_ids.includes(Number(c.id))),
    schools = Array.from(
      new Map(
        classes.map((c) => [String(c.school_id), { id: c.school_id, name: c.school_name }]),
      ).values(),
    );
  return (
    <div className="space-y-4">
      <h2 className="text-xl font-semibold">{e.title}</h2>
      <p className="text-sm">
        Reserva por até {e.hold_hours} horas, limitada ao encerramento das vendas.
      </p>
      <Button variant="outline" onClick={onClose}>
        Voltar às cerimônias
      </Button>
      <PublicWizard
        busy={busy}
        error={error}
        submit="Reservar convites"
        steps={[
          {
            title: 'Escola e aluno',
            body: (
              <>
                <StudentPicker
                  catalog={{ classes, schools }}
                  event={e.id}
                  school={school}
                  setSchool={setSchool}
                  cls={cls}
                  setCls={setCls}
                  student={student}
                  setStudent={setStudent}
                />
                <PhoneField
                  label="Telefone já cadastrado do aluno ou responsável"
                  name="student_phone"
                />
              </>
            ),
          },
          {
            title: 'Comprador',
            body: (
              <>
                <Field label="Nome completo do comprador / responsável" name="guardian" />
                <PhoneField label="WhatsApp de contato" name="whatsapp" />
                <Field label="E-mail" name="email" type="email" required={false} />
              </>
            ),
          },
          { title: 'Endereço completo', body: <AddressForTicket /> },
          {
            title: 'Convites e confirmação',
            body: (
              <>
                <Field
                  label="Quantidade de convites extras"
                  name="quantity"
                  type="number"
                  min={1}
                  max={Math.min(e.student_limit, e.available)}
                  value={quantity}
                  onChange={(ev: any) => setQuantity(Number(ev.target.value))}
                />
                <p className="text-xl font-semibold">
                  Total: {money((Number(e.price_cents) * quantity) / 100)}
                </p>
                <label className="flex gap-3 text-sm">
                  <input type="checkbox" name="consent" required value="1" />
                  Estou ciente do uso dos dados e de que a reserva tem prazo. O pagamento será
                  confirmado pela equipe.
                </label>
                <LegalConsent action="ticket_reserve" />
              </>
            ),
          },
        ]}
        onSubmit={async (f) => {
          setBusy(true);
          setError('');
          try {
            if (!student) throw Error('Selecione o aluno nos resultados.');
            await checkAddressTicket(f);
            f.set('event_id', e.id);
            f.set('receipt_token', token.current);
            const r = await request('ticket_reserve', f);
            onDone(token.current, r.receipt, r);
          } catch (err: any) {
            setError(err.message);
          } finally {
            setBusy(false);
          }
        }}
      />
    </div>
  );
}
import {
  Address as AddressForTicket,
  checkAddress as checkAddressTicket,
} from './components/address';
export function PublicAdmissions() {
  const [data, setData] = useState<any>(null),
    [error, setError] = useState(''),
    [busy, setBusy] = useState(false);
  async function open(raw: string) {
    setBusy(true);
    setError('');
    try {
      const ref = reference(raw);
      const r = await request(
        ref.gratuitos ? 'free_admission_list' : ref.pedido ? 'admission_list' : 'admission_verify',
        ref.gratuitos
          ? { token: ref.gratuitos }
          : ref.pedido
            ? { receipt_token: ref.pedido }
            : { code: ref.code },
      );
      setData(r);
    } catch (e: any) {
      setError(e.message);
      setData(null);
    } finally {
      setBusy(false);
    }
  }
  useEffect(() => {
    const h = new URLSearchParams(location.hash.slice(1)),
      t = h.get('gratuitos') || h.get('codigo') || h.get('pedido');
    if (t) open(t);
  }, []);
  return (
    <div className="space-y-5">
      <form
        className="space-y-3"
        onSubmit={(e) => {
          e.preventDefault();
          open(String(new FormData(e.currentTarget).get('reference')));
        }}
      >
        <Field label="Código ou link privado dos ingressos" name="reference" />
        <Button disabled={busy}>Abrir ingresso</Button>
      </form>
      {error && <ErrorBox message={error} />} {data && <Admissions data={data} />}
    </div>
  );
}
export function Family() {
  const token =
      new URLSearchParams(location.hash.slice(1)).get('acesso') ||
      new URLSearchParams(location.hash.slice(1)).get('token') ||
      '',
    [data, setData] = useState<any>(null),
    [error, setError] = useState(''),
    [busy, setBusy] = useState(false);
  async function load() {
    setBusy(true);
    setError('');
    try {
      if (!token) throw Error('Abra o link privado enviado pela organização.');
      setData(await request('family_view', { token }));
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  useEffect(() => {
    load();
  }, []);
  return (
    <div className="space-y-5">
      <Button disabled={busy} onClick={load}>
        Atualizar informações
      </Button>
      {error && <ErrorBox message={error} />}{' '}
      {data && (
        <>
          <Block title={data.student.name}>
            <p>
              {data.student.school} · {data.student.class} · {data.student.season}
            </p>
            <p>Situação: {data.student.status}</p>
            <p>
              {data.authorization
                ? 'Autorização recebida em ' + date(data.authorization.created_at)
                : 'Aguardando autorização do responsável.'}
            </p>
            {!data.authorization && (
              <a className="text-sky-700 underline" href={'autorizacao?season=' + season}>
                Preencher autorização
              </a>
            )}
          </Block>
          <Block title="Pulseiras gratuitas">
            <p>{data.free_tickets?.message || 'Aguardando autorização confirmada.'}</p>
            {data.free_link && (
              <Button asChild>
                <a href={data.free_link}>Abrir códigos antigos</a>
              </Button>
            )}
          </Block>
          <Block title="Fotos">
            {data.photos ? (
              <>
                <p>
                  {data.photos.package_name} · {money(data.photos.total)}
                </p>
                <p>
                  Recebido: {money(data.photos.paid)} · Saldo:{' '}
                  {money(Math.max(0, Number(data.photos.total) - Number(data.photos.paid)))}
                </p>
                <p>
                  Vencimento do saldo: {date(data.photos.due_date)} · Entrega em:{' '}
                  {date(data.photos.delivery_date)}
                </p>
                <p>
                  Produção: {data.photos.production} · Entrega: {data.photos.delivery}
                </p>
                <Button
                  onClick={async () => {
                    try {
                      const r = await request('family_contract_pdf', { token }),
                        bytes = Uint8Array.from(atob(r.pdf), (c) => c.charCodeAt(0)),
                        url = URL.createObjectURL(new Blob([bytes], { type: 'application/pdf' })),
                        a = document.createElement('a');
                      a.href = url;
                      a.download = r.filename;
                      a.click();
                      setTimeout(() => URL.revokeObjectURL(url), 1000);
                    } catch (e: any) {
                      setError(e.message);
                    }
                  }}
                >
                  Baixar contrato PDF
                </Button>
              </>
            ) : (
              <Button asChild>
                <a href={'contratacao?season=' + season}>Conhecer pacotes</a>
              </Button>
            )}
          </Block>
          <Block title="Convites extras">
            {data.orders.map((o, i) => (
              <p key={i}>
                {o.title} · {o.quantity} convites · {money(o.total_cents / 100)} ·{' '}
                {statusLabels[o.status]}
              </p>
            ))}
            {data.extra_tickets.map((t, i) => (
              <Button asChild key={i} variant="outline">
                <a href={t.link}>
                  {t.label} · {t.title}
                </a>
              </Button>
            ))}
          </Block>
          <p className="text-xs text-muted-foreground">
            Proteja este link: ele permite consultar dados e serviços do aluno.
          </p>
        </>
      )}
    </div>
  );
}
