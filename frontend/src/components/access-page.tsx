import React, { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Eye,
  EyeOff,
  CircleAlert,
  CheckCircle2,
  Loader2,
} from 'lucide-react';
import { Button } from './ui/button';
import { boot } from '../lib/api';

export function AccessPage() {
  document.body.dataset.surface = 'access';
  const create = boot.page === 'cadastro',
    reset = boot.page === 'redefinir-senha',
    recover = boot.page === 'recuperar-senha';
  const auth = boot.auth || {},
    [visible, setVisible] = useState(false),
    [busy, setBusy] = useState(false);
  const done = reset && (auth.done || !auth.valid);
  return (
    <main className="sl-access">
      <div className="sl-access-content">
        <a href="index.php" aria-label="Voltar ao site Se Ligue">
          <img
            className="sl-access-logo"
            src={boot.logo || 'assets/home/logo-2027.png'}
            alt={boot.brand || 'Grupo Se Ligue'}
          />
        </a>
        <section className="sl-access-card" aria-labelledby="access-title">
          <h1 id="access-title">
            {create
              ? 'Seu primeiro acesso'
              : reset
                ? 'Crie uma nova senha'
                : recover
                  ? 'Recuperar acesso'
                  : 'Entre no Se Ligue'}
          </h1>
          <p>
            {create
              ? 'Crie sua conta para começar a organizar os projetos.'
              : reset
                ? 'Escolha uma senha para voltar ao painel.'
                : recover
                  ? 'Enviaremos um link para o seu e-mail.'
                  : 'Um só lugar para cuidar de todos os projetos.'}
          </p>
          {auth.error && (
            <div className="sl-access-notice" role="alert">
              <CircleAlert size={16} className="shrink-0" />
              {auth.error}
            </div>
          )}
          {auth.notice && (
            <div className="sl-access-notice" role="status">
              <CheckCircle2 size={16} className="shrink-0" />
              {auth.notice}
            </div>
          )}
          {done ? (
            <div className="sl-access-notice" role="status">
              {auth.done
                ? 'Senha alterada. Entre novamente.'
                : 'Este link expirou ou não é válido. Solicite outro link.'}
            </div>
          ) : (
            <form method="post" onSubmit={() => setBusy(true)}>
              <input type="hidden" name="csrf" value={boot.csrf} />
              {reset && <input type="hidden" name="token" value={auth.token} />}
              {create && (
                <label>
                  Nome completo
                  <input name="name" autoComplete="name" required maxLength={180} autoFocus />
                </label>
              )}
              {!reset && (
                <label>
                  E-mail
                  <input
                    name="email"
                    type="email"
                    autoComplete={create || recover ? 'email' : 'username'}
                    required
                    maxLength={190}
                    autoFocus={!create}
                  />
                </label>
              )}
              {!recover && (
                <label>
                  Senha
                  <div className="sl-access-password">
                    <input
                      name="password"
                      type={visible ? 'text' : 'password'}
                      autoComplete={create || reset ? 'new-password' : 'current-password'}
                      required
                      minLength={create || reset ? 12 : undefined}
                      maxLength={72}
                      aria-describedby={create || reset ? 'password-hint' : undefined}
                    />
                    <button
                      type="button"
                      className="sl-access-eye"
                      aria-label={visible ? 'Ocultar senha' : 'Mostrar senha'}
                      aria-pressed={visible}
                      onClick={() => setVisible(!visible)}
                    >
                      {visible ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                  {(create || reset) && (
                    <span id="password-hint" className="text-[11px] text-muted-foreground">
                      Use pelo menos 12 caracteres.
                    </span>
                  )}
                </label>
              )}
              {!create && !reset && !recover && (
                <a className="sl-access-forgot" href="recuperar-senha.php">
                  Esqueci minha senha
                </a>
              )}
              <Button type="submit" disabled={busy}>
                {busy ? <Loader2 size={15} className="animate-spin" /> : null}
                {busy
                  ? 'Aguarde…'
                  : create
                    ? 'Criar conta'
                    : reset
                      ? 'Salvar nova senha'
                      : recover
                        ? 'Enviar link de recuperação'
                        : 'Entrar no painel'}
                {!busy && <ArrowRight size={15} />}
              </Button>
            </form>
          )}
          {(recover || reset) && (
            <a
              className="mt-5 inline-flex items-center gap-2 text-xs text-primary"
              href="login.php"
            >
              <ArrowLeft size={13} />
              Voltar ao login
            </a>
          )}
        </section>
        <footer className="sl-access-footer">
          <a href="index.php">Voltar ao site</a>
          <p>Grupo Se Ligue · Painel da equipe</p>
        </footer>
      </div>
    </main>
  );
}
