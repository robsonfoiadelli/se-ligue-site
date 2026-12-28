import { DraftValues, DraftNotice, useFormDraft } from './components/form-draft';
import { StudentPhoneField } from './components/student-phone';
import React, { useEffect, useRef, useState } from 'react';
import { Button } from './components/ui/button';
import { ArrowLeft, ArrowRight, Check } from 'lucide-react';
import { Input } from './components/ui/input';
import { Textarea } from './components/ui/textarea';
import {
  Field,
  PhoneField,
  SelectField,
  ErrorBox,
  Busy,
  Modal,
  useQuery,
  useDebounce,
} from './components/shared';
import { Address, checkAddress } from './components/address';
import { request, boot, money, season } from './lib/api';
export function PublicWizard({
  steps,
  onSubmit,
  submit = 'Concluir',
  busy = false,
  error,
  draftKey,
  onRestore,
}: any) {
  const [draftValues, setDraftValues] = useState<any>({}),
    [generation, setGeneration] = useState(0);
  const form = useRef<HTMLFormElement>(null);
  const draft = useFormDraft(draftKey, form, generation);
  const [index, setIndex] = useState(0),
    panels = useRef<(HTMLElement | null)[]>([]);
  const valid = (i: number) => {
    for (const el of Array.from(
      panels.current[i]?.querySelectorAll<HTMLInputElement>('input,select,textarea') || [],
    )) {
      if (el.type === 'hidden') continue;
      if (el.required && el.disabled) {
        setIndex(i);
        return false;
      }
      if (!el.checkValidity()) {
        setIndex(i);
        requestAnimationFrame(() => {
          el.focus();
          el.reportValidity();
        });
        return false;
      }
    }
    return true;
  };
  const show = (i: number) => {
    setIndex(i);
    requestAnimationFrame(() => panels.current[i]?.focus());
  };
  return (
    <DraftValues value={draftValues}>
      <div className="wizard">
        <form
          ref={form}
          key={generation}
          className="public-wizard"
          noValidate
          onSubmit={async (e) => {
            e.preventDefault();
            if (busy) return;
            if (index < steps.length - 1) {
              if (valid(index)) show(index + 1);
              return;
            }
            for (let i = 0; i < steps.length; i++) if (!valid(i)) return;
            const saved = await onSubmit(new FormData(e.currentTarget));
            if (saved === true) draft.clear();
          }}
        >
          {draftKey && (
            <DraftNotice
              draft={draft}
              onRestore={(v: any) => {
                setDraftValues(v);
                onRestore?.(v);
                setGeneration((n) => n + 1);
                setIndex(0);
              }}
            />
          )}
          <div className="wizard-progress public-wizard-progress">
            <span role="status">
              Etapa {index + 1} de {steps.length}
            </span>
            <b>{Math.round(((index + 1) / steps.length) * 100)}%</b>
          </div>
          <div className="progress-track" aria-hidden="true">
            <div style={{ width: ((index + 1) / steps.length) * 100 + '%' }} />
          </div>
          <ol className="wizard-steps">
            {steps.map((s, i) => (
              <li key={i} className={i === index ? 'current' : i < index ? 'complete' : ''}>
                <button
                  aria-label={`${i + 1}. ${s.title}`}
                  data-step={i + 1}
                  type="button"
                  aria-current={i === index ? 'step' : undefined}
                  disabled={busy || i > index}
                  onClick={() => show(i)}
                >
                  {i < index ? <Check size={14} aria-hidden="true" /> : i + 1}
                  <span>{s.title}</span>
                </button>
              </li>
            ))}
          </ol>
          {steps.map((s, i) => (
            <section
              tabIndex={-1}
              ref={(n) => {
                panels.current[i] = n;
              }}
              key={i}
              hidden={i !== index}
              inert={i !== index}
              className="wizard-panel"
            >
              <h2>{s.title}</h2>
              <div className="fields">{s.body}</div>
            </section>
          ))}
          {error && <ErrorBox message={error} />}
          <div className="wizard-actions">
            {index > 0 ? (
              <button
                type="button"
                className="action outline"
                disabled={busy}
                onClick={() => show(index - 1)}
              >
                <ArrowLeft aria-hidden="true" /> Voltar
              </button>
            ) : (
              <span />
            )}
            <button type="submit" className="action blue" disabled={busy}>
              {busy ? 'Enviando…' : index === steps.length - 1 ? submit : 'Continuar'}
              <ArrowRight aria-hidden="true" />
            </button>
          </div>
        </form>
      </div>
    </DraftValues>
  );
}
export function LegalConsent({ action, image = false }: any) {
  const l = boot.legal,
    kind =
      { authorize: 'participation', contract: 'photos', ticket_reserve: 'tickets' }[action] ||
      'use';
  return (
    <aside className="space-y-3 rounded-xl border bg-slate-50 p-4 text-xs leading-relaxed">
      <p>
        Os dados serão utilizados para organizar a formatura e atender o serviço solicitado.
        Consulte a{' '}
        <a
          href={'privacidade?season=' + season}
          target="_blank"
          rel="noopener"
          className="underline"
        >
          Política de Privacidade
        </a>{' '}
        e a{' '}
        <a href={'lgpd?season=' + season} target="_blank" rel="noopener" className="underline">
          Privacidade e seus dados
        </a>
        .
      </p>
      {l ? (
        <>
          <input type="hidden" name="legal_version" value={l.version} />
          {['authorize', 'contract'].includes(action) && (
            <input type="hidden" name="conditions_hash" value={l.hashes[kind]} />
          )}
          <label className="flex gap-3">
            <input type="checkbox" name="site_terms" value="1" required />
            Li e aceito os{' '}
            <a
              href={'termos-de-uso?season=' + season + '&v=' + l.version}
              target="_blank"
              rel="noopener"
              className="underline"
            >
              Termos de Uso
            </a>
            .
          </label>
          {kind !== 'use' && (
            <a
              className="underline"
              target="_blank"
              rel="noopener"
              href={
                {
                  photos: 'termos-fotos',
                  participation: 'termos-participacao',
                  tickets: 'termos-convites',
                }[kind] +
                '?season=' +
                season +
                '&v=' +
                l.version
              }
            >
              Conferir condições específicas
            </a>
          )}
          {image && (
            <>
              <input type="hidden" name="image_version" value={l.version} />
              <label className="flex gap-3">
                <input type="checkbox" name="image_consent" value="1" />
                Autorizo, de forma opcional, a divulgação de imagem conforme a{' '}
                <a
                  href={'autorizacao-imagem?season=' + season + '&v=' + l.version}
                  target="_blank"
                  rel="noopener"
                  className="underline"
                >
                  autorização específica
                </a>
                .
              </label>
            </>
          )}
        </>
      ) : (
        // Sem documento publicado não há pergunta de imagem nesta tela;
        // texto sobre imagem só aparece junto da pergunta correspondente.
        <p>Os documentos desta área estão sendo preparados pela equipe.</p>
      )}
    </aside>
  );
}

