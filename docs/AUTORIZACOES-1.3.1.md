# Corrigir a importação de autorizações · 1.3.1

O total no WordPress conta registros, que podem incluir mais de uma resposta para o mesmo aluno e respostas negativas. A 1.3.0 bloqueava registros adicionais do mesmo aluno e dependia do ID exportado. O arquivo real também tem IDs cujo aluno atual não coincide com o nome/escola/turma da autorização.

## Atualizar sem apagar os dados

1. Pare o app local. Faça uma cópia da instalação atual.
2. Substitua o código, preservando `.env` e sua pasta de dados (`data/` ou o DATA_DIR configurado).
3. Execute `npm ci`, `npm run build` e `npm run dev`.
4. Em Configurações → Importar dados do WordPress, reenvie o mesmo JSON. Escolha **Módulos do site + Contatos Gerais** e confira a prévia.
5. Leia a caixa **Conferência das autorizações históricas** e confirme a importação. Não apague os alunos nem altere o ID da instalação no arquivo.
6. Abra Formaturas → Autorizações. Use **Conferir vínculo**, abra um registro, confira o nome/escola/turma originais e pesquise o aluno. Selecione somente depois de confirmar a identidade. Use **Conferir e vincular** e confirme a prévia.

## O que os números significam

- Registros de autorização: todas as respostas históricas preservadas individualmente.
- Vínculo confirmado: aceite positivo, responsável e data válidos, aluno identificado. Pode haver mais de um registro para o mesmo aluno.
- Alunos autorizados: quantidade distinta de alunos com vínculo operacional válido.
- Conferir vínculo: registro preservado, sem conceder autorização a um aluno. Nome divergente, aluno ausente, homônimo ou evidência incompleta exigem conferência.
- Não autorizou: o original registra resposta negativa. Essa resposta não pode ser convertida em autorização pela ação de vincular.

Na simulação com o JSON enviado em 02/12/2026: 1.492 registros, sendo 976 com vínculo confirmado, 514 para conferir e 2 recusas. Os confirmados correspondem a 702 alunos distintos. Esses valores refletem aquele arquivo e a importação de seus alunos; dados novos ou conferências manuais podem mudar o resultado da sua instalação.

## Preservação e rastreabilidade

A reconciliação reaproveita os IDs dos registros históricos 1.3.0. Vínculos automáticos anteriores são conferidos com os campos de identidade do original; o vínculo anterior é registrado quando há atualização. Um registro com identidade divergente não é mantido como autorização de um aluno apenas porque o ID antigo existe. Não há correspondência aproximada automática.

Reimportações reconhecem a chave instalação/tabela/ID e não repetem a origem. Uma conferência manual concluída na 1.3.1 é preservada. Registros removidos não são recriados. Conteúdo de origem alterado continua exigindo revisão. Não há assinatura ou aceite inventados; o original permanece no arquivo de consulta. Nenhuma mensagem é enviada.
