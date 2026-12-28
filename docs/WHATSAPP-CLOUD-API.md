# WhatsApp Cloud API (Meta oficial) — Se Ligue / Forma Se Ligue

Integração direta com a **WhatsApp Cloud API da Meta**, sem intermediário
(BSP). A fila de mensagens que já existia no painel continua sendo a fonte
única: pré-cadastro pela plaquinha, confirmação da inscrição, pedido de
autorização ao responsável, confirmação da autorização e retirada das
pulseiras. Com a integração configurada no servidor, o sistema envia a fila
sozinho pelos templates aprovados na Meta; **sem configuração, nada muda** —
as mensagens ficam guardadas na fila e nenhuma tela promete envio.

> Estado em 28/12/2026: código pronto e testado com a Graph API simulada
> (mock). **Nenhuma mensagem real foi enviada.** Ainda faltam, fora do
> código: número dedicado, conta na Meta, cartão/forma de pagamento,
> templates aprovados e endereço público final do site.

## Como funciona

- `server/whatsapp-cloud.mjs` — cliente da Graph API, templates, processador
  da fila, webhook, opt-out e limite diário.
- O servidor processa a fila a cada 20 segundos quando a integração está
  configurada (e uma vez ao subir). Alternativa/complemento para cron da
  hospedagem: `npm run whatsapp:run`.
- Painel → Comunicações da formatura: estado da integração (ids mascarados),
  limite diário e fila represada, botão **Testar conexão com a Meta** (lê os
  dados do número, **não envia mensagem**), botão **Enviar fila agora**,
  lista dos templates e a fila com status real
  (aguardando → enviando → aceita pela Meta → entregue → lida, ou falha com
  motivo legível).
- A home da formatura mostra os mesmos contadores e alerta de fila
  represada pelo limite diário.
- Tela de sucesso do aluno só diz “Já avisamos por você” com a integração
  configurada **e** a mensagem do responsável aceita/enfileirada para envio
  automático. Sem isso, o texto honesto continua: a equipe enviará o aviso.

### Segurança da fila (idempotência, retry, limite, opt-out)

- Só linhas `queued` são reivindicadas (viram `sending` dentro da transação);
  mensagem já aceita pela Meta nunca é reenviada. Reivindicação presa por
  mais de 10 minutos (processo caiu) volta para a fila.
- Erro transitório (limite de taxa, instabilidade, rede): volta para a fila
  com espera crescente (1 min, 2 min, 4 min… até 1 h), no máximo 5
  tentativas. Erro permanente (número sem WhatsApp, template inexistente,
  token inválido…): para e mostra o motivo em português no painel.
- **Limite de contatos únicos em 24h**: conta nova/sem verificação de
  negócio começa em **250 contatos únicos por janela móvel de 24h**. O
  processador conta quem já recebeu na janela; contato novo acima do limite
  fica **represado** (`hold_reason: daily_unique_limit`), sinalizado no
  painel e na home, e sai sozinho quando a janela abrir — na ordem da fila.
  Quem já recebeu na janela não consome vaga nova. Quando a Meta subir o
  nível da conta (1.000 → 10.000 → …), ajuste `WHATSAPP_DAILY_UNIQUE_LIMIT`.
- **Opt-out**: se a pessoa responder **PARAR** (ou SAIR/STOP/CANCELAR/
  REMOVER/DESCADASTRAR), o webhook registra o pedido, cancela o que estiver
  na fila para aquele número e nada mais é enviado para ele. Responder
  **VOLTAR** desfaz.
- Credenciais só em variáveis de ambiente do servidor. O painel nunca mostra
  token/segredo (só ids mascarados) e os logs não carregam telefone, nome
  nem corpo de mensagem.

## Variáveis de ambiente (só no `.env` do servidor)

| Variável | Obrigatória p/ enviar | O que é |
| --- | --- | --- |
| `WHATSAPP_ACCESS_TOKEN` | Sim | Token permanente do usuário do sistema (Meta for Developers). Nunca no código/chat/painel. |
| `WHATSAPP_PHONE_NUMBER_ID` | Sim | ID do número na Cloud API (não é o número em si). |
| `WHATSAPP_WABA_ID` | Recomendada | ID da conta do WhatsApp Business (WABA). Usado na conferência de conexão. |
| `WHATSAPP_API_VERSION` | Não | Versão da Graph API. Padrão `v21.0`. |
| `WHATSAPP_WEBHOOK_VERIFY_TOKEN` | P/ webhook | Senha inventada por você e repetida na configuração do webhook na Meta. |
| `WHATSAPP_APP_SECRET` | P/ webhook | Segredo do aplicativo na Meta; confere a assinatura `X-Hub-Signature-256` de cada aviso. |
| `WHATSAPP_DAILY_UNIQUE_LIMIT` | Não | Contatos únicos/24h do nível da conta. Padrão `250`. |

Sem `WHATSAPP_ACCESS_TOKEN` + `WHATSAPP_PHONE_NUMBER_ID`: integração pausada,
fila guardada, comportamento anterior preservado.

## Templates para cadastrar/aprovar na Meta

Categoria **Utilidade (UTILITY)**, idioma **Português (BR) — `pt_BR`**,
nomes exatos abaixo. Os parâmetros `{{1}}`, `{{2}}`… são preenchidos pelo
sistema na ordem indicada. Nos templates com botão, o botão é de **URL
dinâmica**: cadastre a URL como `<endereço público do site>/{{1}}` (ex.:
`https://seusite.com.br/{{1}}`) e o sistema manda o caminho da página
(ex.: `inscricao?season=2027&pre=TOKEN`) como sufixo.

