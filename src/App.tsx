import { useState } from 'react';
import Panel from './components/Panel';
import Generator from './components/Generator';

export default function App() {
  const [tab, setTab] = useState<'painel' | 'gerador'>('painel');
  return (
    <div className="shell">
      <header className="topbar">
        <span className="brand">pulse<b>·</b>lab</span>
        <span className="badge">cartões gerados</span>
        <nav className="tabs">
          <button className={tab === 'painel' ? 'tab active' : 'tab'} onClick={() => setTab('painel')}>Painel</button>
          <button className={tab === 'gerador' ? 'tab active' : 'tab'} onClick={() => setTab('gerador')}>Gerador</button>
        </nav>
      </header>
      <main>{tab === 'painel' ? <Panel /> : <Generator onSend={() => setTab('painel')} />}</main>
    </div>
  );
}
