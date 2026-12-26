# Se Ligue Workspace

Design system do dashboard administrativo, versão 1.2.1. Referência principal: organização e precisão do Linear, adaptadas à marca Se Ligue. Não é reprodução oficial do sistema do Linear.

## Princípios

O conteúdo operacional tem prioridade. Uma ação principal por grupo, tarefas secundárias discretas, espaços consistentes e formulários divididos em grupos com títulos claros. Use a mesma linguagem de componentes em Formaturas, FEJEF, Contatos, AprovaQuest, editores e administração. As páginas públicas mantêm sua linguagem editorial; login e primeiro acesso passam a usar Workspace.

## Tokens

| Papel | Valor |
|---|---|
| Ação, link e foco | Azul Se Ligue #0073FF |
| Destaque da marca | Verde Se Ligue #9BD622 |
| Fundo | #F7F8FA |
| Superfície | #FFFFFF |
| Sidebar | #F5F6F8 |
| Texto principal | #222B3A |
| Texto secundário | #626F80 |
| Bordas | #E1E4E9 |
| Confirmação | Verde semântico, com ícone e texto |
| Atenção | Âmbar semântico, com orientação |
| Erro/exclusão | Rosa/vermelho semântico, com texto |

O verde da marca é decorativo e não substitui o verde semântico de sucesso. Não use texto branco pequeno sobre verde-limão. Ícones e textos preservam o significado de status sem depender apenas da cor.

Tipografia Inter quando disponível localmente, com fallback system-ui/Segoe UI; não depende de carregar fontes externas. Títulos 23–28px, subtítulos 16–20px, texto 12–14px e metadados 10–11px. Campos mobile mantêm 16px para evitar zoom automático. Ícones Lucide 14–18px, traço consistente.

Espaços seguem múltiplos de 4px. Cards: 20px de padding no desktop e 16px no mobile, bordas de 1px e raio de 10px. Campos/botões: raio de 7px, alturas de 34–40px; em telas pequenas priorize 40–44px. Modais: raio de 12px e padding de 24px, limite pela altura disponível. Evite empilhar sombras e bordas de vários contêineres para a mesma tarefa.

## Componentes

- **Navegação:** sidebar de 246px, recolhível para 76px no desktop; preferências locais. Item ativo com fundo azul claro e marcador lateral. Menu mobile abre em painel próprio e fecha ao navegar. Grupos organizados por projeto.
- **Topbar:** contexto, busca e ferramentas. Ações prioritárias ficam próximas do conteúdo correspondente.
- **Cards:** superfície branca e sombra mínima. Indicador com rótulo, número e contexto; não acrescente um gráfico sem decisão associada.
- **Tabelas:** cabeçalho neutro, tipografia menor, linhas com hover discreto e estado de seleção distinto. Preserve contagem filtrada, ordenação e preferências de densidade. Rolagem horizontal fica no contêiner da tabela.
- **Formulários:** rótulo sempre visível, campos opcionais identificados quando necessário e erros próximos do campo. Endereço e responsáveis seguem as regras do sistema; nenhuma obrigatoriedade foi removida por motivo visual.
- **Dropdowns:** `PanelSelect` usa Radix Select, portal, typeahead e teclado. Serializa nomes/valores por controle auxiliar e mantém required, reset e opções desabilitadas. Use nomes acessíveis ou labels associados. Nunca use placeholder como único rótulo.
- **Botões:** azul para ação principal, branco com borda para secundária, ghost para ferramentas. Estados hover/foco/desabilitado disponíveis. Não aplique opacity que torne texto de hover ilegível.
- **Diálogos:** mesmo padrão de títulos, descrições, fechamento e ações. Foco gerenciado por Radix, Escape fecha quando permitido. Não use confirm() do navegador.
- **Feedback:** sucesso, atenção e erro possuem texto e ícone. Carregamento preserva o contexto; ações em andamento ficam desabilitadas. Estados vazios devem explicar como prosseguir.
- **Acesso:** marca, título curto, e-mail/senha e recuperação. Primeiro cadastro só nome/e-mail/senha; não pede chave de instalação. Cadastro fecha atomicamente após o primeiro usuário. CSRF continua invisível ao usuário.

## Movimento e responsividade

Transições de cor/foco 120–160ms, abertura de dropdown 120ms e diálogos curtos. Respeite prefers-reduced-motion. Evite efeitos de escala e vidro atrás de tabelas. No mobile, empilhe grupos de campos e ações, mantenha foco visível e não force o documento inteiro a rolar horizontalmente.

## Código

Tokens e regras: `frontend/src/panel-design.css`, escopados por `body[data-surface]`. Componentes-base: `frontend/src/components/ui`. Layout real: `frontend/src/App.tsx`. Acesso: `components/access-page.tsx`. Prévia pública sem dados reais: `/design-system`, entrada `design-preview.tsx`.

Não introduza cores ou medidas isoladas para cada novo módulo. Amplie os tokens/componentes existentes. Não inclua dados pessoais no preview. As regras de negócio, permissões e integração do servidor são independentes da aparência e exigem sua própria homologação.

## Contrato de espaçamento · revisão 1.2

`CardHeader` define padding de 16px no mobile e 20px a partir de 640px. `CardContent` possui três modos explícitos: `full` para conteúdo independente, `below-header` para não duplicar o espaço após um cabeçalho e `none` para tabelas e composições sem borda interna. Não aplique padding global por CSS a esses elementos. `CardTitle` é um título h2 (ou h3 por propriedade), nunca uma superfície `data-ui=card`.

Cards compactos de indicadores podem manter 16px e valores de 24px; estados vazios podem usar 32px. Essas exceções são intencionais e devem ser explicitadas no componente. Não use `!p-*` no catálogo visual para esconder divergências do componente real. O comando `npm run check` rejeita a reintrodução de padding global dos cards.

A tipografia Inter é servida pelos arquivos locais já incluídos. Os pesos usados são 400, 500, 600 e 700. Valores exatos têm algarismos tabulares. Ícones de ordenação usam `SortIndicator`, os links técnicos usam Lucide e os projetos têm símbolos próprios (formatura, bússola e livro).

Em telas pequenas, contatos e ferramentas gerais aparecem por ícone com nome acessível; o campo de temporada mantém seu rótulo acessível. Erros de seletores obrigatórios têm texto junto do controle. Avisos de erro da aplicação permanecem até serem fechados; não desaparecem no mesmo temporizador das confirmações de sucesso.

Datas sem horário preservam o dia do calendário. Instantes ISO são apresentados em pt-BR e no fuso America/Sao_Paulo. Não exponha a serialização técnica T/Z em células de tabelas.

A inspeção estrutural pode ser repetida com `npm run audit:design`. O resultado lista usos de cards, exceções de padding, seletores nativos e botões de tamanho icon sem nome acessível explícito. É uma triagem de código, não substitui teste de acessibilidade ou conferência visual.

## Indicadores e ações · revisão 1.5.2

Gráficos de escolas usam trilhos retangulares de altura fixa, azul da marca e fundo neutro. Evite SVG com cantos esticados, anéis decorativos e cores locais fora dos tokens. Autorizações usam proporção horizontal com total, percentual e legenda textual. Carregamento não apresenta números como se fossem definitivos. A comparação por escola conserva o clique para filtrar. Referência: https://linear.app/docs/insights.

Ações de turma ficam em ícones diretos alinhados, com nome acessível e título. Controles já em formato de ícone não são convertidos novamente. A coluna Conferência de Autorizações começa oculta e pode ser reativada em Colunas e densidade; preferências posteriores são preservadas.