> O texto que a família recebe é o do template aprovado na Meta. Os modelos
> editáveis no painel são a prévia guardada na fila — editar lá **não** muda
> o template na Meta. Para mudar o texto enviado, aprove um template novo
> (ou uma nova versão) e ajuste `WHATSAPP_TEMPLATES` no código.

### 1. `forma_pre_cadastro_aluno` — pré-cadastro, número do aluno

Parâmetros: `{{1}}` aluno · `{{2}}` escola · `{{3}}` turma.
Botão URL: **Completar cadastro**.

> Olá, {{1}}! Aqui é da Forma Se Ligue. Fizemos a sua foto na escola
> ({{2}} · {{3}}) e esse já foi o seu pré-cadastro na formatura, que é
> gratuita. Toque no botão para completar o seu cadastro.

### 2. `forma_pre_cadastro_responsavel` — pré-cadastro, número do responsável

Parâmetros: `{{1}}` aluno · `{{2}}` escola · `{{3}}` turma.
Botão URL: **Completar cadastro**.

> Olá! Aqui é da Forma Se Ligue, sobre a formatura de {{1}} ({{2}} · {{3}}),
> que é gratuita. Fizemos a foto dele(a) na escola e esse já foi o
> pré-cadastro. Toque no botão para completar o cadastro ou encaminhe o link
> para o aluno.

### 3. `forma_cadastro_concluido` — confirmação da inscrição do aluno

Parâmetros: `{{1}}` aluno. Sem botão.

> Pronto, {{1}}! Aqui é da Forma Se Ligue: seu cadastro na formatura foi
> concluído. Agora falta só o seu responsável autorizar a sua participação.
> A gente avisa ele(a) por aqui também, você não precisa encaminhar nada.

### 4. `forma_autorizacao_responsavel` — pedido de autorização ao responsável

Parâmetros: `{{1}}` responsável · `{{2}}` aluno · `{{3}}` escola ·
`{{4}}` turma. Botão URL: **Autorizar participação**.

> Olá, {{1}}! Aqui é da Forma Se Ligue. {{2}} ({{3}} · {{4}}) fez a
> inscrição na formatura, que é gratuita. Para validar a inscrição, toque no
> botão e preencha a autorização.

### 5. `forma_autorizacao_confirmada` — confirmação da autorização

Parâmetros: `{{1}}` responsável · `{{2}}` aluno. Sem botão.

> Autorização confirmada, {{1}}! Aqui é da Forma Se Ligue: a participação de
> {{2}} na formatura está validada. Em breve avisamos por aqui sobre a
> retirada das pulseiras gratuitas.

### 6. `forma_retirada_pulseiras` — retirada das pulseiras

Parâmetros: `{{1}}` responsável · `{{2}}` aluno · `{{3}}` escola ·
`{{4}}` turma · `{{5}}` local de retirada · `{{6}}` horário ·
`{{7}}` prazo (formatado, ex.: 20/12/2027 às 18h). Sem botão.

> Olá, {{1}}! Aqui é da Forma Se Ligue. A autorização de {{2}} ({{3}} ·
> {{4}}) foi confirmada e as pulseiras gratuitas do aluno, do pai e da mãe
> já estão liberadas para retirada em {{5}}. Horário: {{6}}. Prazo: {{7}}.
> Se o prazo passar, as pulseiras dos pais passam a ser pagas.

## Webhook

- URL: `https://<endereço público do site>/webhooks/whatsapp`
  (se o site viver num subcaminho, o subcaminho entra antes:
  `https://<domínio>/<subcaminho>/webhooks/whatsapp`).
- Na Meta (app → WhatsApp → Configuração): informe a URL e o mesmo valor de
  `WHATSAPP_WEBHOOK_VERIFY_TOKEN` como token de verificação; assine o campo
  **messages**.
- O sistema trata: status `sent`/`delivered`/`read`/`failed` atualizando a
  fila e a home (sem regredir status), e respostas PARAR/VOLTAR (opt-out).
  Com `WHATSAPP_APP_SECRET` configurado, aviso sem assinatura válida é
  recusado (401).

## Passo a passo fora do código (quando for ativar)

1. Número de telefone dedicado (não pode estar em uso no app WhatsApp/
   WhatsApp Business comum) e forma de pagamento na conta Meta.
2. Meta for Developers: criar app do tipo Empresa, adicionar o produto
   WhatsApp, criar/associar a conta do WhatsApp Business (WABA) e registrar
   o número na Cloud API. Verificação de negócio (CNPJ) sobe o limite de
   250 contatos únicos/24h; sem ela, o limite de 250 vale e a fila represada
   é sinalizada no painel.
3. Criar usuário do sistema com acesso à WABA e gerar token permanente;
   anotar `WHATSAPP_ACCESS_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID` e
   `WHATSAPP_WABA_ID` **só no `.env` do servidor**.
4. Cadastrar e aguardar a aprovação dos 6 templates acima (utilidade,
   pt_BR), com o endereço público final nos botões de URL.
5. Configurar o webhook (URL + token de verificação + campo `messages`) e
   preencher `WHATSAPP_WEBHOOK_VERIFY_TOKEN` e `WHATSAPP_APP_SECRET` no
   servidor.
6. No painel → Comunicações: **Testar conexão com a Meta** (não envia
   mensagem). Depois, com um número da própria equipe na fila, conferir o
   primeiro envio real e os status entregue/lida antes de liberar para as
   famílias.

## Testes

`tests/whatsapp-cloud.test.mjs` cobre, com a Graph API mockada (nenhuma
chamada real): envio de template com parâmetros e botão, classificação de
erros transitórios/permanentes, retry com espera, idempotência, pausa sem
configuração, limite de contatos únicos com fila represada, opt-out,
webhook de verificação/status/assinatura e testar conexão sem enviar.
