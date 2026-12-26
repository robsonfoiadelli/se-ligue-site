# Revisão de UX — Se Ligue 1.8.0

Data: 16/12/2026. Stack e identidade visual existentes preservadas. Não houve publicação na Hostinger.

## Implementação por item solicitado

| Item | Resultado |
|---|---|
| 1. Home sazonal | Faixa vinculada à temporada e à abertura dos formulários, prazo/previsão configuráveis e ações diretas. Menu com Formaturas, Inscrição e Fotos. Nova configuração explícita de temporada pública padrão; preparar 2027 não a ativa automaticamente. |
| 2. Informações para decidir | Hub com temporada, quando, onde, prazo, inscrição gratuita, roupa/beca e limite de convidados. Data/local podem vir de uma atividade escolhida no calendário, sem interpretar uma visita escolar como data da cerimônia. Ausências aparecem como “a confirmar”. |
| 3. Responsável sem aluno | Estado vazio com orientação para conferir escola/turma/nome, tentar busca parcial/sem acento e inscrever o aluno primeiro. Seleção validada por mensagem própria, sem o padrão nativo impossível. Escola e turma usam select nativo no público. |
| 4. Ajuda e FAQ | WhatsApp flutuante, e-mail e telefone quando configurados. Ajuda em estados fechados e erros. FAQ compartilhada no hub e ao lado dos formulários no desktop, abaixo deles no celular. Não foi inventado um número de atendimento. |
| 5. Fotos e convidados fechados | Referência dos pacotes da própria temporada, inclusive inativos, sem ativá-los nem criar checkout. Ano e aviso de atualização visíveis; preço ausente aparece como “a confirmar”. Contratação antecipada explicitada. Pagamento, entrega, prazo e previsões configuráveis. Convidados mostram fechamento e limite antes do formulário; limite numérico configurado é conferido no servidor para novos envios. |
| 6. Documentos legais | Estruturas distintas para privacidade, termos, cookies, fotos, convites, participação, imagem e central LGPD. Seções pendentes marcadas com [REVISAR — texto jurídico pendente]. Textos publicados existentes são preservados; nenhum novo texto definitivo é publicado automaticamente. |
| 7. Bugs objetivos | FEJEF corrigida: a interface acessava `schools` no topo da resposta, mas a API entregava a lista só dentro de `config`. API e interface agora são compatíveis e aceitam lista vazia. Vídeo com falha usa aviso e imagem de apoio; não foi inventada uma mídia substituta. Copyright com espaços e ano dinâmico. Títulos e descrições específicos; ano da temporada nas páginas de formatura. Versão dos assets considera também o CSS público para evitar estilo antigo em cache. |
| 8. Conferir e enviar | Resumo das etapas preenchidas, escola/turma por nome, endereço e contatos. WhatsApps destacados. Editar volta à etapa e preserva os demais dados. |
| 9. Endereço | Obrigatoriedade atual preservada conforme a orientação anterior do projeto; CEP opcional. Finalidade tem campo configurável e aviso provisório sem inventar uma justificativa operacional. Cidade conferida pela base IBGE e aliases conhecidos de bairros normalizados no servidor. Sugestões abrem ao focar e respondem à digitação. Bairro sem alias continua sujeito à revisão: não existe neste projeto uma base oficial completa capaz de validar todos os bairros. O endereço dos novos convidados agora é conservado; antes era solicitado e descartado pelo backend. A redução de campos depende de confirmar sua necessidade real. |
| 10. Escolas e turmas | Exibição usa nome oficial e bairro quando esses campos já existem; não foram adivinhados nomes completos. Turmas ordenadas com comparação numérica em português. IDs e registros históricos permanecem iguais. |
| 11. Responsável na inscrição | Explicação de que o contato serve para orientar a família e que a autorização completa virá depois. Não foi implementado preenchimento público de dados pessoais por busca de nome. |
| 12. Validação | Máscara de WhatsApp e conferência de DDD brasileiro, nono dígito e comprimento nos novos envios públicos, inclusive listas de convidados. CPF com dígitos verificadores no cliente e servidor. Mensagens próprias, associações `aria-describedby`, preservação do feedback da consulta de duplicidade e foco no primeiro campo inválido. Importações históricas não foram submetidas à nova validação de cadastro. |
| 13. Mobile e acessibilidade | Revisão em 360×740 e 1366×900, seletores nativos, controles principais com alvo mínimo de 44px, foco visível e menu por teclado. Textos pequenos usam azul com contraste maior; superfícies da marca mantêm #0073ff. Botões azuis usam texto maior e forte. Não equivale a certificação completa de acessibilidade. |
| 14. Selo de autorização | “Sem autorização do responsável” nas listagens de alunos, preservando distinção por cor. Consentimento de parceiros na FEJEF não foi renomeado, pois tem outro significado. |
| 15. Fila de conferência | Atalho “Para conferir · fila de trabalho”, filtros de escola/turma/busca e paginação. Contatos/responsáveis repetidos no resultado são priorizados, depois os registros mais antigos. Sugestões pedem revisão humana e não criam vínculos, exclusões ou fusões. |
| 16. Ações destrutivas | Conferência com nomes em alunos/autorizações; corrigida a divergência `allowed`/`eligible` da prévia de exclusão. Arquivar temporada já possui confirmação com o ano e preservação dos cadastros. Futuras exclusões por esses fluxos guardam cópia técnica, autor e data em `deleted_records`; histórico geral recebe somente a referência, sem o conteúdo pessoal completo. Não foi adotado soft delete global: vários fluxos ainda consultam registros diretamente, e mudar isso sem revisar todos os vínculos poderia alterar totais e permissões. Não há lixeira/restauração pela interface nesta entrega; recuperação dessa cópia exige procedimento técnico e conferência dos vínculos. |

