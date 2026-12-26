import React, { useState } from 'react';
import { boot, request, money } from '../lib/api';
import { useQuery, ErrorBox } from './shared';
import { Button } from './ui/button';
export function HelpLink() {
  const h = boot.experience?.help || {};
  const digits = String(h.whatsapp || '').replace(/\D/g, '');
  return digits ? (
    <a
      className="site-text-link"
      href={'https://wa.me/' + (digits.length <= 11 ? '55' : '') + digits}
      target="_blank"
      rel="noopener"
    >
      Pedir ajuda pelo WhatsApp
    </a>
  ) : h.email ? (
    <a href={'mailto:' + h.email}>Pedir ajuda por e-mail</a>
  ) : null;
}
export function PublicHelp() {
  const h = boot.experience?.help || {},
    d = String(h.whatsapp || '').replace(/\D/g, '');
  return (
    <>
      <div className="sl-public-contact">
        {h.telephone && <a href={'tel:' + h.telephone.replace(/[^+\d]/g, '')}>{h.telephone}</a>}
        {h.email && <a href={'mailto:' + h.email}>{h.email}</a>}
      </div>
      {d && (
        <a
          className="sl-help-float"
          href={'https://wa.me/' + (d.length <= 11 ? '55' : '') + d}
          target="_blank"
          rel="noopener"
        >
          Ajuda no WhatsApp
        </a>
      )}
    </>
  );
}
export function SeasonBanner() {
  const e = boot.experience;
  if (!e) return null;
  return (
    <section className="sl-season-banner" aria-label="Inscrições da temporada">
      <div>
        <strong>Formaturas {e.season}</strong>
        <p>
          {e.gates.registration
            ? `Inscrições abertas${e.info.deadline ? ' até ' + e.info.deadline : ''}`
            : e.info.opening
              ? 'Inscrições em breve · ' + e.info.opening
              : 'Inscrições em breve. Aguarde as orientações da organização.'}
        </p>
      </div>
      <div>
        {e.gates.registration ? (
          <a className="site-button" href={'inscricao?season=' + e.season}>
            Inscrever aluno
          </a>
        ) : (
          <a className="site-button" href={'formatura?season=' + e.season}>
            Ver informações
          </a>
        )}
        {e.gates.authorization && (
          <a className="site-text-link" href={'autorizacao?season=' + e.season}>
            Sou responsável
          </a>
        )}
      </div>
    </section>
  );
}
export function SeasonInfo() {
  const e = boot.experience;
  if (!e) return null;
  return (
    <section className="sl-season-info">
      <p className="sl-season-year">Temporada {e.season}</p>
      <dl>
        {[
          ['date', 'QUANDO'],
          ['location', 'ONDE'],
          ['deadline', 'PRAZO'],
          ['cost', 'CUSTO'],
          ['clothing', 'ROUPA / BECA'],
          ['guest_limit', 'CONVIDADOS'],
        ].map(([key, label]) => (
          <div key={key}>
            <dt>{label}</dt>
            <dd>{e.info[key] || 'A confirmar pela organização'}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
export function CommonFAQ() {
  const i = boot.experience?.info || {};
  return (
    <section className="public-faq">
      <h2>Dúvidas sobre a formatura</h2>
      {[
        ['Qual é o prazo?', i.deadline],
        ['Onde e quando será?', [i.date, i.location].filter(Boolean).join(' · ')],
        ['Qual roupa ou beca devo usar?', i.clothing],
        ['Quantos convidados posso levar?', i.guest_limit],
        ['A inscrição tem custo?', i.cost],
        [
          'Minha escola não aparece. O que faço?',
          'Confira o nome e a turma. Não escolha outra escola: peça orientação à organização.',
        ],
      ].map(([q, a]) => (
        <details key={q}>
          <summary>{q}</summary>
          <p>{a || 'Essa informação será confirmada pela organização.'}</p>
        </details>
      ))}
      <HelpLink />
    </section>
  );
}
export function PhotoReference() {
  const e = boot.experience;
  if (!e) return null;
  return (
    <section className="sl-photo-reference">
      <h2>Contratação antecipada de fotos · {e.season}</h2>
      <p>
        Esta página serve para contratar o pacote antes da entrega. Não é uma galeria para procurar
        fotos prontas.
      </p>
      {!e.gates.photos && (
        <p role="status">
          Contratação fechada.{' '}
          {e.info.photos_opening || 'A abertura será informada pela organização.'}
        </p>
      )}
      {e.packages.length ? (
        <>
          <p>
            Valores de referência da temporada {e.season}, sujeitos a atualização. A exibição não
            libera contratação.
          </p>
          <div className="sl-reference-packages">
            {e.packages.map((p) => (
              <article key={p.id}>
                <h3>{p.name}</h3>
                <p>{p.description}</p>
                <strong>
                  {p.price !== null &&
                  p.price !== undefined &&
                  p.price !== '' &&
                  Number.isFinite(Number(p.price))
                    ? money(p.price)
                    : 'Valor a confirmar'}
                </strong>
              </article>
            ))}
          </div>
        </>
      ) : (
        <p>Pacotes e valores em breve.</p>
      )}
      <dl>
        {[
          ['photo_payment', 'Pagamento'],
          ['photo_delivery', 'Entrega'],
          ['photo_deadline', 'Prazo'],
        ].map(([k, l]) => (
          <div key={k}>
            <dt>{l}</dt>
            <dd>{e.info[k] || 'A confirmar pela organização'}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
export function ExperienceEditor({ notify }: any) {
  const state = useQuery('public_experience_get'),
    [draft, setDraft] = useState<any>(null),
    [revision, setRevision] = useState(''),
    [error, setError] = useState('');
  const d = draft || state.data;
  if (!d?.fields) return state.error ? <ErrorBox message={state.error} /> : null;
  const edit = (group, key, value) => {
    setDraft({ ...d, [group]: { ...d[group], [key]: value } });
  };
  return (
    <section className="space-y-4 rounded-xl border p-5">
      <h2 className="text-lg font-semibold">Informações públicas · temporada {d.season}</h2>
      <p className="text-sm">
        Campos vazios aparecem como “a confirmar”. Contatos de ajuda são únicos para todo o site.
        Salvar não abre formulários. A temporada pública abaixo define o ano exibido por padrão para
        visitantes.
      </p>
      <label className="block text-sm">
        Temporada pública padrão
        <select
          className="mt-1 block min-h-11 w-full rounded border p-2"
          value={d.public_season || ''}
          onChange={(e) => setDraft({ ...d, public_season: e.target.value })}
        >
          <option value="">Usar o ano atual</option>
          {d.seasons.map((y) => (
            <option key={y} value={y}>
              {y}
            </option>
          ))}
        </select>
      </label>
      {error && <ErrorBox message={error} />}
      <div className="grid gap-4 sm:grid-cols-2">
        {Object.entries(d.fields).map(([key, label]) => (
          <label key={key} className="text-sm">
            {String(label)}
            {key === 'calendar_event' ? (
              <select
                className="mt-1 block min-h-11 w-full rounded border p-2"
                value={d.info[key] || ''}
                onChange={(e) => edit('info', key, e.target.value)}
              >
                <option value="">Não vincular ao calendário</option>
                {d.calendar.map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.title}
                  </option>
                ))}
              </select>
            ) : (
              <input
                className="mt-1 block w-full rounded border p-2"
                value={d.info[key] || ''}
                placeholder="TODO: informar"
                type={key === 'guest_limit' ? 'number' : 'text'}
                min={key === 'guest_limit' ? 1 : undefined}
                onChange={(e) => edit('info', key, e.target.value)}
              />
            )}
          </label>
        ))}
        {[
          ['whatsapp', 'WhatsApp de ajuda'],
          ['email', 'E-mail de ajuda'],
          ['telephone', 'Telefone de ajuda'],
        ].map(([key, label]) => (
          <label key={key} className="text-sm">
            {label}
            <input
              className="mt-1 block w-full rounded border p-2"
              value={d.help[key] || ''}
              placeholder="TODO: informar"
              onChange={(e) => edit('help', key, e.target.value)}
            />
          </label>
        ))}
      </div>
      <Button
        onClick={async () => {
          try {
            const r = await request('public_experience_save', {
              revision: revision || d.revision,
              data: JSON.stringify(d),
            });
            setRevision(r.revision);
            notify(r.message);
          } catch (e: any) {
            setError(e.message);
          }
        }}
      >
        Salvar informações públicas
      </Button>
    </section>
  );
}
