import { createFileRoute, Link, useNavigate } from '@tanstack/react-router';
import { useState } from 'react';
import { Activity, ArrowLeft, ArrowRight, Check, Clipboard, FlaskConical, Hash, Layers3, ListOrdered, LockKeyhole, ShieldCheck, WandSparkles } from 'lucide-react';
import { formatFixtureCard, generateFromMatrix, getFixtureMatrixReference } from '@/lib/simulation';
import { stageGeneratedRecords } from '@/lib/generator-store';

export const Route = createFileRoute('/gerador')({
  head: () => ({ meta: [
    { title: 'Pulse — Gerador de registros fictícios' },
    { name: 'description', content: 'Gere 1.000 ou 5.000 cartões fictícios em formato numérico para usar no simulador.' },
    { property: 'og:title', content: 'Pulse — Gerador de registros fictícios' },
    { property: 'og:description', content: 'Crie lotes de cartões fictícios para simulação local.' },
    { property: 'og:type', content: 'website' },
    { name: 'twitter:card', content: 'summary_large_image' },
  ] }),
  component: GeneratorPage,
});

function GeneratorPage() {
  const navigate = useNavigate();
  const [mode, setMode] = useState<'reference' | 'fixture'>('reference');
  const [reference, setReference] = useState('');
  const [fixtureNumber, setFixtureNumber] = useState('');
  const [fixtureExpiry, setFixtureExpiry] = useState('');
  const [count, setCount] = useState<1000 | 5000>(1000);
  const [records, setRecords] = useState('');
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);
  const preview = formatFixtureCard('SIM-427316');
  const generatedCount = records ? records.split('\n').length : 0;

  function generate(event: React.FormEvent) {
    event.preventDefault();
    try {
      const matrix = mode === 'reference' ? reference : getFixtureMatrixReference(fixtureNumber, fixtureExpiry);
      setRecords(generateFromMatrix(matrix, count));
      setError('');
      setCopied(false);
    } catch (cause) {
      setRecords('');
      setError(cause instanceof Error ? cause.message : 'Confira a referência da matriz.');
    }
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(records);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setError('Não foi possível copiar. Permita o acesso à área de transferência no navegador.');
    }
  }

  function sendToSimulator() {
    stageGeneratedRecords(records);
    void navigate({ to: '/' });
  }

  return (
    <div className="app-shell">
      <header className="topbar">
        <Link to="/" className="brand" aria-label="Pulse, início"><span className="brand-mark"><Activity size={23} strokeWidth={2.6}/></span>pulse<span className="brand-divider"/><span className="brand-caption">WORKSPACE</span></Link>
        <nav aria-label="Menu principal"><Link to="/" className="nav-link"><Layers3 size={15}/> Simulador</Link><Link to="/gerador" className="nav-link" activeProps={{ className: 'nav-active' }}><WandSparkles size={15}/> Gerador</Link></nav>
        <span className="sandbox-badge"><span className="status-dot"/> Ambiente de simulação</span>
      </header>

      <main>
        <div className="breadcrumb">Workspace <span>/</span> <span>Gerador fictício</span></div>
        <section className="page-heading">
          <div><div className="eyebrow"><span/> PREPARE SEU PRÓXIMO LOTE</div><h1>Gerador de lotes</h1><p>Crie 1.000 ou 5.000 cartões exclusivamente fictícios para experimentar a simulação em escala.</p></div>
          <Link to="/" className="button secondary help-button"><ArrowLeft size={15}/> Voltar ao simulador</Link>
        </section>

        <div className="safety-banner"><div className="safety-icon"><ShieldCheck size={21}/></div><div><strong>Cartões fictícios para a simulação.</strong><p>Cada linha tem 16 dígitos, validade no formato MM/AA e código de três dígitos.</p></div><span className="safe-label"><LockKeyhole size={12}/> GERAÇÃO LOCAL</span></div>

        <div className="generator-grid">
          <section className="panel generator-config" aria-labelledby="generator-title">
            <div className="panel-heading"><div className="panel-title"><Hash size={18}/><h2 id="generator-title">Configurar cartões fictícios</h2></div><span className="small-badge">{count.toLocaleString('pt-BR')} IDS</span></div>
            <form className="generator-form" onSubmit={generate}>
              <label htmlFor="matrix-mode">Origem da matriz</label>
              <div className="select-wrap generator-count">
                <select id="matrix-mode" value={mode} onChange={(event) => {
                  setMode(event.target.value === 'fixture' ? 'fixture' : 'reference');
                  setError('');
                }}>
                  <option value="reference">Referência de 6 dígitos</option>
                  <option value="fixture">Cartão fictício do Pulse</option>
                </select>
              </div>
              {mode === 'reference' ? <>
                <label htmlFor="matrix-reference">Referência de 6 dígitos</label>
                <div className="prefix-input-wrap">
                  <input id="matrix-reference" value={reference} onChange={(event) => { setReference(event.target.value); setError(''); }} inputMode="numeric" autoComplete="off" maxLength={6} placeholder="Ex.: 123456" aria-describedby="matrix-hint" required/>
                </div>
                <p id="matrix-hint">A referência define a lista. Os números gerados começam com o prefixo fictício 9971.</p>
              </> : <>
                <label htmlFor="fixture-number">Número fictício gerado pelo Pulse</label>
                <div className="prefix-input-wrap">
                  <input id="fixture-number" value={fixtureNumber} onChange={(event) => { setFixtureNumber(event.target.value); setError(''); }} inputMode="numeric" autoComplete="off" maxLength={19} placeholder={preview.split(' | ')[0]} required/>
                </div>
                <label htmlFor="fixture-expiry">Validade</label>
                <div className="prefix-input-wrap">
                  <input id="fixture-expiry" value={fixtureExpiry} onChange={(event) => { setFixtureExpiry(event.target.value); setError(''); }} autoComplete="off" maxLength={5} placeholder="MM/AA" required/>
                </div>
              </>}
              <label htmlFor="generator-count">Quantidade de cartões fictícios</label>
              <div className="select-wrap generator-count"><select id="generator-count" value={count} onChange={(event) => setCount(Number(event.target.value) as 1000 | 5000)}><option value={1000}>1.000 registros aleatórios</option><option value={5000}>5.000 registros aleatórios</option></select></div>
              <div className="generator-preview" aria-live="polite"><span>Prévia do formato</span><code>{preview}</code></div>
              {error && <p className="error-message" role="alert">{error}</p>}
              <button className="button primary generator-submit" type="submit"><WandSparkles size={16}/> Gerar {count.toLocaleString('pt-BR')} aleatórios <ArrowRight size={15}/></button>
              <p className="local-note"><LockKeyhole size={11}/> Tudo acontece somente nesta sessão do navegador.</p>
            </form>
          </section>

          <section className="panel generator-output" aria-labelledby="output-title">
            <div className="panel-heading"><div className="panel-title"><ListOrdered size={18}/><h2 id="output-title">Registros gerados</h2></div><span className="small-badge">{generatedCount.toLocaleString('pt-BR')} REGISTROS</span></div>
            <div className="generator-output-content">
              <div className="label-row"><label htmlFor="generated-records">Seu lote fictício</label><span>Um registro por linha</span></div>
              <textarea id="generated-records" className="generated-textarea" value={records} readOnly spellCheck={false} placeholder={`Número de teste | Validade | Código\n\nExemplo:\n${formatFixtureCard('SIM-427316')}`} aria-live="polite"/>
              <div className="generator-actions"><button className="button secondary" type="button" disabled={!records} onClick={copy}>{copied ? <Check size={15}/> : <Clipboard size={15}/>} {copied ? 'Lista copiada' : 'Copiar lista'}</button><button className="button primary" type="button" disabled={!records} onClick={sendToSimulator}>Usar no simulador <ArrowRight size={15}/></button></div>
            </div>
          </section>
        </div>

        <section className="bottom-note"><div className="bottom-note-icon"><FlaskConical size={22}/></div><div><strong>Dados inventados para testes seguros.</strong><p>Use o lote no simulador para explorar resultados fictícios em todas as suas gateways.</p></div><span>SEM DADOS BANCÁRIOS <ArrowRight size={13}/></span></section>
        <footer><span>© {new Date().getFullYear()} Pulse <span className="footer-separator">/</span> Um espaço seguro para testar.</span><span><span className="status-dot"/> Processamento local <span className="footer-separator">·</span> v1.0</span></footer>
      </main>
    </div>
  );
}