## Onde configurar

- Selecione a temporada desejada no painel.
- **Páginas públicas → Formatura → Informações compartilhadas, FAQ e canal de ajuda**. Há também acesso em **Site e conta → Configurações do site**.
- Os outros editores de formulário apontam para essas informações compartilhadas. Campos antigos de FAQ permanecem armazenados, mas não são apresentados como edições ativas nas jornadas que usam a FAQ comum.
- Prazo, local, previsões, roupa, convidados e informações de fotos são separados por temporada. Contatos de ajuda e temporada pública padrão são configurações globais.
- Escolher 2027 como temporada pública é uma ação explícita sua. Esta entrega não cria, ativa ou abre uma temporada na sua instalação.

## Verificado de verdade

Todos os testes foram executados em armazenamento temporário, com dados fictícios e configuração explícita. Não foi aberta uma conexão ao banco de produção nem carregado o `.env` de uma instalação real.

- `npm run check`: passou. Inclui TypeScript e verificadores de diálogos/estilos. Não existe script separado de ESLint no projeto.
- `npm run build`: passou. O Vite ainda avisa sobre bundles grandes; esse aviso não foi eliminado nesta revisão.
- `npm test`: 28 testes de servidor passaram. Incluem temporadas, FEJEF sem lista, pacotes inativos de referência, revisão sem vínculo automático, configuração concorrente, validação, limite de convidados, conservação de endereço, cópia de exclusão, importação e desempenho das listagens.
- `npm run test:regression`: 22 grupos de regressão React passaram. Houve avisos de `act()` em testes existentes, sem falha de asserção.
- `npm run test:frontend`: passaram os fluxos de importação WordPress, conferência de autorização histórica e pacote ZIP.
- `npm run test:design` e `npm run test:tables`: passaram.
- Navegador Chromium local: 10 rotas em cada viewport, totalizando 20 carregamentos; sem falha de renderização ou overflow horizontal detectado.
- Inscrição até “Conferir e enviar”, com edição e preservação dos valores, em desktop e celular. Nenhuma inscrição enviada nessa jornada.
- Responsável procurando aluno inexistente, orientação de inscrição e seleção inválida com mensagem própria, nos dois tamanhos.
- Fotos e convidados fechados, sem formulário de envio; pacote inativo exibido como referência.
- Visitante e voluntário FEJEF com escolas e opção Outra abrindo o campo correspondente.
- Menu mobile aberto e navegado por Tab, foco visível e foco no primeiro erro obrigatório.
- Admin fictício no navegador: salvamento das informações públicas, reflexo no hub da mesma temporada e abertura da fila com aviso de possível repetição.

