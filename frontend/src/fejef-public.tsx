import { useDraftValues } from './components/form-draft';
import { ActionLink, EditablePublic, PublicBreadcrumb, SceneHero, TextLink } from './public-layout';
import { FejefConfirmation } from './fejef-confirmation';
import React, { useState } from 'react';
import { ArrowUpRight, CalendarDays, Compass, MapPin, Users } from 'lucide-react';
import { boot, request } from './lib/api';
import {
  Field,
  PhoneField,
  SelectField,
  ErrorBox,
  Modal,
  useQuery,
  Busy,
} from './components/shared';
import { Address, checkAddress } from './components/address';
import { PublicWizard } from './public-forms';
const labels = { visitor: 'Visitante', volunteer: 'Voluntário' };
export function FejefPublic() {
  const c = boot.fejef.config,
    p = boot.fejef.policy,
    privacy = boot.page === 'privacidade-fejef',
    landing = boot.page === 'fejef';
  return privacy ? (
    <>
      <PublicBreadcrumb back="fejef" backLabel="Voltar para FEJEF" current="Privacidade FEJEF" />
      <SceneHero
        variant="compact"
        title="Privacidade FEJEF"
        label={<><Compass size={17} aria-hidden="true" /> FEJEF</>}
      />
      <div className="shell legal-content">
        <FejefPrivacy policy={p} />
      </div>
    </>
  ) : landing ? (
    <EditablePublic>
      <div className="public-page-hero">
        <SceneHero
          title="O futuro começa com um encontro."
          description={c.intro}
          image="assets/fejef/galeria-1.jpg"
          imageAlt="Estudantes explorando os estandes da FEJEF"
          label="FEJEF • Feira do Estudante"
        >
          <ActionLink href="fejef-visitante" kind="lime">Quero visitar</ActionLink>
          <ActionLink href="fejef-voluntario" kind="glass">Quero ser voluntário</ActionLink>
        </SceneHero>
      </div>
      <div className="shell event-info" data-public-block="fejef-info">
        <div>
          <CalendarDays aria-hidden="true" />
          <span><b>Quando</b>{c.date_label || 'Data a confirmar pela organização'}</span>
        </div>
        <div>
          <MapPin aria-hidden="true" />
          <span><b>Onde</b>{c.location || 'Local a confirmar pela organização'}</span>
        </div>
      </div>
      <section className="shell section">
        <div className="section-head"><h2>Faça parte da feira</h2></div>
        <div className="roles">
          <a href="fejef-visitante" className="role-card role-0" data-public-block="fejef-choice-0">
            <div className="role-icon"><Compass size={32} aria-hidden="true" /></div>
            <div>
              <h3>Visite a feira</h3>
              <p>Conheça instituições, cursos e profissões. Descubra novas possibilidades.</p>
            </div>
            <span className="circle-arrow"><ArrowUpRight aria-hidden="true" /></span>
          </a>
          <a href="fejef-voluntario" className="role-card role-1" data-public-block="fejef-choice-1">
            <div className="role-icon"><Users size={32} aria-hidden="true" /></div>
            <div>
              <h3>Seja voluntário</h3>
              <p>Escolha uma área para ajudar a fazer a feira acontecer.</p>
            </div>
            <span className="circle-arrow"><ArrowUpRight aria-hidden="true" /></span>
          </a>
        </div>
      </section>
      <section className="shell section graduation-info" data-public-block="public-overview">
        <div>
          <h2>Conheça a FEJEF</h2>
          <p>{c.about}</p>
          <p>
            <TextLink href="privacidade-fejef">Como cuidamos dos seus dados na FEJEF</TextLink>
          </p>
        </div>
        <img src="assets/fejef/encontros.jpg" alt="Estudantes visitando a feira" loading="lazy" />
      </section>
      <section className="shell section">
        <div className="section-head"><h2>Encontros que abrem caminhos</h2></div>
        <div className="gallery-grid" data-gallery-count="5">
          {[1, 2, 3, 4, 5].map((n) => (
            <figure key={n} className={'gallery-photo g' + (n - 1)}>
              <img src={'assets/fejef/galeria-' + n + '.jpg'} alt="Participantes da FEJEF" loading="lazy" />
            </figure>
          ))}
        </div>
      </section>
    </EditablePublic>
  ) : (
    <FejefForm />
  );
}
export function FejefPrivacy({ policy: p = boot.fejef.policy }: any) {
  return (
    <article className="public-document mx-auto max-w-4xl space-y-5">
      <p className="site-eyebrow">FEJEF · TRANSPARÊNCIA E ESCOLHA</p>
      <h1>Seus dados, suas escolhas.</h1>
      <p>
        Esta política é específica para inscrições de visitantes e candidaturas de voluntários da
        FEJEF. Ela complementa a{' '}
        <a className="underline" href="privacidade.php">
          política geral do site
        </a>
        .
      </p>
      <h2>Quem cuida dos dados</h2>
      <p>
        {p.controller ||
          'A organização está preparando a identificação do responsável pelo tratamento. Os formulários permanecem fechados até essa configuração.'}
      </p>
      <h2>O que coletamos e para quê</h2>
      <p>
        Nome, telefone, Instagram, e-mail opcional, escola e endereço completo servem ao cadastro e
        à organização da participação. Voluntários informam também camiseta e área de atuação para a
        logística. Não perguntamos a idade no formulário. Não solicitamos CPF nem data completa de
        nascimento.
      </p>
      <h2>Contato de instituições parceiras é opcional</h2>
      <p>
        A inscrição de visitante funciona mesmo sem autorizar esse contato. Quando autorizado,
        somente nome, telefone, Instagram, e-mail informado, escola e cidade poderão ser entregues
        às instituições identificadas abaixo para informações sobre cursos, bolsas e formação. Rua,
        número, bairro, camiseta, área de atuação e dados do responsável não fazem parte dessa
        exportação. Não autorizamos venda ou repasse para outras finalidades.
      </p>
      {(p.partners || []).length ? (
        <ul className="list-disc space-y-2 pl-6">
          {(p.partners || []).map((n: string) => (
            <li key={n}>{n}</li>
          ))}
        </ul>
      ) : (
        <p>
          Nenhuma instituição foi habilitada para receber contatos nesta edição. A opção de
          compartilhamento fica indisponível.
        </p>
      )}
      <h2>Participantes menores de idade</h2>
      <p>
        A organização deve orientar a participação e conferir a autorização do responsável quando
        necessária. O formulário não identifica a idade do participante. O compartilhamento de dados
        de menores fica bloqueado até a equipe conferir a autorização do responsável. A organização
        deve avaliar o melhor interesse do participante em cada caso.
      </p>
      <h2>Por quanto tempo guardamos</h2>
      <p>
        {p.retention ||
          'O prazo de retenção será informado pela organização antes da abertura das inscrições.'}
      </p>
      <h2>Acesso, correção, exclusão e revogação</h2>
      <p>
        Você ou seu responsável pode solicitar acesso, correção, exclusão e revogação do contato de
        parceiros pelo canal abaixo, informando a edição e os dados necessários para localizar o
        cadastro. Revogar não impede participar da feira. A organização bloqueia novas exportações e
        deve comunicar a revogação aos destinatários anteriores; arquivos já recebidos por parceiros
        exigem tratamento junto a essas instituições. Obrigações legais e cópias de segurança seguem
        os prazos informados pela organização.
      </p>
      {p.privacy_email && (
        <a className="site-text-link" href={'mailto:' + p.privacy_email}>
          Falar sobre meus dados: {p.privacy_email}
        </a>
      )}
      <h2>Segurança e registro da escolha</h2>
      <p>
        Os cadastros ficam restritos à administração. Guardamos a versão desta política, a data, a
        edição e as escolhas do formulário. Exportações para parceiros exigem seleção da instituição
        e ficam registradas para a equipe. A confirmação de cadastro não é ingresso, garantia de
        bolsa ou confirmação de seleção para voluntariado.
      </p>
      {p.extra && (
        <>
          <h2>Informações adicionais da organização</h2>
          <p className="whitespace-pre-wrap">{p.extra}</p>
        </>
      )}
      <p className="break-all text-xs text-muted-foreground">Versão desta política: {p.version}</p>
      <a className="site-text-link" href="fejef.php">
        Voltar à FEJEF <ArrowUpRight />
      </a>
    </article>
  );
}
export function FejefForm() {
  const kind = boot.page === 'fejef-voluntario' ? 'volunteer' : 'visitor',
    volunteer = kind === 'volunteer',
    state = useQuery('fejef_catalog'),
    [schoolChoice, setSchoolChoice] = useState(''),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [done, setDone] = useState<any>(null),
    [generation, setGeneration] = useState(0),
    [key, setKey] = useState(() => crypto.randomUUID());
  if (state.loading) return <Busy />;
  if (state.error) return <ErrorBox message={state.error} />;
  const { config: c, revision, ready } = state.data,
    open = ready && c[volunteer ? 'volunteers_open' : 'visitors_open'];
  const steps = [
    {
      title: 'Seus dados',
      body: (
        <>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Nome completo" name="name" autoComplete="name" />
            <PhoneField label="Telefone / WhatsApp" name="phone" />
            <Field label="Instagram" name="instagram" placeholder="seu.usuario" maxLength={31} />
            <Field label="E-mail" name="email" type="email" autoComplete="email" required={false} />
            <SelectField
              label="Escola / instituição de ensino"
              name="school_choice"
              required
              value={schoolChoice}
              onChange={(e: any) => setSchoolChoice(e.target.value)}
            >
              <option value="">Selecione sua escola</option>
              {(state.data.schools || []).map((n: string) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
              <option value="__other__">Outra · minha escola não está na lista</option>
            </SelectField>
            {schoolChoice === '__other__' && (
              <Field
                label="Nome da escola / instituição"
                name="school_other"
                maxLength={180}
                autoComplete="organization"
              />
            )}
          </div>
        </>
      ),
    },
    { title: 'Endereço', body: <Address /> },
    ...(volunteer
      ? [
          {
            title: 'Como quer ajudar',
            body: (
              <div className="grid gap-4 sm:grid-cols-2">
                <SelectField label="Área de atuação desejada" name="area" required>
                  <option value="">Selecione</option>
                  {(c.areas || []).map((n: string) => (
                    <option key={n}>{n}</option>
                  ))}
                </SelectField>
                <SelectField label="Tamanho da camiseta" name="shirt" required>
                  <option value="">Selecione</option>
                  {(c.sizes || []).map((n: string) => (
                    <option key={n}>{n}</option>
                  ))}
                </SelectField>
                <p className="col-span-full text-sm text-muted-foreground">
                  A preferência será avaliada pela equipe. A candidatura não garante uma vaga nem
                  uma área específica.
                </p>
              </div>
            ),
          },
        ]
      : []),
    {
      title: 'Privacidade e envio',
      body: (
        <div className="space-y-5">
          <input type="hidden" name="kind" value={kind} />
          <input type="hidden" name="policy_version" value={revision} />
          <input type="hidden" name="request_key" value={key} />
          <div hidden aria-hidden>
            <input name="website" tabIndex={-1} autoComplete="off" />
          </div>
          <p className="text-sm">
            Responsável pelo tratamento: {c.controller}. Dúvidas e solicitações: {c.privacy_email}.
          </p>
          <label className="flex gap-3 text-sm">
            <input type="checkbox" name="privacy_ack" value="1" required />
            Li a política da FEJEF e estou ciente do uso dos dados para organizar a participação na
            feira.
          </label>
          <a className="site-text-link" href="privacidade-fejef.php" target="_blank" rel="noopener">
            Ler a política completa da FEJEF <ArrowUpRight />
          </a>
          {!volunteer && (
            <aside className="space-y-4 rounded-xl border bg-sky-50 p-5">
              <h3 className="font-semibold">Quer conhecer oportunidades dos parceiros?</h3>
              <p className="text-sm">
                Esta escolha é opcional e não impede sua inscrição. Somente nome, telefone,
                Instagram, e-mail informado, escola e cidade serão disponibilizados para contato
                sobre cursos, bolsas e formação.
              </p>
              {(c.partners || []).length ? (
                <>
                  <ul className="list-disc space-y-2 pl-5 text-sm">
                    {(c.partners || []).map((n: string) => (
                      <li key={n}>{n}</li>
                    ))}
                  </ul>
                  <label className="flex gap-3 text-sm">
                    <input type="checkbox" name="share_consent" value="1" />
                    Autorizo o compartilhamento desses dados com as instituições acima para receber
                    contatos sobre oportunidades educacionais. Posso revogar pelo canal de
                    privacidade.
                  </label>
                </>
              ) : (
                <p className="text-sm">
                  Nenhuma instituição está habilitada para receber contatos nesta edição.
                </p>
              )}
            </aside>
          )}
          <p className="whitespace-pre-wrap text-xs text-muted-foreground">
            Retenção dos dados: {c.retention}
          </p>
        </div>
      ),
    },
  ];
  return (
    <>
      <PublicBreadcrumb
        back="fejef"
        backLabel="Voltar para FEJEF"
        current={volunteer ? 'Inscrição de voluntário' : 'Inscrição de visitante'}
      />
      <SceneHero
        variant="compact"
        title={volunteer ? 'Inscrição de voluntário' : 'Inscrição de visitante'}
        description={c.intro}
        image="assets/fejef/galeria-4.jpg"
        label={<><Compass size={17} aria-hidden="true" /> FEJEF</>}
      />
      <section className="shell v2-form-layout">
        <div className="journey-main">
          <section id="formulario" className="public-form">
        {open ? (
          <PublicWizard
            key={generation}
            draftKey={'fejef:' + c.year + ':' + kind}
            onRestore={(v: any) => setSchoolChoice(v.school_choice || '')}
            steps={steps}
            busy={busy}
            error={error}
            submit="Enviar inscrição"
            onSubmit={async (f: FormData) => {
              setBusy(true);
              setError('');
              try {
                await checkAddress(f);
                const r = await request('fejef_submit', f);
                setDone(r);
                setGeneration((v) => v + 1);
                setKey(crypto.randomUUID());
                setSchoolChoice('');
                return true;
              } catch (e: any) {
                setError(e.message);
              } finally {
                setBusy(false);
              }
            }}
          />
        ) : (
          <p role="status" className="rounded-xl bg-sky-50 p-5">
            As inscrições desta modalidade estão fechadas no momento. {c.date_label}
          </p>
        )}
          </section>
        </div>
        <aside className="v2-form-help" aria-label="Como funciona">
          <div className="prepare">
            <b>Antes de começar</b>
            <p>
              Edição {c.year} · E-mail opcional. Endereço completo obrigatório; o CEP é opcional.
            </p>
            <p>
              <a className="text-link" href="privacidade-fejef" target="_blank" rel="noopener">
                Conheça a política de privacidade da FEJEF
              </a>
            </p>
          </div>
          <div className="journey-guide">
            <h2>Como funciona</h2>
            {steps.map((step: any, i: number) => (
              <div key={i}>
                <span>{i + 1}</span>
                <div><b>{step.title}</b></div>
              </div>
            ))}
          </div>
          <div className="v2-help-foot">
            <p>
              Precisa de ajuda?
              <br />
              <TextLink href="fejef">Volte para as informações do projeto</TextLink>
            </p>
          </div>
        </aside>
      </section>
      {done && <FejefConfirmation result={done} kind={kind} onClose={() => setDone(null)} />}
    </>
  );
}
