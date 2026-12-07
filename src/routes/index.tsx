import { createFileRoute, Link } from '@tanstack/react-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Activity, ArrowDown, ArrowRight, Check, CheckCheck, ChevronDown, CircleCheck, CircleHelp, CircleX, Clipboard, Code2, FileText, FlaskConical, Layers3, ListFilter, LockKeyhole, Pause, Play, ShieldCheck, Trash2, WandSparkles, X, Zap } from 'lucide-react';
import { parseRecords, planRun, simulateBatch, carryResults, type SimResult, type SimGateway, type PanelKey } from '@/lib/simulation';
import { consumeGeneratedRecords } from '@/lib/generator-store';

export const Route = createFileRoute('/')({
  head: () => ({ meta: [
    { title: 'Pulse — Simulador em lote' },
    { name: 'description', content: 'Um espaço seguro para simular testes em lote com dados inteiramente fictícios. Sem cartões reais e sem cobranças.' },
    { property: 'og:title', content: 'Pulse — Simulador em lote' },
    { property: 'og:description', content: 'Teste fluxos. Explore resultados. Tudo em um ambiente de simulação.' },
    { property: 'og:type', content: 'website' },
    { name: 'twitter:card', content: 'summary_large_image' },
  ] }),
  component: Index,
});
const format = (n: number) => n.toLocaleString('pt-BR');