## Não testado e limites

- Banco real de 2026, dados importados reais, produção, Hostinger e serviços de WhatsApp/e-mail não foram acessados. Não se confirmou aqui o funcionamento de mídia remota real; foi implementado o fallback para falha.
- Não houve envio final de inscrição/autorização ou contratação real pelo navegador. Escritas exercitadas pelos testes automatizados usaram exclusivamente dados fictícios temporários.
- Não foram testados Android físico, TalkBack/VoiceOver, todos os navegadores, rede lenta ou desempenho em aparelho de pouca memória. O viewport de celular não simula essas condições.
- Contraste foi tratado nos controles/textos envolvidos; não houve auditoria automática completa de cada combinação de cor e conteúdo editável.
- Nomes oficiais de escolas, bairros sem cadastro validado e finalidade operacional do endereço não podem ser determinados com segurança só pelo código.
- Recuperação de exclusão é técnica nesta versão, sem tela de restauração e sem alteração retroativa das exclusões antigas.

## Dados/TODOs que você precisa fornecer

1. WhatsApp de ajuda e, se desejar, telefone e e-mail públicos.
2. Prazo de inscrição de 2027 e previsão de abertura, se ainda estiver fechada.
3. Data, horário e local de 2027 — ou a atividade correta do calendário a vincular.
4. Orientação de roupa/beca e limite total de convidados por aluno.
5. Previsões de abertura de convidados e contratação de fotos.
6. Pacotes e valores da temporada escolhida, formas de pagamento, tipo de entrega e prazo. Não se reutilizaram preços de outra temporada como se fossem os novos.
7. Finalidade efetiva do endereço e quais campos a operação realmente precisa, para justificar ou reduzir a coleta. A inscrição foi mantida **gratuita**, conforme informado.
8. Nomes oficiais/bairros das escolas que ainda estiverem incompletos e uma relação validada de bairros/aliases para ampliar a padronização.
9. Identificação do controlador, canal de privacidade, retenção e revisão jurídica de todos os documentos pendentes.
10. Decisão futura sobre lixeira/restauração visual. Para pré-preencher autorização com segurança, a proposta é um convite privado com token aleatório, curto prazo, uso limitado e confirmação de posse pelo responsável; não buscar/exibir endereço, CPF ou dados familiares publicamente pelo nome do aluno. Essa proposta não foi implementada.

## Arquivos envolvidos

Backend: `server/index.mjs`, `server/api.mjs`, `server/domain.mjs`, `server/content.mjs`, `server/legal.mjs`, `server/locations.mjs`, `server/operations.mjs`, `server/read-scopes.mjs`, novos `server/public-experience.mjs` e `server/public-validation.mjs`.

Público: `frontend/src/public-home.tsx`, `frontend/src/public-main.tsx`, `frontend/src/graduation-public.tsx`, `frontend/src/fejef-public.tsx`, `frontend/src/public-forms.tsx`, `frontend/src/components/public-experience.tsx`, `frontend/src/components/form-fields.tsx`, `frontend/src/components/student-phone.tsx`, `frontend/src/components/address.tsx`, `public/assets/public-site.css`.

Painel: `frontend/src/components/preferences.tsx`, `frontend/src/components/page-editor.tsx`, `frontend/src/components/operations.tsx`, `frontend/src/components/records.tsx`.

Testes e entrega: `tests/public-ux.test.mjs`, ajuste da expectativa do selo em `frontend/tests/student-phone.tsx`, `README.md`, este relatório, metadados de versão nos manifests/locks e assets compilados em `public/assets/react/`.

## Atualização e recuperação

Pare o servidor local. Substitua somente o código pelo ZIP, preservando `.env` e toda a pasta configurada em `DATA_DIR`. Execute `npm ci`, `npm run build` e `npm run dev`. Não execute setup de uma instalação nova sobre os dados existentes.

Não há migração SQL nem reimportação necessária. As novas configurações ficam no armazenamento genérico já existente; a cópia técnica de exclusão só é criada quando uma exclusão futura é confirmada. Para voltar à versão anterior, mantenha o backup do código e dos dados e restaure o código anterior com o servidor parado; configurações novas não exigem reescrever os cadastros históricos.
