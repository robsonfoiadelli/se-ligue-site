# Revisão de UX, interface e código · Se Ligue Workspace 1.2.0

**Data:** 1 de dezembro de 2026. **Base:** versão 1.1.0. **Entrega:** código corrigido, design system atualizado e este relatório.

## Resultado principal

A diferença entre os cards reais e o catálogo do DS tinha uma causa concreta: regras globais estavam impondo padding nos corpos dos cards, acima das classes definidas por cada tela. Um marcador incorreto também fazia títulos receberem estilos reservados à superfície do card. Esses problemas foram corrigidos na composição dos componentes, em vez de acrescentar exceções no catálogo visual.

O padrão agora é **20 px no desktop e 16 px no mobile**, com três variantes de corpo. Há exceções intencionais para indicadores compactos e estados vazios, documentadas. O azul #225CA4 e o verde #9BD622 foram mantidos. A direção visual continua sendo Se Ligue, com organização inspirada no Linear.

A revisão visual também encontrou falhas funcionais aparentes na interface Node: contadores sem dados e datas com serialização técnica. Ambas foram corrigidas e receberam testes.

## Escopo e método

- Inventário estrutural dos arquivos React de `frontend/src`, incluindo componentes compartilhados e superfícies públicas para identificar efeitos de estilos compartilhados. A base tinha 84 arquivos TSX; a revisão adicionou o indicador de ordenação reutilizável. Foram identificados 22 usos de Card e 22 corpos de card, contando o catálogo visual.
- Leitura dirigida do layout, cards, tabelas, formulários, seletores, menus, feedback, ficha do aluno, escolas, FEJEF, configurações e utilitários compartilhados.
- Conferência no navegador dos **componentes reais do dashboard**, com serviços simulados e dados fictícios: visão geral, escolas, listagem de alunos, ficha do aluno, administração FEJEF, menu Site e conta e configurações/importação/SMTP.
- Conferência responsiva da visão geral e abertura/fechamento do menu em iframe de 390 × 844 px. A área útil tinha 375 px devido à barra de rolagem. Isso verifica o layout responsivo, não equivale a testar um aparelho físico.
- Regressão dos fluxos React e testes da API Node, descritos adiante.

A prévia de revisão não abre banco real, não autentica contas reais e bloqueia gravações no cliente. Ela reutiliza as telas e estilos da aplicação. Não foi usada para afirmar funcionamento de MySQL, envio SMTP ou importação de dados reais.

## Achados corrigidos

