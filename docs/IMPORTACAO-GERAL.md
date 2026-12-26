# Importação geral e autorizações históricas · Se Ligue 1.3.1

> Para exportar várias tabelas em um único ZIP, use o novo fluxo da versão 1.5.0 descrito em [Exportação completa](EXPORTACAO-COMPLETA.md). O procedimento JSON abaixo continua disponível para a migração específica de formaturas.

## Atualizar o aplicativo local

1. Faça uma cópia da pasta atual antes de atualizar.
2. Substitua o código pelo novo pacote, preservando `.env` e sua pasta `DATA_DIR` (normalmente `data/`). Não execute a instalação de um banco vazio sobre os dados atuais.
3. No terminal da pasta do app: `npm ci`, `npm run build` e `npm run dev` (ou `npm start`).
4. Abra Configurações → Importar dados do WordPress. Envie novamente o mesmo JSON da formatura. Escolha **Módulos do site + Contatos Gerais**.
5. Confira a prévia e confirme. IDs de origem evitam recriar os alunos recebidos na versão anterior. As autorizações ainda pendentes são reavaliadas e os contatos também são processados, mesmo quando o cadastro operacional já foi recebido.

## Autorizações antigas

Uma autorização com assinatura segue a regra anterior. Os registros antigos com `raw.autorizo` e sem assinatura são preservados individualmente, inclusive recusas e mais de um registro do mesmo aluno. Ganham o tipo **Autorização histórica — WordPress**, sem assinatura inventada.

Só um aceite positivo com responsável, data válida e aluno identificado com segurança gera vínculo operacional. Com nome/escola/turma no original, esses dados são comparados ao aluno apontado pelo ID. Se o ID divergir, só um candidato exato e único permite reconciliação automática. Sem correspondência segura, o registro fica visível como **Conferir vínculo**, sem autorizar ninguém. Recusas ficam como **Não autorizou**, sem vínculo que conceda autorização.

Um telefone inválido permanece no campo original e gera aviso, sem apagar o registro histórico. A importação não concede permissão de marketing. O formulário novo continua exigindo assinatura. O filtro da tela de Autorizações separa vínculos confirmados, pendências e recusas; o detalhe permite conferência manual com seleção de aluno, prévia, confirmação e auditoria. A reimportação conserva a seleção manual.

Ao reenviar o mesmo arquivo em **Módulos do site + Contatos Gerais**, os registros históricos recebidos na 1.3.0 são reconciliados, conservando o ID do painel e registrando o vínculo anterior. Alunos e contatos não precisam ser apagados. Mais informações em `AUTORIZACOES-1.3.1.md`.

## Exportar outras tabelas do WordPress

O botão **Exportador geral para WordPress** baixa `se-ligue-exportador-geral.zip`, também incluído nesta pasta. Instale em WordPress → Plugins → Adicionar plugin → Enviar plugin e ative. Pode permanecer ao lado do plugin de formatura; não o substitui.

Em Ferramentas → Exportar dados gerais Se Ligue, selecione as tabelas de EJA, convidados, FEJEF ou outros projetos e baixe o JSON. O plugin consulta apenas o prefixo desta instalação e lista tabelas com chave primária. Contas, opções, sessões e campos de credenciais ficam excluídos. Não há alteração dos registros de negócio. A identidade da instalação é compartilhada com o exportador de formatura.

O arquivo usa `se-ligue.wordpress-export`, versão 1, tabelas `legacy` com ID original e linha completa em `data`/`raw`. O destino padrão do arquivo é `contacts_only`. Até 100 tabelas, 50 mil registros e 50 MB por arquivo; cada registro até 500 KB. Se exceder, selecione menos tabelas. Tabelas individuais acima do limite precisam de um exportador com lotes estáveis. Não há arquivo parcial quando a leitura falha. A consistência transacional depende de as tabelas usarem um mecanismo transacional como InnoDB.

No app, use **Contatos Gerais → Importação e organização → Importar dados gerais** ou Configurações. Selecione somente contatos quando não quiser converter módulos. O arquivo bruto fica disponível em Consultar dados preservados; tabelas sem pessoas não viram fichas artificiais.

## Conferir colunas

A prévia identifica colunas comuns de nome, sobrenome, telefone, e-mail, endereço, Instagram e data. Abra **Conferir colunas de Contatos Gerais**, expanda a tabela e escolha outra coluna quando o banco usar nomes diferentes. `data.` corresponde ao campo normalizado; `raw.` corresponde ao campo original. Se o nome já estiver completo, mantenha Sobrenome sem seleção. Desmarque tabelas que não representam pessoas.

Alterar qualquer mapeamento ou destino invalida a confirmação anterior. Clique Conferir arquivo novamente. O painel separa novas fichas, novas origens vinculadas, já recebidos, sem nome e pendências. Problemas de telefone/e-mail ficam em revisão e o original permanece guardado.

## Duplicidades e preservação

- Cada fonte é identificada por instalação + tabela + ID original. Reimportar não duplica essa origem.
- Fichas de tabelas diferentes são vinculadas apenas quando o nome normalizado e telefone ou e-mail coincidem. Nomes diferentes com telefone compartilhado continuam separados. Homônimos com números/e-mails diferentes também.
- Quando há mais de uma ficha candidata, não unimos automaticamente: o caso fica para revisão.
- Uma nova origem não substitui nome, telefone, observações ou preferência de uma ficha já editada. Os vínculos preservam as datas originais e temporadas; o filtro de origem e ano considera os vínculos registrados.
- Conteúdo ou mapeamento alterado para uma origem já processada fica para revisão, sem sobrescrever a ficha.
- Uma ficha excluída não é recriada ao reimportar a mesma origem. Arquivar ou excluir na central não remove alunos, autorizações ou arquivos de origem.
- Ausência de data original permanece vazia. `imported_at` registra a entrada no sistema e não substitui a data antiga.

## Formato JSON geral alternativo

Para exportadores próprios, também é aceito um envelope simplificado:

```json
{
  "format": "se-ligue.contacts-export",
  "version": 1,
  "export_id": "export-geral-exemplo-0001",
  "source": { "installation_id": "wordpress-exemplo-0001" },
  "tables": [{
    "name": "wp_eja",
    "rows": [{ "id": "15", "nome": "Pessoa fictícia", "whatsapp": "11999991234", "cidade": "Ferraz de Vasconcelos" }]
  }]
}
```

Este formato importa somente contatos e preserva todas as linhas. IDs devem ser estáveis; não use a posição da linha. As tabelas sem dados pessoais ficam no arquivo de origem. SQL e ZIP de banco não são executados pelo aplicativo.

## Validação e limites

Testes automatizados cobrem aceite histórico positivo/negativo, dependências, reimportação de uma instalação anterior, deduplicação entre tabelas, telefone internacional, parentes com telefone compartilhado, exclusão preservada, mapeamento, rollback e permissões administrativas. O exportador PHP foi validado sintaticamente e em um ambiente WordPress simulado; a execução em WordPress/MySQL real deve ser conferida na sua instalação. Nenhuma conexão com seu WordPress foi feita durante o desenvolvimento.
