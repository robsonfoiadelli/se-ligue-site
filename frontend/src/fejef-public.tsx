import { useDraftValues } from './components/form-draft';
import { EditablePublic } from './public-layout';
import { FejefConfirmation } from './fejef-confirmation';
import React, { useState } from 'react';
import { ArrowUpRight, BookOpen, BriefcaseBusiness, Mic, GraduationCap } from 'lucide-react';
import { boot, request } from './lib/api';
import { Button } from './components/ui/button';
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
import { PublicArt, Doodle } from './public-art';
const labels = { visitor: 'Visitante', volunteer: 'Voluntário' };
export function FejefPublic() {
  const c = boot.fejef.config,
    p = boot.fejef.policy,
    privacy = boot.page === 'privacidade-fejef',
    landing = boot.page === 'fejef';
  return privacy ? (
    <FejefPrivacy policy={p} />
  ) : landing ? (
    <EditablePublic>
      <section className="public-page-hero sl-journey-hero v5-scene-hero v5-scene-project">
        <div className="v5-scene-media" aria-hidden="true">
          <img src="assets/fejef/encontros.jpg" alt="" fetchPriority="high" />
        </div>
        <div className="v5-scene-shade" aria-hidden="true" />
        <div className="v5-scene-body">
          <span className="v5-scene-label">FEJEF · EDUCAÇÃO, ENCONTROS E OPORTUNIDADES</span>
          <h1>{c.title}</h1>
          <p>{c.intro}</p>
          <div className="hero-actions v5-scene-actions">
            <a className="site-button v5-action-lime" href="fejef-visitante.php">
              Quero visitar <ArrowUpRight aria-hidden="true" />
            </a>
            <a className="site-button v5-action-glass" href="fejef-voluntario.php">
              Quero ser voluntário
            </a>
          </div>
        </div>
      </section>
      <section className="sl-fejef-info" data-public-block="fejef-info">
        <div>
          <span className="site-eyebrow">QUANDO</span>
          <p>{c.date_label || 'Data a confirmar pela organização'}</p>
        </div>
        <div>
          <span className="site-eyebrow">ONDE</span>
          <p>{c.location || 'Local a confirmar pela organização'}</p>
        </div>
      </section>
      <section className="fejef-choices sl-fejef-choices">
        <article data-public-block="fejef-choice-0">
          <span className="site-eyebrow">PARA EXPLORAR</span>
          <h2>Visite a feira</h2>
          <p>
            Faça sua inscrição e acompanhe as orientações. Você escolhe se deseja receber contatos
            das instituições parceiras.
          </p>
          <p className="sl-journey-prepare">
            Tenha seu contato, endereço e escola em mãos. Compartilhar seus dados com parceiros é
            uma escolha sua.
          </p>
          <Button asChild>
            <a href="fejef-visitante.php">
              Inscrição de visitante <ArrowUpRight />
            </a>
          </Button>
        </article>
        <article data-public-block="fejef-choice-1">
          <span className="site-eyebrow">PARA FAZER ACONTECER</span>
          <h2>Seja voluntário</h2>
          <p>
            Escolha uma área para ajudar na feira e informe seu tamanho de camiseta. A equipe
            entrará em contato com as orientações.
          </p>
          <p className="sl-journey-prepare">
            Além do cadastro, escolha a área de atuação e o tamanho da camiseta. A equipe confirmará
            sua participação.
          </p>
          <Button asChild>
            <a href="fejef-voluntario.php">
              Candidatura de voluntário <ArrowUpRight />
            </a>
          </Button>
        </article>
      </section>
      <details className="sl-journey-details" data-public-block="public-overview">
        <summary>Conheça a feira e as oportunidades</summary>
        <h2>Sobre a FEJEF</h2>
        <p>{c.about}</p>
        <section className="public-steps space-y-6">
          <h2>O que você pode descobrir por aqui</h2>
          <div className="fejef-opportunities">
            {[
              {
                Icon: BookOpen,
                title: 'Formação e bolsas',
                body: 'Explore cursos e conheça possibilidades de bolsas com instituições de ensino.',
              },
              {
                Icon: Mic,
                title: 'Ideias que inspiram',
                body: 'Palestras e conversas para ampliar suas perspectivas sobre o futuro.',
              },
              {
                Icon: BriefcaseBusiness,
                title: 'Profissões e mercado',
                body: 'Aproxime-se de empresas, empreendedores e novos caminhos profissionais.',
              },
              {
                Icon: GraduationCap,
                title: 'Instituições de ensino',
                body: 'Converse sobre faculdades, cursos profissionalizantes e escolas de idiomas.',
              },
            ].map(({ Icon, title, body }, i) => (
              <article
                data-public-block={'fejef-opportunity-' + i}
                className="public-step"
                key={title}
              >
                <Icon className="mb-5 h-8 w-8 text-sky-700" aria-hidden />
                <h3>{title}</h3>
                <p className="mt-3 text-sm text-muted-foreground">{body}</p>
              </article>
            ))}
          </div>
        </section>
        <section className="fejef-photo">
          <img
            src="assets/fejef/encontros.jpg"
            loading="lazy"
            alt="Encontros e atividades em uma edição anterior da FEJEF"
          />
          <div>
            <span className="site-eyebrow">HISTÓRIAS QUE SE ENCONTRAM</span>
            <h2>Venha descobrir o seu próximo passo.</h2>
            <p>
              A programação e as oportunidades de cada edição serão informadas pela organização. A
              inscrição de voluntário é uma candidatura e depende de confirmação da equipe.
            </p>
          </div>
        </section>
      </details>
      <p className="text-center text-sm">
        <a className="underline" href="privacidade-fejef.php">
          Como cuidamos dos seus dados na FEJEF
        </a>
      </p>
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
      {p.partners.length ? (
        <ul className="list-disc space-y-2 pl-6">
          {p.partners.map((n: string) => (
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
              {state.data.schools.map((n: string) => (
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
                  {c.areas.map((n: string) => (
                    <option key={n}>{n}</option>
                  ))}
                </SelectField>
                <SelectField label="Tamanho da camiseta" name="shirt" required>
                  <option value="">Selecione</option>
                  {c.sizes.map((n: string) => (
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
              {c.partners.length ? (
                <>
                  <ul className="list-disc space-y-2 pl-5 text-sm">
                    {c.partners.map((n: string) => (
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
      <EditablePublic extras={false}>
        <section className="public-page-hero native-reveal">
          <div className="space-y-5">
            <p className="site-eyebrow">FEJEF · {c.year}</p>
            <h1>
              {volunteer
                ? 'Faça parte de quem faz acontecer.'
                : 'Seu próximo caminho pode começar aqui.'}
            </h1>
            <p>
              {volunteer
                ? 'Inscreva-se para ajudar na feira. Conte um pouco sobre você e como gostaria de participar.'
                : 'Cadastre sua visita à feira e descubra novas possibilidades de formação.'}
            </p>
            <Button asChild>
              <a href="#formulario">
                {volunteer ? 'Quero ser voluntário' : 'Quero visitar a feira'}
              </a>
            </Button>
            <a className="site-text-link ml-4" href="fejef.php">
              Conhecer a FEJEF
            </a>
          </div>
          <div className="public-page-art">
            <PublicArt kind={volunteer ? 'familia' : 'celebrate'} />
            <Doodle />
          </div>
        </section>
      </EditablePublic>
      <section id="formulario" className="public-form space-y-5">
        <h2>{volunteer ? 'Candidatura de voluntário' : 'Inscrição de visitante'}</h2>
        <p className="text-sm">
          Edição {c.year} · E-mail opcional. Endereço completo obrigatório; o CEP é opcional.
        </p>
        <a className="site-text-link" href="privacidade-fejef.php" target="_blank" rel="noopener">
          Conheça a política de privacidade da FEJEF ↗
        </a>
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
      <EditablePublic>{null}</EditablePublic>
      {done && <FejefConfirmation result={done} kind={kind} onClose={() => setDone(null)} />}
    </>
  );
}
