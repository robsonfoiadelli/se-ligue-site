# Exportar tudo em um ZIP · Se Ligue 1.5.0

1. Atualize o app Node para 1.5.0, preservando `.env` e `data`. Execute `npm ci`, `npm run build` e reinicie.
2. No WordPress, envie `se-ligue-exportador-geral.zip` em Plugins → Adicionar plugin → Enviar plugin. Substitua a versão anterior do **Exportador geral de contatos** (agora 1.1.0). Este plugin adicional não substitui o plugin de formaturas.
3. Abra Ferramentas → Exportar dados gerais Se Ligue. Marque as tabelas com cadastros, ou use Selecionar todas para incluir as tabelas permitidas. Clique Exportar selecionadas em um ZIP e aguarde o download. O plugin precisa de PHP ZipArchive e espaço temporário. Não há alteração dos registros de negócio. A leitura consistente vale para tabelas transacionais como InnoDB; a hospedagem ainda pode impor seu próprio tempo máximo de requisição.
4. No app, abra Configurações → Importar dados do WordPress → **Exportação completa ZIP**. Também é acessível em Contatos Gerais → Importar dados gerais.
5. Selecione o ZIP inteiro e clique Conferir pacote ZIP. Os dados ainda não foram importados. Confira as tabelas e ajuste as colunas de nome, sobrenome, telefone, e-mail e endereço quando necessário. Desmarque a criação de contatos em tabelas estruturais que não representam pessoas.
6. Clique Importar pacote completo e confirme. Os lotes são processados em sequência, sem enviar arquivos individualmente. A barra mostra lotes e registros concluídos. Os contadores diferenciam fichas novas, novas origens vinculadas, já recebidos, pendências e linhas sem nome.
7. Para interromper, clique Pausar após o lote atual. Retome na mesma tela ou escolhendo o pacote na lista de pacotes da sua conta. Se fechar a página, o lote em andamento pode concluir; a posição é conferida pelo servidor na retomada. Uma falha não desfaz os lotes anteriores nem exige apagá-los.
8. Baixe o relatório do pacote e os relatórios dos lotes para verificar pendências. Os dados de pessoas ficam em **Contatos Gerais**. As linhas completas ficam no arquivo de origem. O ZIP geral não converte autorizações, alunos ou contratos nos módulos; para isso, mantenha o exportador específico de formatura e o fluxo JSON individual.

## Retomada e limites

Os arquivos temporários ficam disponíveis por sete dias. Depois disso, reenvie **o mesmo ZIP** para restaurar os arquivos e manter o checkpoint. Guarde o ZIP original até terminar a conferência. Apenas o administrador que enviou o pacote pode retomá-lo. Após iniciar, o mapeamento fica fixo para todos os lotes do pacote.

O app aceita ZIP de até 200 MB, no máximo 500 lotes, 500 mil registros e 1 GB de conteúdo JSON. Cada lote aceito pode ter até 8 MB/5.000 registros; o exportador produz lotes menores, de até 1.000 registros ou cerca de 4 MB. Cada registro até 500 KB. Acima do limite total, divida a seleção de tabelas em dois pacotes. Limites de proxy/hospedagem podem ser menores. Se houver interrupção durante a geração do ZIP no WordPress, gere novamente; a retomada descrita aqui é da importação no Node.

Contas, opções, sessões e campos de credenciais ficam fora da exportação. Tabelas sem chave primária estável não são listadas. Fotografias e documentos físicos não são transferidos neste formato.

O pacote tem `manifest.json` e `lote-00001.json`, `lote-00002.json` etc. Não altere o manifesto ou os JSONs antes de importar: os hashes garantem que o arquivo recebido corresponde aos lotes gerados. Nunca use um ZIP de backup genérico ou um ZIP com SQL/PHP; o importador aceita apenas o pacote de dados do exportador Se Ligue.
