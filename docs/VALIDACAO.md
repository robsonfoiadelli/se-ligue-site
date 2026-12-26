# Validação e limites desta entrega

Versão Node 1.2.0, derivada da interface 0.51.0. O backend foi reimplementado em JavaScript; o pacote não contém runtime PHP, SQL de produção ou credenciais do site antigo.

## Verificado automaticamente

- Oito testes do servidor: vínculos escola/turma/aluno de 2026; preservação do original; conflitos e reimportação; rejeição de arquivos inválidos/contas; rollback; senhas scrypt; backup autenticado; fluxo HTTP de setup, login, sessão, CSRF, upload multipart, prévia, confirmação e relatório; permissões; WhatsApp por temporada; consentimento ausente; validade da prévia após alteração de dados; sessões que não invalidam a prévia.
- Teste de volume com 10.785 linhas fictícias e segunda importação sem duplicação, usando o mecanismo de planejamento em memória. Não é benchmark da Hostinger/MySQL nem dos dados reais do WordPress.
- Teste da interface React do importador: seleção de arquivo, prévia por tabela, confirmação visual antes da gravação, relatório e histórico.
- TypeScript, verificador de confirmações visuais e build Vite/PDF. O build informa um chunk PDF maior que 500 KB; o aviso não impede a geração.
- Conferência visual da home pública renderizada pelo servidor Node no navegador.

Os oito testes incluem o teste de volume; não são oito testes de todos os módulos. Os testes React históricos permanecem no código, mas não substituem a homologação integrada do novo servidor.

## Implementado, ainda requer homologação integrada

O servidor inclui rotas para alunos, responsáveis, autorizações, convidados, pacotes, contratos, financeiro, escolas/turmas, calendário, temporadas, contatos, FEJEF, ingressos/check-in, portal da família, PDFs, editores, configurações, equipe, e-mails, banco de questões e backups. Não foi realizada uma auditoria funcional completa de equivalência com todas as telas e regras do PHP antigo. Uma ação desconhecida responde explicitamente com 501, sem simular gravação bem-sucedida.

Antes de trocar o site em produção, confira com usuários e dados fictícios: abertura e envio de cada formulário; edição dos detalhes; permissões de cada perfil; filtros e exportações; contratação e pagamentos; geração/validação dos ingressos; publicação dos editores; restauro de backup; revisão/publicação de questões; operações em lote e fechamento das temporadas. Não declare a migração 100% homologada apenas porque as telas abrem.

## Dependências externas ainda não verificadas

- MySQL e persistência de arquivos na conta Hostinger: o driver está implementado, mas os testes desta entrega usaram SQLite local.
- Envio real de e-mail, entrega, remetente autorizado e tarefas cron: há fila e transporte SMTP, mas nenhum e-mail real foi enviado.
- Exportação real do plugin WordPress: o plugin exportador ainda será criado. A compatibilidade foi validada com o contrato e arquivos fictícios incluídos, não com um dump real de 2026.
- CEP depende do ViaCEP; o preenchimento manual continua disponível. As cidades têm consulta local à base IBGE, e bairros desconhecidos ficam para padronização administrativa, sem afirmar validação nacional completa de bairros.
- O monitor de fontes não importa nem publica questões automaticamente. Somente questões revisadas e com condição de uso registrada devem ser publicadas.
- Mídia antiga não é copiada pelo JSON. Preserve os arquivos e confira seus links antes de desativar o WordPress.

## Dados e recuperação

Use banco/pasta próprios na homologação. O importador grava apenas estruturas do novo aplicativo. A chave da origem permite repetir lotes sem recriar os mesmos registros. Conflitos e linhas para revisão precisam de conferência; não são convertidos automaticamente. Arquivos de importação contêm dados pessoais e ficam em DATA_DIR privada, nunca no diretório estático.

O backup criptografado do painel contém registros, sem imagens ou chaves físicas. Faça backup do banco e de DATA_DIR antes de atualização/restauro. Nenhuma instalação existente foi alterada por esta entrega.

## Atualização visual 1.1.0

Tokens e componentes do Se Ligue Workspace aplicados ao dashboard e acesso. Todos os seletores nos módulos do painel passam pelo componente customizado Radix, com navegação por teclado, opções desabilitadas e integração com formulários. Teste adicional verifica campo obrigatório, foco do erro, seleção, serialização FormData, reset e os três campos do primeiro cadastro sem token. A API de cadastro inicial foi testada sem token e rejeita uma segunda criação de administrador. CSRF e sessões continuam ativos.

A biblioteca `/design-system` utiliza dados fictícios, sem gravar cadastros. Dropdown/filtro/modal foram conferidos no navegador. A homologação integrada de todos os módulos permanece pendente conforme listado acima; a demonstração de componentes não substitui essa etapa.

## Revisão 1.2.0

Veja `RELATORIO-UX-1.2.0.md`. Foram executados os 22 roteiros históricos de interface React, os testes de design e importação e 9 testes Node. Os helpers dos testes foram adaptados aos seletores customizados, mantendo as asserções de negócio. As medições de cards no navegador confirmaram 20px no desktop e 16px no mobile. A revisão usa componentes reais e dados fictícios, sem gravar em banco real. Os limites de homologação integrada, MySQL/SMTP e dados do WordPress permanecem os descritos acima.
