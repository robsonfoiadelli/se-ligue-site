# Contrato do exportador WordPress · v1

O plugin deverá gerar **JSON UTF-8**, sem SQL executável. O aplicativo novo não depende do PHP ou da instalação do WordPress. Modelo completo: `wordpress-export-example.json`; estrutura: `wordpress-export.schema.json`.

## Envelope

```json
{
  "format": "se-ligue.wordpress-export",
  "version": 1,
  "export_id": "export-2026-000001",
  "exported_at": "2026-12-01T12:00:00Z",
  "source": {
    "installation_id": "wordpress-seligue-0001",
    "site_url": "https://gruposeligue.com"
  },
  "tables": [
    {"name":"wp_tabela_original","entity":"legacy","season":2026,
     "rows":[{"id":"123","data":{"nome":"Exemplo"},"raw":{"nome":"Exemplo"}}]}
  ]
}
```

`installation_id` deve ser gerado uma vez pelo plugin e persistido como opção. Não o recrie a cada exportação. `export_id` identifica o lote, deve mudar quando o conteúdo mudar e deve ser reutilizado em uma tentativa repetida do mesmo lote. Ambos aceitam letras, números, hífen e sublinhado, 8–100 caracteres. Não use o domínio como identidade única, pois ele pode mudar.

Cada tabela tem nome original estável, entidade e `rows`. Cada linha tem ID original estável (string/número), `data` com campos normalizados e `raw` com a linha original completa. Se não houver chave primária, o exportador deverá gerar e persistir um identificador estável; a posição da linha no arquivo não serve como identidade.

Temporadas são explícitas: use `season:2026` na tabela ou em cada linha. Não derive o ano da data da exportação. Datas devem ser ISO 8601; preserve o fuso quando disponível. Não invente datas ausentes. O sistema diferencia `created_at` da origem e `imported_at` da importação.

## Mapeamento

| entity | Campos em data | Vínculo |
|---|---|---|
| schools | name, hidden | Sem temporada obrigatória |
| classes | name, school_ref | Escola |
| students | name, whatsapp, instagram, email, street, number, district, city, state, guardian_name, guardian_whatsapp, created_at, notes | class_ref; season obrigatório |
| authorizations | guardian, cpf, whatsapp, email, signature, accepted, image_consent, terms, created_at, endereço | student_ref; season obrigatório |
| guests | name, whatsapp, email, quantity, amount, paid, present, created_at, endereço | student_ref; season obrigatório |
| packages | name, description, price, entry_amount | season obrigatório; importados inativos |
| contracts | guardian, cpf, whatsapp, email, signature, package_name, total, paid, entry_amount, due_date, production, delivery, attendance, notes, terms, created_at, endereço | student_ref e package_ref ou package_name; season obrigatório |
| contacts | name, whatsapp, email, city, district, street, number, origin, created_at, instagram, notes | Sem vínculo obrigatório |
| school_notes | body, created_at | school_ref; season obrigatório |
| calendar | title, start, end, time, type, status, location, contact, notes | school_ref; season obrigatório; start/end AAAA-MM-DD |
| fejef_entries | kind, name, phone, whatsapp, email, instagram, school, school_name, shirt, area, street, number, district, city, edition, sharing_consent, created_at | season obrigatório; kind visitor/volunteer |
| legacy | Qualquer objeto de dados | Preservado para consulta e revisão |

“Endereço” representa street, number, district, city e address. Valores financeiros são numéricos decimais em reais, nunca strings com R$ ou separador de milhar. WhatsApp deve sair normalizado em dígitos brasileiros com DDD (10/11 dígitos), sem +55. E-mail pode ser vazio. `accepted` é true/1 somente quando houver evidência real do aceite; o importador não cria consentimento ou assinatura ausentes.

Uma referência é sempre `{ "table":"nome_original_da_tabela", "id":"ID_original" }`. As tabelas referenciadas precisam ter sido importadas antes ou estar no mesmo arquivo. O sistema resolve primeiro escolas, turmas e pacotes; depois alunos e dependências. Se dividir em lotes, mantenha a ordem das dependências.

## Outras tabelas e segurança

