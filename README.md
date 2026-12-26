# Atualização 1.7.0 · Jornadas públicas e editores

Formaturas prioriza aluno, responsável e convidados, com preparo para o cadastro e ações claras. Fotos aparecem como contratação separada. Informações institucionais e conteúdos extras ficam expansíveis. Nos formulários da formatura, o formulário aparece antes das informações complementares; termos, aceites, validação e consentimentos continuam no fluxo obrigatório. FEJEF prioriza data/local e visitante/voluntário, com descrição detalhada expansível. Home aponta diretamente para os públicos dos projetos.

Editores atualizados: blocos individuais de cada projeto da home; descrição do AprovaQuest realmente ligada ao campo institucional_study_text; grupos da home explicam o que alimenta a página de Formaturas; editor de Formaturas identifica perfis e complementos; FEJEF diferencia resumo e descrição longa. Dados existentes, conteúdo guardado, grupos e pop-ups são preservados. Use Seções e boxes para textos e visibilidade dos novos blocos.

Atualize preservando .env e DATA_DIR. Execute npm ci, npm run build e reinicie. Build realizado; testes automáticos adicionais e revisão visual no navegador não foram executados nesta alteração.

# Atualização 1.6.1 · Galerias justificadas

Galerias públicas compartilhadas (home e formatura) adaptadas do CSS Aspect-Ratio Justified Gallery do CodeFronts (MIT), https://codefronts.com/snippets/css-image-gallery/css-aspect-ratio-justified-gallery/. Fileiras fluidas por flex-grow e aspect-ratio, sem cortes nem ampliação. Três fotos por linha no desktop e duas no celular, seis fotos inicialmente e opção de expandir. Sem ResizeObserver nem cálculo JavaScript das larguras. Fotos locais têm proporções conhecidas; imagens enviadas obtêm a proporção dos metadados após carregar, com fallback quadrado inicial. A FEJEF atualmente possui foto avulsa, não uma galeria independente.

# Atualização 1.6.0 · Home editorial

Home mais leve: abertura com colagem das fotos da galeria, vitrine assimétrica para Formaturas, FEJEF e AprovaQuest, história expansível e galeria limitada inicialmente a seis fotos com expansão. Removida a chamada duplicada de estudos e simplificada a navegação. O painel e as outras páginas não mudaram de identidade. Textos personalizados e fotografias existentes são reaproveitados; nenhuma configuração ou dado existente é apagado. Os controles de visibilidade dos blocos continuam ativos. Campos antigos da chamada de estudos permanecem guardados para compatibilidade, embora a chamada separada não seja mais exibida.

Atualize preservando .env e DATA_DIR, execute npm ci e npm run build, reinicie.

# Atualização 1.5.5

Corrigido o botão Editar página: paginas.php com conteudo abre o editor específico, incluindo formulários, home e FEJEF; sem conteudo continua abrindo a listagem. Renomeador de fotos removido do painel e dos fontes. Atualize preservando .env e DATA_DIR; execute npm ci, npm run build e reinicie. Substitua as pastas de código frontend/src e testes pelo pacote atualizado para não manter os arquivos antigos do renomeador.

# Atualização 1.5.4

Contatos: busca, origem e ano na mesma barra; removida área Importação e organização. Alunos: exportações e etiquetas junto a Atualizar. Autorizações: removido seletor Todos os registros. Escolas: ícone de gerenciamento reconhecível; gráficos recolhidos inicialmente em novas preferências. Controles e espaçamentos das tabelas compactados. Preserve .env e DATA_DIR ao atualizar.

# Atualização 1.5.3

Recebimentos por escola em cards compactos clicáveis, preservando totais e exportação. Contatos Gerais com cards de total e resultado filtrado; origem e ano visíveis, filtros adicionais recolhidos, contador e limpeza rápida. Atualize preservando .env e DATA_DIR.

# Atualização 1.5.2

Ações de turma em ícones diretos; Conferência oculta por padrão em Autorizações, disponível em Colunas e densidade; gráficos de escolas e comparação alinhados aos tokens do painel, com proporção horizontal nas autorizações. Preserve .env e DATA_DIR ao atualizar.

