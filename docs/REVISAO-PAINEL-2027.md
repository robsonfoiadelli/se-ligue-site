# Revisão do painel — Formaturas 2027

Base: commit a793e93 (rodadas 1–3), preservando a fila de WhatsApp sem provedor, a lógica de autorização e os fluxos de pré-cadastro.

- Menu por grupos recolhíveis; área atual permanece destacada. Visão inicial com três áreas e indicadores sob demanda.
- Funil total permanece no topo, com oito etapas em grade responsiva. Percentuais só quando o denominador é pertinente; inscrição direta e contratação de fotos são caminhos independentes.
- Pendências não zeradas têm prioridade; lista completa por escola e detalhes de pulseiras podem ser abertos quando necessário.
- Acompanhamento dividido por tarefa, configuração/filas sob demanda, linguagem clara para status e contagem de conjuntos por aluno.
- Aprovação de plaquinha exige abrir a foto; falha ao salvar não prossegue para a aprovação. Provedor de WhatsApp permanece não configurado.
- Mescladas as melhorias de apresentação pública da cópia anterior (explicações abertas antes dos formulários, seções e galeria), sem retirar os avisos e fluxos das rodadas posteriores.

## Verificação
- TypeScript, validações de design e build passaram.
- Testes de organização, design e tabelas passaram. 21 dos 22 módulos de regressão React passaram após atualizar o teste do menu; native-modules ainda pressupõe endereço do convidado, removido na rodada 1.
- Em navegador Chrome isolado, desktop 1440 e mobile 390: navegação, funil, abas, plaquinha sintética bloqueada antes de abrir foto, aprovação após conferência com uma mensagem apenas na fila, rotas públicas limpas. Sem exceções JavaScript ou respostas HTTP de erro no percurso verificado.
- O baseline de servidor já apresentava três falhas no public-ux (catálogo FEJEF, revisão da configuração e validação de convidados), independentes dessa revisão visual. As outras 35 verificações passaram. Não considerar pronto para implantação sem resolver/verificar essas falhas e testar os demais fluxos.
- Nenhum dado real, arquivo .env, banco SQLite, foto de plaquinha ou pasta de QA faz parte desta atualização. A demonstração de envio automático ao responsável e o provedor WhatsApp continuam fora do escopo.