| Prioridade | Problema observado | Correção e efeito | Referência atual |
|---|---|---|---|
| Alta | Padding global sobrescrevia o corpo dos cards e eliminava o espaço superior em cards sem cabeçalho. | Espaçamento pertence ao componente; modos `full`, `below-header` e `none`. | `frontend/src/components/ui/card.tsx:53` |
| Alta | CardTitle possuía `data-ui=card`, recebendo raio e sombra de superfície. | Marcador próprio e título semântico h2, com opção h3. | `frontend/src/components/ui/card.tsx:29` |
| Alta | Contadores de alunos e autorizações apareciam como “—”: o servidor não entregava o objeto metrics esperado pela UI. | Contrato explícito para registros e pessoas, separados entre filtro e temporada. Quantidade de convidados também é considerada. | `server/api.mjs:101` |
| Alta | Datas ISO apareciam como `01/11/2026T12:00:00Z`. | Formatação pt-BR, com fuso de São Paulo para instantes ISO e preservação do dia em datas de calendário. | `frontend/src/lib/formatters.ts:2` |
| Média | CardContent recebia paddings particulares em muitas telas, além da regra global. | Removidos defaults redundantes. Corpos com cabeçalho usam variante própria; exceções compactas continuam explícitas. | `frontend/src/components/ui/card.tsx:53` |
| Média | Altura dos cards dos projetos e alinhamento das ações variavam conforme o número de indicadores. | Grid com altura uniforme, conteúdo em coluna e ação final alinhada. | `frontend/src/components/site-overview.tsx:81` |
| Média | Pesos intermediários não correspondiam aos arquivos da fonte, e a fonte local não era vinculada ao HTML. | Inter local carregada; pesos 400/500/600/700 e hierarquia de títulos definida. | `server/index.mjs:266` |
| Média | Textos secundários e cabeçalhos pequenos tinham contraste baixo sobre branco. | Tokens mais escuros; valores calculados na tabela abaixo. | `frontend/src/panel-design.css` |
| Média | Formatura, FEJEF e universitários repetiam o mesmo ícone no menu. | Símbolos distintos: formatura, bússola e livro. | `frontend/src/App.tsx`; `lib/panel-sections.ts` |
| Média | Ordenação misturava caracteres Unicode com ícones, e alguns símbolos de links apareciam mal na fonte. | SortIndicator reutilizável em cinco listagens; links de telefone/FEJEF com Lucide. | `frontend/src/components/ui/sort-indicator.tsx:3` |
| Média | Um seletor obrigatório podia bloquear o envio sem texto explicativo. | Mensagem junto do campo, aria-describedby, estado inválido e foco no controle visual. | `frontend/src/components/ui/panel-select.tsx:38` |
| Média | Trocas de escola, recuperação de rascunho ou alterações pelo controle de formulário podiam não atualizar o seletor customizado. | Sincronização do controle auxiliar com o estado e callback do seletor. Fluxo de inscrição e retenção de escola/turma verificados novamente. | `frontend/src/components/ui/panel-select.tsx:38` |
| Média | A lista de alunos deixava filtros secundários e ordenação sempre abertos. | Grupo expansível “Mais filtros e ordenação”, mantendo filtros ativos descobertos. Busca, escola e turma continuam diretos; ordenação por cabeçalho permanece. | `frontend/src/components/records.tsx:256` |
| Média | Barra superior mobile ocupava três linhas com rótulos longos. | Ações compactas por ícone, com nomes acessíveis e títulos; temporada identificada. Medida final de 119 px no viewport testado. | `frontend/src/App.tsx` |
| Média | Espaço entre grupos da configuração FEJEF não era uniforme. | Seções com ritmo vertical de 16 px, mantendo grupos expansíveis e barra de salvar. | `components/fejef-admin.tsx`; `panel-design.css` |
| Média | Avisos de erro usavam o mesmo ícone de sucesso e desapareciam pelo mesmo temporizador. | Ícone de erro adequado; erro permanece até fechar; confirmações de sucesso conservam fechamento temporizado. | `frontend/src/App.tsx:488` |
| Média | Arquivos de entrada com nome estável podiam continuar em cache depois de build local. | Assinatura de CSS e JavaScript atualizada quando os arquivos mudam, com cache interno por entrada. | `server/index.mjs:235` |
| Baixa | Visão geral global ainda recebia o contexto “Formatura 2026”. | Contexto “SE LIGUE WORKSPACE”; reduzida explicação repetida na visão geral. | `frontend/src/App.tsx`; `components/site-overview.tsx` |
| Baixa | Filtros salvos começavam com uma linha divisória sem necessidade. | Toolbar sem borda superior redundante. | `components/list-tools.tsx` |
| Baixa | Hover, pressão e feedback de links não seguiam uma regra única. | Resposta discreta, sem levantar cards decorativos; preferência de movimento reduzido respeitada. | `frontend/src/panel-design.css` |
| Baixa | Botões pequenos de fechamento e navegação eram menos confortáveis no celular. | Alvos mínimos de 44 px nos controles revisados e margens de rolagem para foco. | `frontend/src/panel-design.css` |
| Baixa | Seletores de arquivo tinham aparência padrão fora da linguagem do painel. | Botão nativo estilizado, altura mínima e foco preservados; texto segue o idioma do navegador. | `frontend/src/panel-design.css` |

As referências apontam para a implementação após a correção. Alguns nomes abreviados na tabela ficam dentro de `frontend/src`.

## Tipografia e contraste

| Uso | Regra |
|---|---|
| Título da página | 23–28 px, peso 600 |
| Título de seção | 16–20 px, conforme a hierarquia |
| Título de card | 16 px, peso 600, linha que permite quebra |
| Conteúdo e formulários | 12–14 px no desktop; campos mobile com 16 px |
| Valor de indicador | 28 px; 24 px nos blocos compactos ou valores financeiros longos |
| Metadados | 11–12 px; 10 px reservado a pequenos marcadores de contexto |
| Valores e tabelas | Algarismos tabulares para facilitar comparação |

Cálculos dos pares sobre fundo branco:

| Cor / uso | Antes | Depois |
|---|---:|---:|
| Texto secundário #727C8B → #626F80 | 4,22:1 | 5,12:1 |
| Cabeçalho pequeno #748092 → #637084 | 4,00:1 | 5,02:1 |
| Azul principal #225CA4 | 6,70:1 | Mantido |

Esses números cobrem os pares declarados sobre branco; não representam certificação de acessibilidade nem análise de todas as combinações de estados e fundos.

## Espaçamento: o que mudou de fato

No navegador, os três cards dos projetos apresentaram padding de **20 px nos quatro lados** no desktop e **16 px no mobile**. O modo abaixo de cabeçalho elimina apenas o espaço superior duplicado; laterais e base permanecem no padrão. `none` deixa o componente sem padding quando a composição exige, por exemplo, uma tabela.