# Atualização 1.5.1 · Origens dos contatos

O filtro Origem reúne tabelas por projeto e ano: Formaturas, FEJEF, EJA e abaixo-assinado Cannabis. Os nomes técnicos e vínculos originais permanecem preservados; a mudança também vale para contatos já importados, sem reimportação.

# Grupo Se Ligue · Web App Node 1.5.0

Esta edição substitui o servidor PHP da versão 0.51.0 por Node.js/Express e mantém a interface React, Tailwind CSS e componentes Shadcn. Inclui páginas públicas, formaturas, FEJEF, contatos, AprovaQuest, editores, configurações, equipe e importação do WordPress.

É uma edição para homologação antes de substituir a instalação em uso. Consulte `docs/VALIDACAO.md` para distinguir o que foi testado e o que depende da hospedagem e do arquivo real do plugin. Nenhum cadastro real ou credencial acompanha este ZIP.

## Executar localmente

Requer Node.js 24 e npm. Na pasta que contém este arquivo:

```bash
npm ci
cp .env.example .env
npm run build
npm start
```

Edite `.env`: configure `PUBLIC_URL` e `DATA_DIR`. Abra `/setup` ou `/cadastro` e crie o primeiro administrador com nome, e-mail e senha. Depois do primeiro cadastro, a criação inicial é fechada automaticamente. Não existe senha padrão. Para desenvolvimento, `npm run dev` reinicia o backend; após editar React, execute `npm run build`.

SQLite é o padrão local e salva os dados em `DATA_DIR`. Para MySQL, use `DB_DRIVER=mysql` e `DATABASE_URL=mysql://USUARIO:SENHA_CODIFICADA@HOST:3306/BANCO`. Caracteres especiais de usuário/senha precisam de codificação URL. A aplicação cria apenas `sl_documents` e `sl_revision`; não altera tabelas `wp_*` nem lê diretamente o WordPress.

## Importação WordPress

No painel: **Configurações → Importar WordPress**. Baixe o modelo, selecione o JSON produzido pelo futuro exportador, confira a prévia e confirme a importação. O arquivo SQL antigo não é aceito. Consulte `docs/WORDPRESS-EXPORT.md` e o schema incluído.

Os dados convertidos vão para os módulos correspondentes. Os registros originais permanecem consultáveis pelo arquivo de origem, tabela e ano. Tabelas sem mapeamento são preservadas para revisão, sem aparecer automaticamente em um módulo operacional. Reimportar o mesmo ID de origem não cria outro cadastro. Dados modificados não sobrescrevem silenciosamente o novo sistema.

## Operação

- `npm test`: integração do servidor, segurança, domínio e importação.
- `npm run check`: TypeScript e verificação de confirmações do painel.
- `npm run test:frontend`: fluxo de prévia e confirmação do importador.
- `npm run mail:run`: processa até 20 mensagens da fila usando SMTP configurado.
- `npm run monitor:run`: confere até três fontes educacionais, sem publicar conteúdo automaticamente.
- `GET /health`: disponibilidade e versão, sem dados pessoais.

Os endereços antigos `.php` são aliases atendidos pelo Node para compatibilidade com a interface; PHP não é necessário. Uploads de imagens ficam em `DATA_DIR/media`, fora do código. Faça backup do banco e de toda a pasta `DATA_DIR`, inclusive chaves. O backup criptografado do painel contém os registros do aplicativo, mas não inclui imagens e chaves físicas.

A importação não dispara mensagens nem ativa pacotes automaticamente. Revise textos legais, condições, grupos, temporadas e formulários antes de abrir inscrições. O progresso do AprovaQuest continua sendo salvo no navegador do participante, como na versão anterior.

Hospedagem: veja `docs/HOSTINGER.md`. Para implementar o exportador do plugin: `docs/WORDPRESS-EXPORT.md`.

## Novo design system · Se Ligue Workspace

Dashboard inspirado na organização do Linear, com azul #0073FF e verde #9BD622 do Se Ligue. Menus, dropdowns, campos, cards, tabelas, modais e telas de acesso compartilham tokens e estados. Abra `/design-system` para explorar exemplos fictícios, sem gravar dados. O guia completo está em `DESIGN.md`.