Exporte EJA, convidados adicionais e quaisquer tabelas de negócio ainda sem mapeamento como `entity:legacy`, com seus nomes e todos os campos em raw/data. Elas ficam pesquisáveis no painel; a preservação não significa conversão automática para um módulo do novo sistema. Uma futura adaptação poderá usar esses originais.

Não exporte usuários WordPress, hashes de senha, sessões, tokens, chaves de API ou a tabela wp_options. Contas administrativas do novo aplicativo são criadas separadamente. URLs antigas e referências de arquivos podem ir no original, mas os arquivos de mídia não são transferidos por JSON. Copie os arquivos necessários separadamente antes de desativar o WordPress.

Limites: 50 MB por arquivo, 100 tabelas, 50.000 linhas no total e 500 KB por linha. Divida arquivos maiores em lotes dependentes; não corte uma linha. A importação requer administrador autenticado e confirmação da prévia, expira em uma hora e exige nova conferência se o cadastro mudar antes da confirmação.

## Duplicidades, conflitos e conferência

A chave é installation_id + nome da tabela + ID original. O mesmo registro com o mesmo conteúdo é ignorado na reimportação. Conteúdo alterado no mesmo ID gera conflito para revisão, sem sobrescrever alterações do novo painel. O mesmo export_id com conteúdo diferente é recusado.

WhatsApp repetido na mesma temporada ou vínculo ausente mantém a linha original e marca revisão. Todas as linhas aceitas no arquivo ficam no acervo original, inclusive as convertidas. Um resultado “para revisão” não equivale a cadastro operacional criado. Compare os totais da prévia/relatório antes de encerrar a migração.

Importar não abre formulários, ativa pacotes, concede permissões ou envia e-mails. Não há sincronização contínua, importação de dump SQL, execução de código PHP ou leitura de credenciais do WordPress.

## Teste do exportador

Comece com uma escola, uma turma, dois alunos de 2026, autorização com aceite real, convidado, contrato e uma tabela legacy. Confira os vínculos no novo painel. Reimporte o arquivo: não deverá criar duplicatas. Modifique um dado mantendo o ID: deverá aparecer conflito. Exporte outra temporada e confira que os registros não foram atribuídos ao ano atual. Só depois exporte o conjunto definitivo.

## Extensões 1.3.0

`mode` pode ser `all` (módulos e contatos) ou `contacts_only` (somente central e arquivo). Cada tabela também alimenta a central quando contém pessoas; a conversão de `legacy` para contatos não converte outros módulos. A prévia apresenta `contact_totals` e `contact_mappings`.

`contact_mapping` é um objeto indexado pelo nome original da tabela. Valores aceitam `enabled` booleano e os campos name, surname, whatsapp, email, city, district, street, number, instagram e created_at, cujos valores são caminhos de coluna `data.nome` ou `raw.nome`. Uma string vazia ignora o campo. Cada coluna precisa existir na tabela. Configurar o mapeamento muda a prévia, sem alterar a identidade do arquivo original.

Aceites históricos sem assinatura passam somente quando `data.accepted` é true/1, `raw.autorizo` registra aceite positivo e há responsável, data e aluno vinculado na temporada. São identificados como históricos e jamais recebem uma assinatura inventada. Recusas continuam sem autorizar. Consulte `IMPORTACAO-GERAL.md` para o fluxo completo e o formato simplificado `se-ligue.contacts-export`.

## Reconciliação de autorizações 1.3.1

Registros históricos com `raw.autorizo` e sem assinatura são preservados mesmo quando recusados ou sem vínculo. `link_status` diferencia confirmed/review/declined. Só confirmed tem student_id operacional. A ausência de vínculo não é uma autorização de aluno. A comparação de nome, escola e turma confere o ID original antes da associação. IDs divergentes ficam para revisão quando não há candidato exato e único.

Múltiplos registros de um aluno podem existir no histórico, mas o ID original da tabela evita repetir a mesma origem. O formulário novo continua bloqueando reenvio. A importação 1.3.1 reconcilia os registros históricos 1.3.0 sem recriar alunos ou desfazer conferências manuais. Consulte `AUTORIZACOES-1.3.1.md`.
