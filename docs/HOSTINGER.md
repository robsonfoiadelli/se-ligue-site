# Hospedar na Hostinger

Use a opção **Aplicativo Web Node.js**, com Node 24. Extrair os arquivos em `public_html/novo` como se fossem PHP não inicia um servidor Node. Para testes paralelos, prefira um aplicativo separado em `novo.gruposeligue.com`. Uma URL em subpasta exige proxy/roteamento do provedor; o código aceita PUBLIC_URL com caminho, mas esse roteamento não é criado pelo ZIP.

1. Crie o aplicativo Node no hPanel e associe o subdomínio de teste.
2. Envie o ZIP. `package.json` está na raiz do arquivo. Não envie `node_modules`.
3. Se houver campos de comandos, configure instalação `npm ci`, build `npm run build` e início `npm start`. Caso o painel peça arquivo de entrada, use `server/index.mjs`. Use a porta `PORT` fornecida pelo provedor; o servidor também aceita 3000 como padrão local.
4. Configure as variáveis abaixo no painel da hospedagem. Não coloque credenciais dentro de arquivos públicos ou no repositório.
5. Garanta uma pasta privada **persistente** para `DATA_DIR`, que não seja apagada ao substituir o release. Confirme o caminho suportado pelo seu plano. A pasta precisa ser gravável pelo processo Node. Sem armazenamento persistente, uploads, arquivos de importação e chaves podem desaparecer em uma nova publicação.
6. Publique, confira `/health` e abra `/setup`. Crie o primeiro acesso com nome, e-mail e senha; o cadastro inicial fecha automaticamente depois disso.
7. Configure SMTP no painel, revise textos e formulários e importe uma exportação de teste. Confira quantidades, vínculos e temporadas antes do arquivo definitivo.

## Variáveis

| Variável | Valor / propósito |
|---|---|
| NODE_ENV | production |
| PUBLIC_URL | https://novo.gruposeligue.com |
| DB_DRIVER | mysql |
| DATABASE_URL | mysql://USUARIO:SENHA_CODIFICADA@HOST:3306/BANCO |
| DATA_DIR | Caminho absoluto privado e persistente confirmado com o provedor |
| TRUST_PROXY | 1 quando o aplicativo estiver atrás do proxy HTTPS da Hostinger |
| SMTP_HOST / SMTP_PORT | Alternativa ao SMTP do painel; porta 465 ou 587 |
| SMTP_USER / SMTP_PASSWORD / SMTP_FROM | Credenciais e remetente autorizado, caso use variáveis |

Crie preferencialmente um banco do novo aplicativo. Se escolher o mesmo banco WordPress, as tabelas `sl_*` são separadas, mas continuam compartilhando recursos e administração. Faça um backup antes da implantação. A ligação entre instalações é a exportação/importação; mudanças posteriores no WordPress não sincronizam automaticamente.

## E-mails, monitoramento e backups

Cadastre tarefas cron, com a pasta do app e as mesmas variáveis: `npm run mail:run` a cada cinco minutos e `npm run monitor:run` diariamente, conforme os recursos do plano. Esses comandos terminam após cada lote. No painel é possível enviar a próxima mensagem manualmente. Nenhum e-mail real foi enviado nos testes desta entrega.

Antes de atualizar, faça backup MySQL e copie toda DATA_DIR, incluindo `media`, `imports` e `keys`. O arquivo criptografado gerado no painel cobre os registros, não substitui o backup físico das imagens/chaves. Mantenha também o ZIP anterior para recuperação do código. Não aponte a instalação antiga para as novas tabelas.

## Referências oficiais consultadas

- https://www.hostinger.com/support/how-to-deploy-a-nodejs-website-in-hostinger/
- https://www.hostinger.com/support/how-to-select-the-node-js-version-for-your-application/
- https://www.hostinger.com/support/how-to-add-environment-variables-during-node-js-application-deployment/
- https://www.hostinger.com/support/how-to-run-cron-jobs-for-node-js-websites-at-hostinger/

A implantação e o MySQL da sua conta ainda precisam ser validados no ambiente real.