function Index() {
  const [input, setInput] = useState('');
  const [gateways, setGateways] = useState<SimGateway[]>([{ id: 1, name: 'Gateway 01', enabled: true }]);
  const [gatewayName, setGatewayName] = useState('');
  const gatewaySequence = useRef(2);
  const activeGateways = gateways.filter((gateway) => gateway.enabled);
  function addGateway() {
    const name = gatewayName.trim();
    if (!/^[\p{L}\p{N} _-]{1,32}$/u.test(name)) { setError('Use um nome fictício de até 32 letras, números, espaços, hífens ou sublinhados. Não insira URLs ou chaves.'); return; }
    if (gateways.some((gateway) => gateway.name.toLocaleLowerCase() === name.toLocaleLowerCase())) { setError('Já existe uma gateway com esse nome.'); return; }
    setGateways((prev) => [...prev, { id: gatewaySequence.current++, name, enabled: true }]);
    setGatewayName(''); setError('');
  }
  const [results, setResults] = useState<SimResult[]>([]);
  const [open, setOpen] = useState<Record<PanelKey, boolean>>({ approved: false, declined: false });
  const [kept, setKept] = useState<Record<PanelKey, SimResult[]>>({ approved: [], declined: [] });
  const [queue, setQueue] = useState<string[]>([]);
  const [running, setRunning] = useState(false);
  const [started, setStarted] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [speed, setSpeed] = useState(50);
  const [error, setError] = useState('');
  const [help, setHelp] = useState(false);
  const [copied, setCopied] = useState('');
  const [ready, setReady] = useState(false);
  const helpRef = useRef<HTMLDialogElement>(null);
  const { runApproved, runDeclined, gatewayTotals } = useMemo(() => {
    const runApproved: SimResult[] = [];
    const runDeclined: SimResult[] = [];
    const gatewayTotals = new Map<string, { processed: number; approved: number }>();

    for (const result of results) {
      if (result.approved) runApproved.push(result);
      else runDeclined.push(result);

      if (result.gateway === undefined) continue;
      const totals = gatewayTotals.get(result.gateway) ?? { processed: 0, approved: 0 };
      totals.processed += 1;
      totals.approved += Number(result.approved);
      gatewayTotals.set(result.gateway, totals);
    }

    return { runApproved, runDeclined, gatewayTotals };
  }, [results]);
  const approved = useMemo(() => [...kept.approved, ...runApproved], [kept.approved, runApproved]);
  const declined = [...kept.declined, ...runDeclined];
  const total = queue.length;
  const totalTests = total * activeGateways.length;
  const complete = totalTests > 0 && results.length >= totalTests;
  const progress = totalTests ? Math.floor(results.length / totalTests * 100) : 0;
  const lines = useMemo(() => input.split(/\r?\n/).filter((line) => line.trim()).length, [input]);
  const locked = started && results.length < totalTests;

  useEffect(() => { setReady(true); }, []);
  useEffect(() => {
    const generated = consumeGeneratedRecords();
    if (generated) setInput(generated);
  }, []);
  useEffect(() => {
    if (help) helpRef.current?.showModal();
    else helpRef.current?.close();
  }, [help]);
  useEffect(() => {
    if (!running) return;
    const activeCount = gateways.filter((gateway) => gateway.enabled).length || 1;
    const timer = window.setInterval(() => {
      setResults((prev) => {
        const done = Math.floor(prev.length / activeCount);
        return [...prev, ...simulateBatch(queue.slice(done, done + speed), gateways)];
      });
      setElapsed((prev) => prev + 0.1);
    }, 100);
    return () => window.clearInterval(timer);
  }, [running, queue, speed, gateways]);
  useEffect(() => {
    if (running && totalTests > 0 && results.length >= totalTests) setRunning(false);
  }, [results.length, running, totalTests]);

  function start() {
    if (locked) { setRunning(true); return; }
    try {
      const records = parseRecords(input);
      planRun(records, gateways);
      // As aprovadas se acumulam entre testes; as reprovadas se apagam quando um novo teste começa.
      setKept((prev) => carryResults(prev, { approved: runApproved, declined: runDeclined }));
      setOpen({ approved: false, declined: false });
      setError(''); setQueue(records); setResults([]); setElapsed(0); setStarted(true); setRunning(true);
    } catch (e) { setError(e instanceof Error ? e.message : 'Confira a lista.'); }
  }
  function reset() {
    setRunning(false); setStarted(false); setQueue([]); setResults([]); setElapsed(0); setError('');
    setKept({ approved: [], declined: [] }); setOpen({ approved: false, declined: false });
  }
  function togglePanel(key: PanelKey) {
    setOpen({ ...open, [key]: !open[key] });
  }
  async function copy(items: SimResult[], label: string) {
    try {
      await navigator.clipboard.writeText(items.map((r) => `${r.id} | ${r.gateway ?? 'Simulação'} | ${r.reason}`).join('\n'));
      setCopied(label); window.setTimeout(() => setCopied(''), 2000);
    } catch { setError('Não foi possível copiar. Permita o acesso à área de transferência no navegador.'); }
  }

  return (
    <div className="app-shell">
      <header className="topbar">
        <Link to="/" className="brand" aria-label="Pulse, início"><span className="brand-mark"><Activity size={23} strokeWidth={2.6}/></span>pulse<span className="brand-divider"/><span className="brand-caption">WORKSPACE</span></Link>
        <nav aria-label="Menu principal"><Link to="/" className="nav-link" activeProps={{ className: 'nav-active' }} activeOptions={{ exact: true }}><Layers3 size={15}/> Simulador</Link><Link to="/gerador" className="nav-link" activeProps={{ className: 'nav-active' }}><WandSparkles size={15}/> Gerador</Link><button onClick={() => setHelp(true)}><CircleHelp size={15}/> Como funciona</button></nav>
        <span className="sandbox-badge"><span className="status-dot"/> Ambiente de simulação</span>
      </header>

      <main>
        <div className="breadcrumb">Workspace <span>/</span> <span>Simulador em lote</span></div>
        <section className="page-heading">
          <div><div className="eyebrow"><span/> SEU LABORATÓRIO DE TESTES</div><h1>Teste fluxos. <span>Não limites.</span></h1><p>Simule em escala, acompanhe cada resultado e mantenha tudo sob controle.</p></div>
          <button className="button secondary help-button" onClick={() => setHelp(true)}><FileText size={15}/> Guia rápido <ArrowRight size={14}/></button>
        </section>

        <div className="safety-banner"><div className="safety-icon"><ShieldCheck size={21}/></div><div><strong>100% simulação. Zero transações reais.</strong><p>Este espaço usa apenas identificadores fictícios. Não insira números de cartões ou dados pessoais.</p></div><span className="safe-label"><LockKeyhole size={12}/> AMBIENTE SEGURO</span></div>

        <section className="stats-grid" aria-label="Resumo da simulação">
          <Stat label="Total de registros" value={started ? total : lines} icon={<Layers3 size={19}/>} detail="Registros na sua lista" tone="neutral"/>
          <Stat label="Aprovadas" value={approved.length} icon={<CircleCheck size={19}/>} detail={kept.approved.length ? `${format(kept.approved.length)} de testes anteriores` : 'Resultados positivos simulados'} tone="success"/>
          <Stat label="Reprovadas" value={declined.length} icon={<CircleX size={19}/>} detail="Resultados negativos simulados" tone="danger"/>
          <Stat label="Na fila" value={started ? Math.max(0, totalTests - results.length) : lines * activeGateways.length} icon={<ListFilter size={19}/>} detail="Testes aguardando" tone="accent"/>
        </section>

        <section className="panel gateway-panel" aria-label="Gateways fictícias">
          <div className="panel-heading"><div className="panel-title"><Layers3 size={18}/><h2>Gateways fictícias</h2></div><span className="small-badge">{activeGateways.length} ATIVAS</span></div>
          <div className="gateway-content">
            <p className="gateway-description">Cada registro é testado em todas as gateways ativas, uma após outra. Com 10 gateways, 1.000 registros geram 10.000 testes — todos fictícios.</p>
            <form className="gateway-form" onSubmit={(event) => { event.preventDefault(); addGateway(); }}>
              <div><label htmlFor="gateway-name">Nome da gateway fictícia</label><input id="gateway-name" value={gatewayName} maxLength={32} disabled={started} onChange={(event) => setGatewayName(event.target.value)} placeholder="Ex.: Gateway 02" autoComplete="off" aria-describedby="gateway-hint"/></div>
              <button className="button secondary" type="submit" disabled={started}>Adicionar gateway</button>
            </form>
            <p className="gateway-hint" id="gateway-hint">Somente nomes de teste. Não adicione URLs, chaves ou credenciais. {started ? 'Use “Limpar tudo” para alterar as gateways.' : 'Ative ou desative as gateways antes de iniciar.'}</p>
            <div className="gateway-list">{gateways.map((gateway) => {
              const { processed, approved: positives } = gatewayTotals.get(gateway.name) ?? { processed: 0, approved: 0 };
              const share = gateway.enabled ? total : 0;
              const shareProgress = share ? Math.min(100, Math.floor(processed / share * 100)) : 0;
              return <div className="gateway-card" key={gateway.id} role="group" aria-label={gateway.name}>
                <div className="gateway-card-heading"><strong>{gateway.name}</strong><button className="gateway-remove" aria-label={`Remover ${gateway.name}`} disabled={started} onClick={() => setGateways((prev) => prev.filter((item) => item.id !== gateway.id))}><Trash2 size={14}/></button></div>
                <label className="gateway-toggle"><input type="checkbox" checked={gateway.enabled} disabled={started} onChange={(event) => setGateways((prev) => prev.map((item) => item.id === gateway.id ? { ...item, enabled: event.target.checked } : item))}/>{gateway.enabled ? 'Ativa na simulação' : 'Desativada'}</label>
                <div className="gateway-totals"><span>{format(processed)} processados</span><span>{format(positives)} aprovadas · {format(processed - positives)} reprovadas</span></div>
                <div className="gateway-bar" aria-hidden="true"><div style={{ width: `${shareProgress}%` }}/></div>
                <span className="gateway-share">{share ? `Testado em ${format(processed)} de ${format(share)} registros` : 'Desativada nesta simulação'}</span>
              </div>;
            })}</div>
            {!gateways.length && <p className="gateway-description">Nenhuma gateway adicionada. Adicione uma para simular.</p>}
          </div>
        </section>

        <div className="workspace-grid">
          <section className="panel input-panel">
            <div className="panel-heading"><div className="panel-title"><Code2 size={18}/><h2>Entrada de registros</h2></div><span className="small-badge">LOTE</span></div>
            <div className="input-content"><div className="label-row"><label htmlFor="records">Sua lista de testes</label><span>Um registro por linha</span></div>
              <div className="editor"><div className="editor-gutter" aria-hidden="true">{Array.from({ length: 12 }, (_, i) => <span key={i}>{String(i + 1).padStart(2, '0')}</span>)}</div><textarea id="records" value={input} disabled={locked} onChange={(e) => { setInput(e.target.value); setError(''); }} spellCheck={false} placeholder={'SIM-000001\nSIM-000002\nSIM-000003\n\nCole seus identificadores fictícios aqui...'} aria-describedby="format-hint"/></div>
              <div className="editor-footer"><span><span className="status-dot"/>{format(lines)} registros</span><span>Até 10.000 por lote</span></div>
              <div className="format-note" id="format-hint"><Code2 size={14}/><span>Formato aceito: <code>SIM-000001</code></span><button title="Entenda o formato" aria-label="Entenda o formato" onClick={() => setHelp(true)}><CircleHelp size={14}/></button></div>
              <Link className="generate-button" to="/gerador" aria-disabled={locked} onClick={(event) => { if (locked) event.preventDefault(); }}><WandSparkles size={16}/> Abrir gerador de registros fictícios <ArrowRight size={15}/></Link>
              <div className="config-row"><span><Zap size={15}/> Velocidade de simulação</span><div className="select-wrap"><select aria-label="Velocidade de simulação" value={speed} onChange={(e) => setSpeed(Number(e.target.value))}><option value={10}>Moderada</option><option value={50}>Rápida</option><option value={200}>Muito rápida</option></select><ChevronDown size={12}/></div></div>
              {error && <p className="error-message" role="alert">{error}</p>}
              <div className="input-actions"><button className="button primary" disabled={!ready} onClick={running ? () => setRunning(false) : start}>{running ? <Pause size={15} fill="currentColor"/> : <Play size={15} fill="currentColor"/>}{running ? 'Pausar simulação' : locked ? 'Continuar simulação' : 'Iniciar simulação'}</button><button className="button icon-button" title="Limpar tudo" aria-label="Limpar tudo" onClick={() => { reset(); setInput(''); }}><Trash2 size={17}/></button></div>
              <p className="local-note"><LockKeyhole size={11}/> Seus dados ficam apenas nesta sessão do navegador.</p>
            </div>
          </section>

          <section className="results-workspace" aria-label="Resultados">
            <div className="panel execution-panel"><div className="execution-title"><span className={running ? 'live-indicator running' : 'live-indicator'}><span/></span><strong>{running ? 'Simulação em andamento' : complete ? 'Simulação concluída' : locked ? 'Simulação pausada' : 'Pronto para começar'}</strong><span className="execution-state">{running ? 'EM EXECUÇÃO' : complete ? 'CONCLUÍDO' : locked ? 'PAUSADO' : 'EM ESPERA'}</span></div><div className="progress-label"><span>{format(results.length)} de {format(totalTests)} testes</span><strong>{progress}%</strong></div><div className="progress-track" role="progressbar" aria-label="Progresso da simulação" aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100}><div style={{ width: `${progress}%` }}/></div><div className="execution-bottom"><span><Activity size={12}/> {running ? `${format(speed * 10 * activeGateways.length)} testes/s` : 'Aguardando sua próxima ação'}</span><span>Tempo decorrido <b>{elapsed.toFixed(1)}s</b></span></div></div>
            <ResultPanel title="Aprovadas" items={approved} positive open={open.approved} onToggle={() => togglePanel('approved')} keptCount={kept.approved.length} copied={copied === 'approved'} onCopy={() => copy(approved, 'approved')}/>
            <ResultPanel title="Reprovadas" items={declined} positive={false} open={open.declined} onToggle={() => togglePanel('declined')} keptCount={kept.declined.length} copied={copied === 'declined'} onCopy={() => copy(declined, 'declined')}/>
          </section>
        </div>
        <section className="bottom-note"><div className="bottom-note-icon"><FlaskConical size={22}/></div><div><strong>Feito para experimentar. Pensado para aprender.</strong><p>Os resultados são fictícios e não representam a validade ou aprovação de qualquer cartão real.</p></div><span>SEM CONEXÃO COM BANCOS <ArrowDown size={13}/></span></section>
        <footer><span>© {new Date().getFullYear()} Pulse <span className="footer-separator">/</span> Um espaço seguro para testar.</span><span><span className="status-dot"/> Processamento local <span className="footer-separator">·</span> v1.0</span></footer>
      </main>
      <dialog ref={helpRef} className="help-dialog" onCancel={() => setHelp(false)} onClick={(e) => { if (e.target === e.currentTarget) setHelp(false); }}><div className="dialog-heading"><div className="panel-title"><FlaskConical size={20}/><h2>Seu primeiro teste, em segundos.</h2></div><button className="button icon-button" onClick={() => setHelp(false)} aria-label="Fechar guia"><X size={18}/></button></div><p>Um laboratório local e inteiramente fictício. Não há conexões com bancos ou serviços de pagamento.</p><ol><li><b>Prepare sua lista.</b> Abra a aba “Gerador” para criar 1.000 ou 5.000 identificadores aleatórios ou cole registros de SIM-000000 a SIM-999999, um por linha.</li><li><b>Configure suas gateways fictícias.</b> Adicione nomes e ative as gateways. Cada registro será testado em todas elas, uma após outra. Nenhum serviço real é conectado.</li><li><b>Inicie a simulação.</b> Processe até 10.000 registros por lote — até 100.000 testes. Você pode pausar e continuar quando quiser.</li><li><b>Explore os resultados.</b> As listas ficam minimizadas: clique no título para abrir e ver. As aprovadas se acumulam entre testes; as reprovadas se apagam quando um novo teste começa.</li></ol><div className="dialog-note"><ShieldCheck size={18}/><span>A classificação é fictícia e determinística: cada gateway tem seu próprio turno sobre o mesmo registro, então um mesmo identificador pode ser aprovado em uma e reprovado em outra. Recarregar a página apaga esta sessão.</span></div><button className="button primary" onClick={() => setHelp(false)}>Entendi, vamos testar <ArrowRight size={15}/></button></dialog>
    </div>
  );
}
function Stat({ label, value, icon, detail, tone }: { label: string; value: number; icon: React.ReactNode; detail: string; tone: string }) {
  return <div className={`stat-card ${tone}`}><div className="stat-top"><span>{label}</span><span className="stat-icon">{icon}</span></div><strong className="stat-number">{format(value).padStart(2, '0')}</strong><span className="stat-detail">{detail}</span></div>;
}
function ResultPanel({ title, items, positive, copied, onCopy, open, onToggle, keptCount }: { title: string; items: SimResult[]; positive: boolean; copied: boolean; onCopy: () => void; open: boolean; onToggle: () => void; keptCount: number }) {
  const Icon = positive ? CheckCheck : X;
  const bodyId = `result-body-${positive ? 'approved' : 'declined'}`;
  return <div className={`panel result-panel ${positive ? 'success' : 'danger'} ${open ? 'open' : ''}`}><div className="panel-heading"><button className="panel-toggle" type="button" aria-expanded={open} aria-controls={bodyId} onClick={onToggle}><Icon className="panel-icon" size={17}/><span className="panel-title-text">{title}</span><span className="result-count">{format(items.length)}</span><ChevronDown className="panel-chevron" size={14}/></button><div className="result-tools"><span>{open ? 'SIMULADO' : items.length ? 'CLIQUE PARA VER' : 'MINIMIZADO'}</span><button title={copied ? 'Copiado!' : `Copiar ${title.toLowerCase()}`} aria-label={`Copiar ${title.toLowerCase()}`} disabled={!items.length} onClick={onCopy}>{copied ? <Check size={14}/> : <Clipboard size={14}/>}</button></div></div><div id={bodyId} className={`result-body ${items.length ? 'has-results' : ''}`} hidden={!open} role="log" aria-label={`Lista de ${title.toLowerCase()}`} tabIndex={0}>{items.length ? <><div className="result-list">{items.slice(-100).map((r, i) => <div className="result-row" key={`${r.id}-${i}`}><span><Icon size={12}/>{r.id}</span><span className="result-detail"><b>{r.gateway}</b>{r.reason}</span></div>)}</div>{items.length > 100 && <div className="result-truncated">Exibindo os últimos 100 resultados. Copie para obter os {format(items.length)}.</div>}</> : <div className="empty-results"><div className="empty-icon"><Icon size={21}/></div><strong>Nenhuma {positive ? 'aprovada' : 'reprovada'} por aqui. Ainda.</strong><p>Os resultados {positive ? 'aprovados' : 'reprovados'} aparecerão aqui durante a simulação.</p></div>}</div><div className="result-footer" hidden={!open}><span className="status-dot"/>{items.length ? `${format(items.length)} resultados fictícios · apenas nesta sessão${keptCount ? ` · ${format(keptCount)} de testes anteriores` : ''}` : 'Aguardando resultados da simulação'}</div></div>;
}