Para atualizar sua cópia local, pare o servidor e substitua apenas o código pelos arquivos deste ZIP. **Preserve seu `.env` e toda a pasta `data`** (ou o caminho definido em DATA_DIR). Não é necessário criar outra conta. Rode `npm ci`, `npm run build` e `npm run dev`. Na primeira instalação, copie `.env.example` para `.env` e abra `/setup`; nenhum token é solicitado.

## Revisão 1.2.0

Correção da composição e dos paddings dos cards reais, hierarquia dos títulos, contraste, ícones de ordenação/projetos, feedback de erro e navegação compacta no celular. Contadores de pessoas/temporada e datas do backend Node agora seguem o contrato visual da interface. Consulte `docs/RELATORIO-UX-1.2.0.md` para escopo, evidências e limites.

Verificações: `npm run test:regression` executa os 22 roteiros React históricos; `npm run test:design` cobre seletores, acesso, cards e formatação; `npm test` cobre a API Node. Os testes React usam serviços simulados e não equivalem a validar MySQL/SMTP em produção.

## Atualização 1.2.1

Azul principal atualizado para #0073FF no painel, acesso, páginas públicas e AprovaQuest, com variantes de hover e transparência correspondentes. O relatório 1.2.0 mantém os valores históricos daquela auditoria. Nenhuma alteração no banco ou nos cadastros.

## Atualização 1.3.0 — importação histórica e contatos gerais

- Aceites antigos do WordPress sem assinatura podem ser importados como **Autorização histórica — WordPress**, quando há aceite explícito no original, responsável, data e vínculo seguro com o aluno. Recusas não autorizam. O formulário atual continua exigindo assinatura.
- Os dados de pessoas de todas as tabelas enviadas também alimentam **Contatos Gerais**, independentemente de a conversão para um módulo precisar de revisão.
- Nome + WhatsApp/e-mail identificam uma ficha; o mesmo telefone com nomes diferentes não une pessoas. Cada tabela/ID conserva seu vínculo e data original. Exclusões da central não são desfeitas na reimportação do mesmo registro.
- Em **Configurações → Importar dados do WordPress**, escolha módulos + contatos ou somente contatos. Após conferir o arquivo, ajuste as colunas por tabela quando necessário e confira novamente. O relatório separa resultados operacionais e de contatos.
- O mesmo importador está disponível em **Contatos Gerais → Importação e organização → Importar dados gerais**.
- Baixe o **Exportador geral para WordPress** na própria tela ou use `docs/se-ligue-exportador-geral.zip`. Ele é um plugin adicional: não substitui o plugin de formaturas. Em WordPress → Ferramentas → Exportar dados gerais Se Ligue, selecione as tabelas de negócio. Usuários, opções, sessões e campos de credenciais ficam excluídos; somente tabelas com chave primária são listadas.
- Atualize o código mantendo **.env e a pasta de dados atual**. Execute `npm ci`, `npm run build` e reinicie o app. Reenvie o mesmo JSON já importado e confirme **Módulos do site + Contatos Gerais** para recuperar as autorizações pendentes e centralizar os contatos sem recriar alunos.

Guia completo: `docs/IMPORTACAO-GERAL.md`. O arquivo JSON não transfere imagens ou documentos físicos. Nenhuma importação dispara mensagens ou concede permissão de marketing.

## Atualização 1.3.1 — todos os registros de autorização, com vínculo conferido

Corrige o limite de um registro histórico por aluno e a confiança exclusiva no ID legado. O JSON atual pode ser reenviado em **Módulos do site + Contatos Gerais**. Os registros históricos da versão 1.3.0 são reconciliados no próprio ID do painel e os que faltavam são acrescentados; alunos e contatos recebidos não são recriados. Não apague o banco.

A tela de Autorizações separa **registros**, **alunos distintos**, **vínculos confirmados**, **conferências pendentes** e **recusas**. Aceite histórico sem vínculo seguro permanece visível, mas não autoriza um aluno. O nome, escola e turma originais são preservados. No detalhe dos pendentes, escolha um aluno e confirme o vínculo após a prévia; a ação fica no histórico. Reimportar não desfaz uma conferência manual.

