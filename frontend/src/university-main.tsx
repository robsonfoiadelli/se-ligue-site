import React from 'react';
import { createRoot } from 'react-dom/client';
import { StudyApp } from './study-app';
import { boot } from './lib/api';
import './index.css';
class Boundary extends React.Component<any, any> {
  state = { error: false };
  static getDerivedStateFromError() {
    return { error: true };
  }
  render() {
    return this.state.error ? (
      <main className="mx-auto max-w-xl space-y-4 p-8">
        <h1 className="text-2xl font-bold">Não foi possível abrir suas atividades.</h1>
        <p>Recarregue a página. Os dados locais anteriores serão preservados.</p>
        <button className="rounded-lg border p-3" onClick={() => location.reload()}>
          Recarregar
        </button>
      </main>
    ) : (
      this.props.children
    );
  }
}
createRoot(document.getElementById('react-root')!).render(
  <Boundary>
    <StudyApp config={boot.study} brand={boot.brand} logo={boot.logo} />
  </Boundary>,
);