export function CpfField() {
  return (
    <Field
      label="CPF do responsável"
      name="cpf"
      inputMode="numeric"
      maxLength={14}
      placeholder="000.000.000-00"
      onInput={(e: any) => {
        e.target.value = e.target.value
          .replace(/\D/g, '')
          .slice(0, 11)
          .replace(/(\d{3})(\d)/, '$1.$2')
          .replace(/(\d{3})(\d)/, '$1.$2')
          .replace(/(\d{3})(\d{1,2})$/, '$1-$2');
      }}
    />
  );
}
// Condições de aceite: sem texto publicado não existe caixa vazia nem
// "li e aceito" — a etapa mostra só o aviso e a declaração do responsável.
export function AcceptanceConditions({ terms }: any) {
  const text = String(terms || '').trim();
  if (!text)
    return (
      <p className="rounded-xl border bg-slate-50 p-4 text-sm">
        A equipe ainda não publicou condições específicas para esta etapa nesta página. Confira
        os dados acima e, se tiver qualquer dúvida, fale com a equipe antes de enviar.
      </p>
    );
  return (
    <>
      <p className="max-h-72 overflow-auto whitespace-pre-wrap rounded-xl border p-4 text-sm">
        {text}
      </p>
      <label className="flex gap-3 text-sm">
        <input type="checkbox" name="consent" value="1" required />
        Li e aceito as condições apresentadas.
      </label>
    </>
  );
}
export const formatBalanceDue = (value: string) =>
  value
    ? new Date(
        /^\d{4}-\d{2}-\d{2}$/.test(value) ? value + 'T12:00:00' : value,
      ).toLocaleDateString('pt-BR')
    : '';