Veja `docs/AUTORIZACOES-1.3.1.md`. Esta regra substitui as restrições de conversão descritas na seção histórica 1.3.0 acima.

## Atualização 1.3.2 — desempenho da tabela de alunos

A consulta de autorização passa a usar um índice em memória por Snapshot, sem copiar e percorrer todas as autorizações para cada aluno. O mesmo índice atende os contadores das escolas e as pendências. Mudanças, inclusive duas atualizações no mesmo registro dentro da mesma transação, invalidam o índice; ele não é compartilhado entre solicitações. Recusas, pendências sem vínculo e registros removidos não autorizam alunos.

Teste sintético local com 1.500 alunos e 1.500 autorizações: a consulta de listagem caiu de 2.785 ms (1.500 varreduras) para 18 ms (uma varredura). Esses tempos não incluem navegador, rede ou leitura do banco da instalação. A arquitetura ainda carrega um Snapshot do banco por operação; um banco muito maior pode exigir uma otimização adicional de leitura.

Atualize o código preservando `.env` e `data`, execute `npm ci` e `npm run build` e reinicie. Não é necessário reimportar dados para esta otimização. A reconciliação histórica 1.3.1 continua incluída.

## Atualização 1.4.0 — navegação e visão geral de formaturas

O menu usa projetos como nível principal e rótulos discretos para Cadastros, Fotos e Organização, sem três níveis de acordeões. O destino ativo recebe o destaque azul; ferramentas menos frequentes ficam em Ferramentas e ajustes. Navegar para outro projeto recolhe o anterior. No modo compacto, clicar no projeto expande a navegação.

Acesse **Formaturas → Visão geral**. A página reúne alunos inscritos, alunos distintos com autorização confirmada, convidados (quantidade de pessoas), contratos de fotos, pendências, valores contratado/recebido/a receber, próximas atividades e acompanhamento por escola. Números respeitam a temporada e as permissões. As atividades abrem o calendário na data do compromisso; os registros a conferir abrem o filtro de autorizações. A tabela de escolas prioriza as que têm mais autorizações pendentes e abre a ficha da escola.

A visão geral do site continua em Início, com acesso à nova página pelo cartão Formaturas. O antigo detalhamento expansível da home não chama mais a consulta antiga summary.

Atualize preservando `.env` e a pasta `data`. Execute `npm ci`, `npm run build` e reinicie. Não há migração de banco ou reimportação necessária para esta atualização.

## Atualização 1.4.1 — desempenho das tabelas e ações por ícone

As verificações de sessão e usuário agora leem somente seus respectivos buckets, em vez de reler todo o banco e o acervo de importações a cada requisição. Os principais endpoints de listagem/detalhe usam projeções explícitas: alunos, convidados, autorizações, fotos, contatos gerais, escolas/turmas, calendário, FEJEF, questões, e-mails, backups e históricos. Projeções mantêm a mesma revisão e buscam dados novos em cada consulta; não há cache de sessão ou de autorização entre usuários. Acesso a um bucket não declarado falha explicitamente, nunca vira uma lista vazia silenciosa. Endpoints sem projeção definida mantêm a leitura completa como antes. Escritas e backups integrais continuam usando Snapshot completo.

Atendimento indexa contratos por aluno uma vez; financeiro e atendimento agrupam contratos por escola uma vez; os totais de escolas/turmas não clonam todos os alunos para cada turma/escola. Contatos gerais e grids reutilizam um comparador de ordenação, em vez de criar configuração de comparação para cada par. A FEJEF consulta a edição configurada uma vez por listagem.

A coluna Ações usa ícones Lucide com título ao passar o mouse, nome acessível e foco de teclado. As mesmas funções, confirmações, links e estados desabilitados são preservados. A mudança é centralizada no componente Table e na tabela de questões; botões fora das colunas de ação mantêm texto. Fragmentos condicionais de colunas são considerados para não converter a coluna errada.