O catálogo visual usa os mesmos componentes e não precisa de `!p-5` para aparentar o resultado correto. O verificador `frontend/tools/check-design.mjs:3` impede a volta das regras globais de padding. Cards compactos de resumo e telas vazias são exceções semânticas, não justificativa para estilos diferentes em cada módulo.

## Microinterações aplicadas

- Hover de botões e links com mudança leve de cor/borda.
- Resposta de pressão de 1 px em botões habilitados.
- Seta do indicador de projeto acompanha o hover/foco com deslocamento de 1 px.
- Entrada curta do conteúdo ao trocar de módulo, sem animação contínua.
- Estados de seleção, atualização e erro preservam o contexto.
- Movimento desativado por `prefers-reduced-motion`; nenhum novo framework de animação foi necessário.

## Verificações executadas

| Verificação | Resultado | Limite |
|---|---|---|
| TypeScript e regras de interface | Aprovados | Verificação estática |
| Regra contra confirm nativo | Aprovada | Código React |
| Regra contra padding global de cards | Aprovada | Impede a regressão identificada |
| 22 roteiros React históricos | Aprovados | Serviços simulados; não validam o backend real de todos os módulos |
| Seletores e primeiro acesso | Aprovados | Obrigatoriedade, foco, opções desabilitadas, FormData, reset, senha visível e cadastro sem token |
| Composição do card e formatação | Aprovados | Superfície separada de título, modos de espaçamento, datas de calendário e ISO |
| 9 testes Node | Aprovados | API local SQLite; inclui contagem filtrada/temporada/convidados |
| Importador React WordPress | Aprovado | Arquivo fictício, prévia e confirmação |
| Visão geral, escolas, alunos, ficha, FEJEF e configurações no navegador | Conferidos | Componentes reais com dados fictícios e gravação bloqueada |
| Visão geral mobile e menu | Conferidos | Iframe de 390 px, área útil 375 px; largura do documento igual à área útil |
| Build de produção | Gerado | Aviso existente do chunk de PDF maior que 500 KB |

Os auxiliares de testes antigos foram adaptados para resolver o controle de formulário dos novos dropdowns. As verificações de negócio foram mantidas. O último roteiro também passou a abrir o seletor por teclado para conferir as opções disponíveis.

## O que ainda precisa de validação

1. **Homologação integrada do backend Node:** pagamentos, convites, check-in, PDFs, restauração, publicação de editores e permissões em uma instalação de teste com cenários completos. Esta revisão não transforma a migração anterior em uma homologação de 100% das funções.
2. **Infraestrutura real:** MySQL, persistência de arquivos, SMTP, cron e exportação real do plugin WordPress. Nada foi publicado na Hostinger ou enviado por e-mail nesta revisão.
3. **Dispositivos e tecnologia assistiva:** aparelho Android/iOS, zoom de 200%, leitor de tela e tabelas com nomes/documentos muito longos. A visão geral mobile foi verificada; isso não significa que cada tela foi percorrida em todas as larguras.
4. **Idioma e controles de plataforma:** escolha nativa de arquivos, alguns checkboxes e campos de data ainda usam comportamento do navegador. A aparência foi integrada quando aplicável, mas detalhes podem variar entre sistemas.
5. **Valores com maior volume:** validar tabelas densas, paginação e comparativos com base real anonimizada. O teste de 10.785 linhas cobre o importador, não o desempenho de toda a interface com esse volume.

## Recomendações de evolução

Mantenha React, Tailwind, Shadcn/Radix e Lucide. A inconsistência encontrada vinha da composição e da cascata de estilos; acrescentar outro framework não resolveria a causa. O próximo investimento útil é ampliar exemplos de estados no catálogo e as verificações visuais de telas reais, usando os contratos de componentes agora documentados.

Os arquivos `frontend/tests/review-main.tsx` e `frontend/tools/review-fixtures.mjs` oferecem uma revisão isolada com dados fictícios. As rotas de revisão dependem de modo de desenvolvimento e `REVIEW_UI=1`. A compilação normal entregue não contém a entrada JavaScript de revisão nem os fixtures; a galeria `/design-system` continua disponível.

## Atualizar no VS Code

Pare o servidor, preserve `.env` e toda a pasta configurada em `DATA_DIR` e substitua apenas o código. Execute:

```bash
npm ci
npm run build
npm run dev
```

Use seu acesso existente. O primeiro cadastro continua sem token. A atualização não inclui banco, credenciais ou alterações no esquema de armazenamento. Este relatório está em `docs/RELATORIO-UX-1.2.0.md`, e as regras de componentes estão em `DESIGN.md`.