// Como/quando pagar usando só a configuração existente (entrada/saldo do
// pacote e vencimento padrão do saldo). Enviar o formulário não é pagar.
export function PaymentHow({ pkg, balanceDue }: any) {
  const due = formatBalanceDue(balanceDue || '');
  return (
    <div className="space-y-2 rounded-xl border border-sky-200 bg-sky-50 p-4 text-sm">
      <p className="font-semibold">Como funciona o pagamento</p>
      {pkg ? (
        <p>
          {pkg.name}: total de {money(pkg.price)}, sendo entrada de {money(pkg.entry_amount)} e
          saldo de {money(Math.max(0, Number(pkg.price) - Number(pkg.entry_amount)))}
          {due ? `, com vencimento do saldo em ${due}` : ''}.
        </p>
      ) : (
        <p>
          Cada pacote mostra o valor total, a entrada e o saldo
          {due ? `, com vencimento do saldo em ${due}` : ''}.
        </p>
      )}
      <p>
        Enviar este formulário registra a contratação, mas <strong>não é o pagamento</strong>. A
        equipe vai orientar como pagar a entrada e o saldo e confirmar o recebimento; guarde o
        comprovante quando pagar.
      </p>
    </div>
  );
}
// Link de pré-cadastro já concluído: nada de formulário de novo.
export function PreRegistrationDone({ pre, help }: any) {
  return (
    <div className="space-y-4 rounded-xl border border-emerald-200 bg-emerald-50 p-5 text-sm">
      <p className="text-base font-semibold">
        {pre.authorized
          ? 'Já está tudo feito por aqui.'
          : 'Cadastro já feito — falta só autorizar.'}
      </p>
      <p>
        {pre.authorized
          ? `O cadastro de ${pre.name} já foi concluído e a autorização do responsável já foi recebida. Não precisa preencher de novo.`
          : pre.declined
            ? `O cadastro de ${pre.name} já foi concluído e a recusa do responsável está registrada. Se a família mudou de ideia, o responsável pode autorizar pela página de autorização.`
            : `O cadastro de ${pre.name} já foi concluído, não precisa preencher de novo. Agora falta o responsável autorizar a participação.`}
      </p>
      <div className="flex flex-wrap gap-3">
        {!pre.authorized && (
          <Button asChild>
            <a href={'autorizacao?season=' + season}>Autorizar participação</a>
          </Button>
        )}
        <Button asChild variant="outline">
          <a href={'formatura?season=' + season}>Voltar às opções</a>
        </Button>
        {help && (
          <a
            className="font-medium underline"
            target="_blank"
            rel="noopener"
            href={'https://wa.me/' + (help.length <= 11 ? '55' : '') + help}
          >
            Ajuda pelo WhatsApp
          </a>
        )}
      </div>
    </div>
  );
}
// "Não autorizo": confirmação antes de registrar, texto respeitoso e caminho
// de reconsideração pela própria página de autorização.
export function DeclineAuthorization({ student }: any) {
  const [open, setOpen] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [done, setDone] = useState(''),
    [signature, setSignature] = useState(''),
    [declared, setDeclared] = useState(false);
  if (!student || student.authorized) return null;
  if (done || student.declined)
    return (
      <div className="space-y-2 rounded-xl border bg-slate-50 p-4 text-sm" role="status">
        <p className="font-semibold">Recusa registrada.</p>
        <p>
          {done ||
            'O responsável registrou que não autoriza a participação. Sem a autorização, as pulseiras gratuitas e o pacote de fotos não são liberados.'}{' '}
          Se mudar de ideia, é só preencher a autorização nesta página.
        </p>
      </div>
    );
  return (
    <div className="space-y-3 rounded-xl border bg-slate-50 p-4 text-sm">
      <p className="font-semibold">Não quer autorizar a participação?</p>
      <p>
        Sem problema: você pode registrar a recusa para a equipe saber e não ficar cobrando. Sem
        a autorização, as pulseiras gratuitas e o pacote de fotos não são liberados. Se mudar de
        ideia depois, dá para voltar a esta página e autorizar.
      </p>
      <Button type="button" variant="outline" onClick={() => setOpen(true)}>
        Não autorizo
      </Button>
      {open && (
        <Modal
          title="Confirmar: não autorizo"
          description={`Você está registrando que NÃO autoriza a participação de ${student.name} na formatura. A equipe será avisada desta decisão.`}
          open
          busy={busy}
          onClose={() => setOpen(false)}
        >
          <form
            className="space-y-4"
            onSubmit={async (e) => {
              e.preventDefault();
              setBusy(true);
              setError('');
              try {
                const result = await request('decline_authorization', {
                  student_id: student.id,
                  use_registered_guardian: '1',
                  responsible: declared ? '1' : '',
                  signature,
                });
                setDone(result.message);
                setOpen(false);
              } catch (err: any) {
                setError(err.message);
              } finally {
                setBusy(false);
              }
            }}
          >
            <Field
              label="Assinatura: nome completo do responsável"
              name="decline_signature"
              value={signature}
              onChange={(e: any) => setSignature(e.target.value)}
            />
            <label className="flex gap-3 text-sm">
              <input
                type="checkbox"
                name="decline_responsible"
                value="1"
                required
                checked={declared}
                onChange={(e) => setDeclared(e.target.checked)}
              />
              Declaro ser responsável pelo aluno e confirmo que não autorizo a participação.
            </label>
            {error && <ErrorBox message={error} />}
            <div className="flex flex-wrap justify-end gap-3">
              <Button type="button" variant="outline" disabled={busy} onClick={() => setOpen(false)}>
                Voltar, quero pensar
              </Button>
              <Button
                type="submit"
                variant="destructive"
                disabled={busy || !declared || !signature.trim()}
              >
                {busy ? 'Registrando…' : 'Confirmar: não autorizo'}
              </Button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}

export function StudentPicker({
  catalog,
  event,
  school,
  setSchool,
  cls,
  setCls,
  student,
  setStudent,
}: any) {
  const help =
    catalog?.public_config?.help_whatsapp || boot.content?.whatsapp || '';
  const [q, setQ] = useState(''),
    query = useDebounce(q),
    result = useQuery(
      event ? 'ticket_search' : 'search',
      { school_id: school, class_id: cls, q: query, event_id: event || '' },
      false,
      0,
      query.trim().length >= 2 && !!cls && !student,
    );
  return (
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <SelectField
          label="Escola"
          name="school_id"
          required
          value={school}
          onChange={(e: any) => {
            setSchool(e.target.value);
            setCls('');
            setStudent(null);
            setQ('');
          }}
        >
          <option value="">Selecione a escola</option>
          {catalog.schools.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </SelectField>
        <SelectField
          label="Turma"
          name="class_id"
          required
          value={cls}
          disabled={!school}
          onChange={(e: any) => {
            setCls(e.target.value);
            setStudent(null);
            setQ('');
          }}
        >
          <option value="">Selecione a turma</option>
          {catalog.classes
            .filter((c) => String(c.school_id) === school)
            .map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
        </SelectField>
      </div>
      <Field
        label="Buscar aluno"
        name="student_search"
        type="search"
        minLength={2}
        pattern={student ? undefined : '(?!)'}
        title="Digite pelo menos 2 letras e toque no nome do aluno nos resultados."
        onInvalid={(e: any) => e.currentTarget.setCustomValidity('Selecione o aluno tocando no nome dele nos resultados.')}
        onInput={(e: any) => e.currentTarget.setCustomValidity('')}
        value={student?.name || q}
        disabled={!cls}
        onChange={(e: any) => {
          setStudent(null);
          setQ(e.target.value);
        }}
      />
      <input name="student_id" type="hidden" value={student?.id || ''} />
      {!student && (
        <p className="text-sm text-muted-foreground">
          {cls
            ? 'Digite pelo menos 2 letras do nome e toque no aluno nos resultados.'
            : 'Escolha a escola e a turma primeiro; depois busque o aluno pelo nome.'}
        </p>
      )}
      {student ? (
        <p className="rounded-lg bg-emerald-50 p-3 text-sm">Aluno selecionado: {student.name}</p>
      ) : query === q && q.length >= 2 && cls ? (
        <div className="max-h-52 overflow-auto rounded-lg border">
          {result.loading ? (
            <p className="p-3">Buscando…</p>
          ) : result.error ? (
            <ErrorBox message={result.error} />
          ) : result.data?.length ? (
            result.data.map((s) => (
              <button
                type="button"
                key={s.id}
                className="block min-h-11 w-full px-3 py-3 text-left text-base hover:bg-sky-50"
                onClick={() => {
                  document
                    .querySelector<HTMLInputElement>('[name="student_search"]')
                    ?.setCustomValidity('');
                  setStudent(s);
                  setQ('');
                }}
              >
                {s.name}
              </button>
            ))
          ) : (
            <p className="p-3 text-sm">
              Não encontramos esse aluno. Confira se a escola e a turma estão certas e tente só o
              primeiro nome.{' '}
              {help ? (
                <>
                  Se continuar sem aparecer,{' '}
                  <a
                    className="font-medium underline"
                    target="_blank"
                    rel="noopener"
                    href={'https://wa.me/' + (help.length <= 11 ? '55' : '') + help}
                  >
                    fale com a equipe pelo WhatsApp de ajuda
                  </a>
                  .
                </>
              ) : (
                'Se continuar sem aparecer, procure a equipe da formatura na escola — o aluno pode ainda não estar inscrito.'
              )}
            </p>
          )}
        </div>
      ) : null}
    </div>
  );
}
export function TextLinks({ text }: any) {
  return (
    <span className="whitespace-pre-wrap">
      {String(text || '')
        .split(/(https?:\/\/[^\s<>]+)/g)
        .map((part, i) =>
          /^https?:\/\//.test(part) ? (
            <a className="underline" key={i} href={part} target="_blank" rel="noopener noreferrer">
              {part}
            </a>
          ) : (
            part
          ),
        )}
    </span>
  );
}
export const formatPublicDate = (value: string) =>
  value ? new Date(value).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }) : '';
export function PublicNotice({ catalog, page }: any) {
  const cfg = catalog?.public_config || {},
    deadline =
      cfg[
        {
          inscricao: 'registration_deadline',
          autorizacao: 'authorization_deadline',
          contratacao: 'contracts_deadline',
          'convidados-publico': 'guests_deadline',
        }[page]
      ],
    help = cfg.help_whatsapp || boot.content?.whatsapp || '';
  return (
    <div className="space-y-2 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm">
      <p>
        <strong>A formatura é gratuita.</strong> Fotos e convites extras são opcionais.
      </p>
      <p className="flex flex-wrap gap-x-4 gap-y-1">
        {deadline ? (
          <span>Prazo desta etapa: {formatPublicDate(deadline)}</span>
        ) : (
          <span>Prazo desta etapa ainda não informado nesta página.</span>
        )}
        {help ? (
          <a
            className="font-medium underline"
            target="_blank"
            rel="noopener"
            href={'https://wa.me/' + (help.length <= 11 ? '55' : '') + help}
          >
            Ajuda pelo WhatsApp
          </a>
        ) : (
          <span>
            WhatsApp de ajuda ainda não informado aqui; em caso de dúvida, procure a equipe da
            formatura na escola.
          </span>
        )}
      </p>
    </div>
  );
}
export function PublicConfirmation({
  result,
  onClose,
  config = boot.confirmation,
  context = boot.content,
  preview = false,
  nextActions = [],
  shareText = '',
}: any) {
  return (
    <Modal
      title={config?.title || 'Pronto, recebemos seus dados!'}
      description={<TextLinks text={config?.message || result.message} />}
      open
      onClose={onClose}
    >
      <div className="space-y-4 text-sm">
        <h3 className="font-semibold">{config?.next_title || context?.next_title}</h3>
        <p>
          <TextLinks text={config?.next_body || context?.next_body} />
        </p>
        {result.next_body && <p>{result.next_body}</p>}
        <div className="flex flex-wrap gap-3">
          {nextActions.map((action: any) => (
            <Button asChild key={action.href + action.label}>
              <a href={action.href}>{action.label}</a>
            </Button>
          ))}
          {shareText && (
            <Button
              variant="outline"
              onClick={async () => {
                if (navigator.share) await navigator.share({ text: shareText });
                else await navigator.clipboard.writeText(shareText);
              }}
            >
              Enviar para o responsável autorizar
            </Button>
          )}
          {config?.show_group !== false && result.group?.url && (
            <Button asChild>
              <a
                className={preview ? 'opacity-60' : undefined}
                href={preview ? undefined : result.group.url}
                onClick={preview ? (e) => e.preventDefault() : undefined}
                aria-disabled={preview || undefined}
                target="_blank"
                rel="noopener"
              >
                {config?.group_button || result.group.label}
              </a>
            </Button>
          )}
          <Button variant="outline" onClick={onClose}>
            {config?.button || 'Concluir'}
          </Button>
        </div>
      </div>
    </Modal>
  );
}
export function PublicForms() {
  const [generation, setGeneration] = useState(0),
    [result, setResult] = useState<any>(null);
  return (
    <>
      <PublicSubmission
        key={generation}
        onDone={(r) => {
          setResult(r);
          setGeneration((v) => v + 1);
        }}
      />
      {result && (
        <PublicConfirmation
          result={result}
          onClose={() => setResult(null)}
          nextActions={
            boot.page === 'inscricao'
              ? []
              : boot.page === 'autorizacao'
                ? [
                    { href: 'contratacao?season=' + season, label: 'Ver pacotes de fotos (opcional)' },
                    { href: 'formatura?season=' + season, label: 'Voltar às opções' },
                  ]
                : [{ href: 'formatura?season=' + season, label: 'Voltar às opções' }]
          }
          shareText={
            boot.page === 'inscricao'
              ? 'Fiz a inscrição para a formatura. Para confirmar, o responsável precisa autorizar aqui: ' +
                (result.authorization_link?.startsWith('http')
                  ? result.authorization_link
                  : new URL('autorizacao?season=' + season, location.href).href)
              : ''
          }
        />
      )}
    </>
  );
}
function PublicSubmission({ onDone }: any) {
  const page = boot.page,
    register = page === 'inscricao',
    guest = page === 'convidados-publico',
    contract = page === 'contratacao',
    action = register ? 'register' : guest ? 'guest_public' : contract ? 'contract' : 'authorize';
  const preToken =
      register && typeof location !== 'undefined'
        ? new URLSearchParams(location.search).get('pre') || ''
        : '',
    preState = useQuery('pre_registration_get', { token: preToken }, false, 0, !!preToken),
    pre = preState.data,
    state = useQuery('catalog'),
    [school, setSchool] = useState(''),
    [cls, setCls] = useState(''),
    [student, setStudent] = useState<any>(null),
    [guests, setGuests] = useState([1]),
    [next, setNext] = useState(2),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [reuseGuardian, setReuseGuardian] = useState(true),
    [reuseAddress, setReuseAddress] = useState(true),
    [summary, setSummary] = useState<any>({});
  useEffect(() => {
    if (pre) {
      setSchool(String(pre.school_id || ''));
      setCls(String(pre.class_id || ''));
    }
  }, [pre?.school_id, pre?.class_id]);
  if (state.loading || (preToken && preState.loading)) return <Busy />;
  if (state.error) return <ErrorBox message={state.error} />;
  if (preToken && preState.error)
    return (
      <div className="space-y-3">
        <ErrorBox message={preState.error} />
        <p className="text-sm">
          Você ainda pode fazer a inscrição normal por esta página, sem o link:{' '}
          <a className="font-medium underline" href={'inscricao?season=' + season}>
            abrir inscrição
          </a>
          .
        </p>
      </div>
    );
  const cat = state.data;
  if (preToken && pre && (pre.completed || pre.status === 'completed' || pre.status === 'already_enrolled'))
    return (
      <PreRegistrationDone
        pre={pre}
        help={cat.public_config?.help_whatsapp || boot.content?.whatsapp || ''}
      />
    );
  const open = register
      ? cat.registration_open
      : guest
        ? cat.guests_open
        : contract
          ? cat.contracts_open
          : cat.authorization_open;
  if (!open || (contract && !cat.packages.length)) {
    const cfg = cat.public_config || {},
      opens =
        cfg[
          {
            inscricao: 'registration_opens_at',
            autorizacao: 'authorization_opens_at',
            contratacao: 'contracts_opens_at',
            'convidados-publico': 'guests_opens_at',
          }[page]
        ],
      deadline =
        cfg[
          {
            inscricao: 'registration_deadline',
            autorizacao: 'authorization_deadline',
            contratacao: 'contracts_deadline',
            'convidados-publico': 'guests_deadline',
          }[page]
        ],
      help = cfg.help_whatsapp || boot.content?.whatsapp || '',
      window =
        cat.form_windows?.[
          {
            inscricao: 'registration',
            autorizacao: 'authorization',
            contratacao: 'contracts',
            'convidados-publico': 'guests',
          }[page]
        ];
    return (
      <div className="space-y-3 rounded-xl border bg-slate-50 p-5">
        <p><strong>A formatura é gratuita.</strong> Fotos e convites extras são opcionais.</p>
        <p>
          {contract && open && !cat.packages.length
            ? 'A contratação de fotos ainda não está disponível: nenhum pacote ativo no momento.'
            : window?.message || 'O envio deste formulário está fechado no momento.'}
        </p>
        {!opens && !deadline && (
          <p>A equipe ainda não informou abertura nem prazo desta etapa nesta página.</p>
        )}
        {help ? (
          <a className="font-medium underline" target="_blank" rel="noopener" href={'https://wa.me/' + (help.length <= 11 ? '55' : '') + help}>
            Pedir ajuda pelo WhatsApp
          </a>
        ) : (
          <p>
            WhatsApp de ajuda ainda não informado aqui. Em caso de dúvida, procure a equipe da
            formatura na escola ou{' '}
            <a className="font-medium underline" href={'formatura?season=' + season}>
              volte às opções da formatura
            </a>
            .
          </p>
        )}
      </div>
    );
  }
  // Reaproveitar só vale se o dado existe no cadastro; se não existe, a tela
  // mostra o campo (nunca erro apontando para campo escondido). Sinalizador
  // ausente (resposta antiga) mantém o comportamento de reaproveitar.
  const canReuseGuardian = !student || student.has_registered_guardian !== false,
    canReuseAddress = !student || student.has_registered_address !== false,
    effectiveReuseGuardian = reuseGuardian && canReuseGuardian,
    effectiveReuseAddress = reuseAddress && canReuseAddress,
    // CPF não fica no cadastro do aluno: na autorização ele é sempre digitado;
    // na contratação, reaproveita o da autorização quando existe.
    needsCpf = !contract || !student || student.has_registered_cpf !== true,
    termsText =
      boot.legal?.conditions?.[contract ? 'photos' : 'participation'] ||
      (contract ? cat.contract_terms : cat.authorization_terms) ||
      '',
    balanceDue = cat.public_config?.photo_balance_due || boot.photo_balance_due || '',
    selectedPackage = cat.packages?.find(
      (x: any) => String(x.id) === String(summary.package_id || ''),
    ),
    contractBlocked = contract && student && student.authorized === false;
  const scope = register ? (
    <div className="grid gap-4 sm:grid-cols-2">
      <SelectField
        label="Escola"
        name="school_id"
        required
        value={school}
        onChange={(e: any) => {
          setSchool(e.target.value);
          setCls('');
        }}
      >
        <option value="">Selecione</option>
        {cat.schools.map((s) => (
          <option key={s.id} value={s.id}>
            {s.name}
          </option>
        ))}
      </SelectField>
      <SelectField
        label="Turma"
        name="class_id"
        required
        value={cls}
        disabled={!school}
        onChange={(e: any) => setCls(e.target.value)}
      >
        <option value="">Selecione</option>
        {cat.classes
          .filter((c) => String(c.school_id) === school)
          .map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
      </SelectField>
    </div>
  ) : (
    <StudentPicker
      catalog={cat}
      school={school}
      setSchool={setSchool}
      cls={cls}
      setCls={setCls}
      student={student}
      setStudent={setStudent}
    />
  );
  const steps = [
    { title: register ? 'Escola e turma' : 'Escola e aluno', body: scope },
    ...(register
      ? [
          {
            title: 'Aluno',
            body: (
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Nome completo do aluno" name="name" defaultValue={pre?.name || ''} />
                <StudentPhoneField value={pre?.whatsapp_owner === 'aluno' ? pre?.whatsapp : ''} />
                <Field label="E-mail de contato" name="email" type="email" required={false} />
              </div>
            ),
          },
          {
            title: 'Responsável',
            body: (
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Nome completo do responsável" name="guardian_name" />
                <PhoneField
                  label="WhatsApp do responsável"
                  name="guardian_whatsapp"
                  value={pre && pre.whatsapp_owner !== 'aluno' ? pre.whatsapp : ''}
                />
              </div>
            ),
          },
        ]
      : guest
        ? [
            {
              title: 'Convidados',
              body: (
                <div className="space-y-4">
                  <p className="rounded-lg bg-amber-50 p-3 text-sm">
                    Este cadastro só registra os nomes: não emite ingresso nem confirma pagamento.
                    Limite de {cat.max_extra_guests} convidados extras por aluno. O WhatsApp de
                    cada convidado é para a equipe falar com ele se precisar.
                  </p>
                  {guests.map((n, i) => (
                    <fieldset key={n} className="space-y-4 rounded-xl border p-4">
                      <legend className="px-2">Convidado {i + 1}</legend>
                      <Field label="Nome completo" name={'name-' + n} />
                      <PhoneField label="WhatsApp" name={'whatsapp-' + n} />
                      <Button
                        type="button"
                        variant="ghost"
                        disabled={guests.length === 1}
                        onClick={() => setGuests(guests.filter((v) => v !== n))}
                      >
                        Remover
                      </Button>
                    </fieldset>
                  ))}
                  <Button
                    type="button"
                    variant="outline"
                    disabled={guests.length >= (cat.max_extra_guests || 30)}
                    onClick={() => {
                      setGuests([...guests, next]);
                      setNext(next + 1);
                    }}
                  >
                    Adicionar outro convidado
                  </Button>
                </div>
              ),
            },
          ]
        : [
            {
              title: 'Responsável',
              body: (
                <div className="grid gap-4 sm:grid-cols-2">
                  {canReuseGuardian ? (
                    <label className="flex gap-3 text-sm sm:col-span-2">
                      <input
                        type="checkbox"
                        name="use_registered_guardian"
                        value="1"
                        checked={reuseGuardian}
                        onChange={(e) => setReuseGuardian(e.target.checked)}
                      />
                      Sou o mesmo responsável informado na inscrição. Usar nome e WhatsApp já
                      cadastrados.
                    </label>
                  ) : (
                    <p className="rounded-lg bg-amber-50 p-3 text-sm sm:col-span-2">
                      Não encontramos nome e WhatsApp do responsável já cadastrados para este
                      aluno. Preencha os dados abaixo.
                    </p>
                  )}
                  {effectiveReuseGuardian ? (
                    <>
                      <p className="rounded-lg bg-slate-50 p-3 text-sm sm:col-span-2">
                        Nome e WhatsApp serão os já cadastrados na inscrição — não precisa digitar
                        de novo. Desmarque acima só se o responsável for outra pessoa.
                      </p>
                      {needsCpf && <CpfField />}
                    </>
                  ) : (
                    <>
                      <Field label="Nome completo do responsável" name="guardian" />
                      <CpfField />
                      <PhoneField label="WhatsApp" name="whatsapp" />
                      <Field label="E-mail" name="email" type="email" required={false} />
                    </>
                  )}
                  <SelectField label="Parentesco" name="relationship">
                    <option value="">Opcional</option>
                    {['Mãe', 'Pai', 'Responsável legal', 'Outro'].map((v) => (
                      <option key={v}>{v}</option>
                    ))}
                  </SelectField>
                </div>
              ),
            },
          ]),
    ...(guest
      ? []
      : [
          {
            title: register ? 'Endereço' : 'Endereço cadastrado',
            body: register ? (
              <Address />
            ) : (
              <div className="space-y-4">
                {canReuseAddress ? (
                  <label className="flex gap-3 text-sm">
                    <input
                      type="checkbox"
                      name="use_registered_address"
                      value="1"
                      checked={reuseAddress}
                      onChange={(e) => setReuseAddress(e.target.checked)}
                    />
                    Usar o endereço informado na inscrição do aluno.
                  </label>
                ) : (
                  <p className="rounded-lg bg-amber-50 p-3 text-sm">
                    Não encontramos um endereço completo já cadastrado para este aluno. Preencha
                    o endereço abaixo.
                  </p>
                )}
                {effectiveReuseAddress ? (
                  <p className="rounded-lg bg-slate-50 p-3 text-sm">
                    Não precisa digitar de novo. Desmarque só se o endereço mudou.
                  </p>
                ) : (
                  <Address />
                )}
              </div>
            ),
          },
        ]),
    ...(contract
      ? [
          {
            title: 'Pacote de fotos',
            body: (
              <div className="space-y-4">
                <PaymentHow pkg={selectedPackage} balanceDue={balanceDue} />
                <div className="grid gap-4 sm:grid-cols-2">
                {cat.packages.map((p) => (
                  <label key={p.id} className="space-y-3 rounded-xl border p-4 has-[:checked]:border-sky-600 has-[:checked]:bg-sky-50 has-[:checked]:ring-2 has-[:checked]:ring-sky-200">
                    <input type="radio" name="package_id" value={p.id} required />
                    <strong className="block">{p.name}</strong>
                    <p className="whitespace-pre-wrap text-sm">{p.description}</p>
                    <p className="font-semibold">{money(p.price)}</p>
                    <p className="text-sm">
                      Entrada: {money(p.entry_amount)} · Saldo:{' '}
                      {money(Number(p.price) - Number(p.entry_amount))}
                    </p>
                  </label>
                ))}
                </div>
              </div>
            ),
          },
        ]
      : []),
    {
      title: 'Conferir e enviar',
      body: (
        <div className="space-y-4">
          <div className="space-y-2 rounded-xl border bg-slate-50 p-4 text-sm">
            <p className="font-semibold">Confira antes de enviar</p>
            <ul className="space-y-1">
              <li>
                Escola e turma:{' '}
                <strong>
                  {cat.schools.find((x: any) => String(x.id) === school)?.name || '—'} ·{' '}
                  {cat.classes.find((x: any) => String(x.id) === cls)?.name || '—'}
                </strong>
              </li>
              {(student?.name || summary.name) && (
                <li>
                  Aluno: <strong>{student?.name || summary.name}</strong>
                </li>
              )}
              {(summary.guardian_name || summary.guardian) && (
                <li>
                  Responsável: <strong>{summary.guardian_name || summary.guardian}</strong>
                </li>
              )}
              {!register && !guest && effectiveReuseGuardian && (
                <li>
                  Responsável: <strong>o mesmo da inscrição</strong> (nome e WhatsApp já
                  cadastrados, sem redigitar)
                </li>
              )}
              {!register && !guest && effectiveReuseAddress && (
                <li>
                  Endereço: <strong>o mesmo da inscrição</strong> (já cadastrado, sem redigitar)
                </li>
              )}
              {(summary.guardian_whatsapp || summary.whatsapp) && (
                <li>
                  WhatsApp do responsável:{' '}
                  <strong className="text-base">
                    {summary.guardian_whatsapp || summary.whatsapp}
                  </strong>{' '}
                  — é para este número que a equipe vai falar. Confira dígito por dígito.
                </li>
              )}
              {contract && selectedPackage && (
                <li>
                  Pacote: <strong>{selectedPackage.name} · {money(selectedPackage.price)}</strong>{' '}
                  (entrada de {money(selectedPackage.entry_amount)} e saldo de{' '}
                  {money(
                    Math.max(
                      0,
                      Number(selectedPackage.price) - Number(selectedPackage.entry_amount),
                    ),
                  )}
                  {balanceDue
                    ? `, com vencimento do saldo em ${formatBalanceDue(balanceDue)}`
                    : ''}
                  ). Enviar não é pagar: a equipe orienta como pagar e confirma o recebimento.
                </li>
              )}
              {guest && (
                <li>
                  Convidados: <strong>{guests.length}</strong>
                </li>
              )}
            </ul>
            <p className="text-muted-foreground">
              Algo errado? Volte nas etapas acima e corrija antes de enviar.
            </p>
          </div>
          {register ? (
            <label className="flex gap-3 text-sm">
              <input type="checkbox" name="data_consent" value="1" required />
              Estou ciente do uso dos dados pela equipe para organizar e comunicar informações sobre
              a formatura.
            </label>
          ) : guest ? (
            <p className="text-sm">
              Este cadastro não emite ingresso nem confirma pagamento. Limite de{' '}
              {cat.max_extra_guests} extras por aluno.
            </p>
          ) : (
            <>
              <AcceptanceConditions terms={termsText} />
              <details className="rounded-lg border p-3 text-sm">
                <summary className="min-h-11 cursor-pointer font-medium">
                  Adicionar observação (opcional)
                </summary>
                <Textarea name="notes" maxLength={5000} className="mt-2" />
              </details>
              <Field label="Assinatura: nome completo do responsável" name="signature" />
              <label className="flex gap-3 text-sm">
                <input type="checkbox" name="responsible" value="1" required />
                Declaro ser responsável pelo aluno e confirmo os dados.
              </label>
            </>
          )}
          <LegalConsent action={action} image={!register && !guest} />
        </div>
      ),
    },
  ];
  const orderedSteps = contract
    ? [
        ...steps.filter((x: any) => x.title === 'Pacote de fotos'),
        ...steps.filter((x: any) => x.title !== 'Pacote de fotos'),
      ]
    : steps;
  return (
    <div
      className="space-y-5"
      onInput={(e: any) => {
        const f = e.target?.form;
        if (!f) return;
        const data: any = {};
        new FormData(f).forEach((v, k) => {
          data[k] = v;
        });
        setSummary(data);
      }}
      onChange={(e: any) => {
        const f = e.target?.form;
        if (!f) return;
        const data: any = {};
        new FormData(f).forEach((v, k) => {
          data[k] = v;
        });
        setSummary(data);
      }}
    >
      <PublicNotice catalog={cat} page={page} />
      {contractBlocked && (
        <div className="space-y-3 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm" role="alert">
          <p>
            <strong>
              {student.declined
                ? 'A autorização deste aluno foi recusada pelo responsável.'
                : 'Este aluno ainda não tem autorização do responsável.'}
            </strong>{' '}
            O pacote de fotos só pode ser contratado depois da autorização da participação.
          </p>
          <Button asChild>
            <a href={'autorizacao?season=' + season}>Autorizar participação primeiro</a>
          </Button>
        </div>
      )}
      {!register && !guest && !contract && student?.authorized && (
        <p className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm" role="status">
          Já recebemos a autorização deste aluno. Não precisa enviar de novo; para contratar fotos,
          use a página de contratação.
        </p>
      )}
      {preToken && pre && (
        <p className="rounded-xl border border-sky-200 bg-sky-50 p-4 text-sm">
          <strong>Já preenchemos com os dados da foto na escola.</strong> Confira nome, escola,
          turma e WhatsApp e complete o que faltar.
        </p>
      )}
      <PublicWizard
      draftKey={register ? 'public-student' : undefined}
      onRestore={(v: any) => {
        setSchool(v.school_id || '');
        setCls(v.class_id || '');
      }}
      steps={orderedSteps}
      busy={busy}
      error={error}
      submit={
        register
          ? 'Enviar inscrição'
          : guest
            ? 'Cadastrar convidados'
            : contract
              ? 'Contratar pacote'
              : 'Autorizar participação'
      }
      onSubmit={async (f) => {
        setBusy(true);
        setError('');
        try {
          if (!register && !student) throw Error('Pesquise e selecione o aluno nos resultados.');
          if (contractBlocked)
            throw Error(
              'Para contratar o pacote de fotos, primeiro o responsável precisa autorizar a participação do aluno. Use o botão “Autorizar participação primeiro” no topo desta página e depois volte aqui.',
            );
          if (!guest && (register || !effectiveReuseAddress)) await checkAddress(f);
          if (guest)
            f.set(
              'guests',
              JSON.stringify(
                guests.map((n) => ({
                  name: f.get('name-' + n),
                  whatsapp: f.get('whatsapp-' + n),
                })),
              ),
            );
          if (preToken) f.set('token', preToken);
          const result = await request(preToken ? 'pre_registration_complete' : action, f);
          if (register) {
            // Sucesso honesto: "já avisamos" só com a integração configurada
            // E a mensagem do responsável aceita/enfileirada para envio
            // automático. Sem provedor (ou mensagem pendente de
            // configuração/sem telefone), o aviso fica com a equipe — não
            // dizer que já foi enviado.
            const help = cat.public_config?.help_whatsapp || boot.content?.whatsapp || '',
              who = [result.guardian_name, result.guardian_whatsapp]
                .filter(Boolean)
                .join(' · '),
              provider =
                (result.whatsapp_provider_configured ??
                  cat.whatsapp_provider_configured ??
                  false) &&
                ['queued', 'sending', 'sent', 'delivered', 'read'].includes(
                  result.whatsapp_guardian_status || '',
                );
            if (preToken) result.from_pre = true;
            result.next_body = provider
              ? 'Já avisamos por você: o Se Ligue envia automaticamente a mensagem de autorização' +
                (who ? ` para ${who}` : ' para o responsável informado') +
                '. Você não precisa encaminhar nada — é só aguardar a autorização.'
              : 'Falta o responsável autorizar. A equipe enviará o aviso de autorização' +
                (who ? ` para ${who}` : ' para o responsável informado') +
                ' — ele ainda não foi enviado automaticamente. Para agilizar, você também pode ' +
                'compartilhar o link de autorização pelo botão abaixo; se não compartilhar, a ' +
                'equipe envia o aviso mesmo assim.' +
                (help
                  ? ` Se o número do responsável estiver errado, fale com a equipe pelo WhatsApp ${help}.`
                  : ' Se o número do responsável estiver errado, procure a equipe da formatura na escola.');
          }
          if (action === 'contract' && result.payment) {
            const pay = result.payment;
            result.next_body =
              `Contratação registrada — este envio ainda não é o pagamento. Entrada de ${money(pay.entry_amount)} e saldo de ${money(pay.balance)}` +
              (pay.balance_due
                ? `, com vencimento do saldo em ${formatBalanceDue(pay.balance_due)}`
                : '') +
              '. A equipe vai orientar como pagar e confirmar o recebimento; guarde o comprovante quando pagar.';
          }
          if (action === 'authorize') {
            const w = result.wristbands;
            const aviso =
              result.whatsapp_provider_configured &&
              ['queued', 'sending', 'sent', 'delivered', 'read'].includes(
                result.whatsapp_message_status || '',
              )
                ? 'Você também receberá o aviso pelo WhatsApp cadastrado.'
                : 'A equipe enviará o aviso pelo WhatsApp cadastrado.';
            result.next_body = w?.pickup_location
              ? `Pulseiras gratuitas liberadas. Retire em ${w.pickup_location}${w.pickup_hours ? ' · ' + w.pickup_hours : ''}${w.pickup_deadline ? ' · prazo: ' + formatPublicDate(w.pickup_deadline) : ''}. ${aviso}`
              : `Pulseiras gratuitas liberadas. ${aviso} É por ele que a equipe informa onde retirar.`;
          }
          onDone(result);
          return true;
        } catch (e: any) {
          setError(e.message);
        } finally {
          setBusy(false);
        }
      }}
      />
      {!register && !guest && !contract && <DeclineAuthorization student={student} />}
    </div>
  );
}