Validação: testes de igualdade entre leituras completas e projetadas em 45 endpoints; consultas de sessão/usuário com dados atualizados; atendimento com 1.200 alunos e contratos sem varredura de contratos por aluno; contadores de 20 escolas sem repetir a leitura de alunos; ações com ícones, acessibilidade, downloads, estado desabilitado e isolamento do clique da linha. `npm run test:tables` verifica a UI das ações. Testes de banco executados em SQLite local; MySQL usa a mesma seleção por buckets, sem teste em uma instalação remota.

Atualize preservando `.env` e `data`, execute `npm ci` e `npm run build` e reinicie o app. Não é necessário reimportar dados.

Medição sintética local da ordenação de 10.785 contatos fictícios: 545 ms com comparação configurada a cada par, contra 19 ms com comparador reutilizado, com ordem idêntica. Este teste mede apenas ordenação; não equivale ao tempo completo de carregamento no navegador.

## Atualização 1.5.0 — exportação completa em ZIP e importação retomável

Atualize o plugin adicional **Se Ligue — Exportador geral de contatos** para 1.1.0. Em WordPress → Ferramentas → Exportar dados gerais Se Ligue, selecione as tabelas desejadas (ou Selecionar todas) e clique **Exportar selecionadas em um ZIP**. O plugin gera lotes automaticamente, sem acumular o banco inteiro na memória. Cada lote contém até 1.000 registros ou aproximadamente 4 MB e conserva os IDs de origem. O pacote inclui manifesto e SHA-256 dos arquivos. A exportação usa leitura consistente em tabelas InnoDB. Requer a extensão PHP ZipArchive, espaço temporário e tempo de execução permitido pela hospedagem.

No app atualizado: **Configurações → Importar dados do WordPress → Exportação completa ZIP** (ou Contatos Gerais → Importar dados gerais). Envie o ZIP inteiro, confira as tabelas/colunas e confirme. O destino é Contatos Gerais e o arquivo de origem; o pacote geral não reconverte módulos operacionais de formatura. A importação JSON individual continua disponível.

Acompanhe o progresso por lote e por registro. **Pausar após o lote atual** conclui somente o lote em andamento. Depois, use **Retomar importação** ou selecione o pacote em **Pacotes enviados pela sua conta**. Fechar a página interrompe o envio de novos lotes; o checkpoint fica no banco. Reenviar o mesmo ZIP preserva a posição e os lotes recebidos. Depois de sete dias, reenvie o ZIP para restaurar os arquivos temporários; as origens já recebidas não são duplicadas. O mesmo administrador que enviou o pacote deve retomá-lo.

Limites: ZIP até 200 MB, até 500 lotes/500 mil registros e 1 GB somado dos JSONs; cada lote aceito no app até 8 MB/5.000 registros. O exportador produz lotes menores que esses limites. Cada linha continua limitada a 500 KB. Se ultrapassar o limite total, selecione dois grupos de tabelas. Contas, opções, sessões e credenciais não são exportadas. Só tabelas com chave primária estável são listadas. Mídias físicas não são transferidas.

A preparação valida todos os lotes, os hashes, a origem, os totais, os campos e IDs antes de habilitar a importação; não cria contatos. Cada lote grava contatos, originais, relatório e checkpoint em uma transação. As gravações de lotes usam leitura limitada aos índices necessários e escrita direta dos originais, sem reler todo o acervo. ZIPs não são extraídos em pastas públicas; nomes inesperados, caminhos relativos, lotes duplicados ou corrompidos são rejeitados. Os arquivos temporários expirados são limpos em novos envios. Os registros importados continuam preservados no banco.

Testes: pacote acima de 50 MB descompactados; upload HTTP em disco; pausa/retomada/reenvio; expiração; transações sem perder acervo anterior; integridade; travessia de diretório; limites; seleção e confirmação na interface; exportador PHP com WordPress simulado (2.202 registros/4 lotes). Não foi executado contra o WordPress/MySQL real do usuário. Um proxy ou hospedagem pode aplicar limites próprios de upload ou tempo, independentes do app.

Guia prático: `docs/EXPORTACAO-COMPLETA.md`. O plugin também está em `docs/se-ligue-exportador-geral.zip` e pode ser baixado na tela de importação. Para atualizar o app, preserve `.env` e `data`, execute `npm ci`, `npm run build` e reinicie. Não apague os dados já importados.
