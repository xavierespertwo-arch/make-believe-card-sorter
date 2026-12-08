import { useEffect, useMemo, useState } from 'react';
import { detectBrand, generateCard, maskCard, type Card } from '../lib/luhn';
import { GATEWAYS, getStripeKey, runGateway, setStripeKey, type GatewayKind } from '../lib/gateways';
import { consumePending } from '../lib/pending';
import { wilsonLower } from '../lib/stats';

type BinEntry = { bin: string; brand: string };
type Row = { bin: string; gateway: GatewayKind; card: string; status: string; code: string | null; recognition: string };

const MAX_TESTS = 600;

export function parseBins(value: string): BinEntry[] {
  return value.split(/\r?\n/).map((line) => line.trim()).filter(Boolean).map((line) => {
    const [bin = '', brand = ''] = line.split(/[|;,\t]+/).map((part) => part.trim());
    return { bin, brand: brand.toLowerCase() || detectBrand(bin) || '' };
  }).filter((entry) => /^\d{6,8}$/.test(entry.bin) && Boolean(detectBrand(entry.bin.padEnd(16, '0'))));
}

export default function Panel() {
  const [bins, setBins] = useState<BinEntry[]>([]);
  const [binText, setBinText] = useState('');
  const [count, setCount] = useState(10);
  const [enabled, setEnabled] = useState<GatewayKind[]>(['stripe']);
  const [pk, setPk] = useState('');
  const [rows, setRows] = useState<Row[]>([]);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setPk(getStripeKey());
    const pending = consumePending();
    if (pending) setBinText(pending);
  }, []);

  const planned = bins.length * count * enabled.length;

  function toggle(kind: GatewayKind) {
    setEnabled((prev) => (prev.includes(kind) ? prev.filter((item) => item !== kind) : [...prev, kind]));
  }

  async function start() {
    setError('');
    if (!bins.length) return setError('Adicione pelo menos uma BIN.');
    if (!enabled.length) return setError('Escolha pelo menos uma gateway.');
    if (enabled.includes('stripe') && !getStripeKey()) return setError('Informe a chave publicável do Stripe.');
    if (planned > MAX_TESTS) return setError(`Isso daria ${planned} testes. O limite é ${MAX_TESTS}.`);

    setRunning(true);
    const collected: Row[] = [];
    for (const entry of bins) {
      for (let index = 0; index < count; index += 1) {
        const card: Card = generateCard(entry.bin, entry.brand);
        for (const kind of enabled) {
          const outcome = await runGateway(kind, card);
          collected.push({ bin: entry.bin, gateway: kind, card: maskCard(card.number), status: outcome.status, code: outcome.code, recognition: outcome.recognition });
          setRows([...collected]);
        }
        await new Promise((resolve) => window.setTimeout(resolve, 150));
      }
    }
    setRunning(false);
  }

  const ranking = useMemo(() => {
    const groups = new Map<string, { bin: string; gateway: GatewayKind; total: number; approved: number; recognized: number }>();
    for (const row of rows) {
      const key = `${row.bin}|${row.gateway}`;
      const group = groups.get(key) ?? { bin: row.bin, gateway: row.gateway, total: 0, approved: 0, recognized: 0 };
      group.total += 1;
      if (row.status === 'approved') group.approved += 1;
      if (row.recognition === 'recognized' || row.recognition === 'approved') group.recognized += 1;
      groups.set(key, group);
    }
    return [...groups.values()].filter((group) => group.total >= 3)
      .map((group) => ({ ...group, approval: group.approved / group.total, recognition: group.recognized / group.total, score: wilsonLower(group.approved, group.total) }))
      .sort((a, b) => b.score - a.score);
  }, [rows]);

  const contrast = useMemo(() => {
    const byBin = new Map<string, typeof ranking>();
    for (const item of ranking) byBin.set(item.bin, [...(byBin.get(item.bin) ?? []), item]);
    return [...byBin.entries()].filter(([, list]) => list.length > 1).map(([bin, list]) => {
      const sorted = [...list].sort((a, b) => b.approval - a.approval);
      const best = sorted[0]!;
      const worst = sorted[sorted.length - 1]!;
      return { bin, best, worst, delta: best.approval - worst.approval };
    }).filter((item) => item.delta > 0).sort((a, b) => b.delta - a.delta);
  }, [ranking]);

  async function copySurvivors() {
    const unique = [...new Set(ranking.filter((item) => item.approved > 0).map((item) => item.bin))];
    await navigator.clipboard.writeText(unique.join('\n'));
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  }

  return (
    <>
      <h1>Descubra qual BIN <span>responde.</span></h1>
      <p className="lead">Cada cartão passa por todas as gateways ativas. O ranking usa limite inferior de Wilson.</p>
      <div className="banner"><div><b>Cartão gerado passa no Luhn, mas não existe no emissor.</b><p>Leia o reconhecimento: emissor que respondeu confirma BIN vivo. Aprovação só vale com cartão real.</p></div></div>

      <section className="panel">
        <div className="panel-head"><span>Chave publicável do Stripe</span></div>
        <div className="panel-body">
          <input value={pk} onChange={(event) => setPk(event.target.value)} onBlur={() => setStripeKey(pk)} placeholder="pk_test_... ou pk_live_..." autoComplete="off" />
          <p className="hint">Chave pública, guardada só no navegador. pk_test valida estrutura; pk_live recebe a resposta do emissor.</p>
        </div>
      </section>

      <section className="panel">
        <div className="panel-head"><span>BINs</span><span className="badge">{bins.length} na lista</span></div>
        <div className="panel-body">
          <textarea value={binText} onChange={(event) => setBinText(event.target.value)} spellCheck={false} placeholder={'401110|visa\n518163|mastercard'} />
          <div className="row">
            <button className="btn" onClick={() => setBins((prev) => [...prev, ...parseBins(binText)])}>Adicionar BINs</button>
            <button className="btn" onClick={() => { setBins([]); setRows([]); }}>Limpar</button>
            <span style={{ marginLeft: 'auto' }} className="row">
              <input type="number" min={1} max={200} value={count} onChange={(event) => setCount(Number(event.target.value))} style={{ width: 70 }} />
              <span className="hint">cartões por BIN</span>
            </span>
          </div>
          <div className="row">
            {GATEWAYS.map((gateway) => (
              <label key={gateway.kind} className="row">
                <input type="checkbox" checked={enabled.includes(gateway.kind)} onChange={() => toggle(gateway.kind)} style={{ width: 'auto' }} />
                {gateway.label}
              </label>
            ))}
          </div>
          <p className="hint">{planned} testes planejados · limite {MAX_TESTS}</p>
          {error && <p className="error">{error}</p>}
          <button className="btn primary" onClick={start} disabled={running}>{running ? 'Testando…' : 'Iniciar teste'}</button>
        </div>
      </section>

      {ranking.length > 0 && (
        <section className="panel">
          <div className="panel-head"><span>Ranking</span><button className="btn" onClick={copySurvivors}>{copied ? 'Copiado' : 'Copiar BINs aprovados'}</button></div>
          <table>
            <thead><tr><th>BIN</th><th>Gateway</th><th>n</th><th>Aprovação</th><th>Reconhec.</th><th>Wilson</th></tr></thead>
            <tbody>
              {ranking.map((item) => (
                <tr key={item.bin + item.gateway}>
                  <td>{item.bin}</td><td>{item.gateway}</td><td>{item.total}</td>
                  <td className={item.approval > 0 ? 'ok' : 'bad'}>{Math.round(item.approval * 100)}%</td>
                  <td>{Math.round(item.recognition * 100)}%</td>
                  <td>{item.score.toFixed(3)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}

      {contrast.length > 0 && (
        <section className="panel">
          <div className="panel-head"><span>Contraste entre gateways</span></div>
          <div className="panel-body">
            {contrast.map((item) => (
              <div key={item.bin} className="mono">{item.bin} — {item.best.gateway} {Math.round(item.best.approval * 100)}% vs {item.worst.gateway} {Math.round(item.worst.approval * 100)}%</div>
            ))}
          </div>
        </section>
      )}

      <section className="panel">
        <div className="panel-head"><span>Últimos resultados</span><span className="badge">{rows.length}</span></div>
        <div className="log">
          {rows.slice(-80).reverse().map((row, index) => (
            <div className="log-row" key={index}>
              <span className={`dot ${row.status === 'approved' ? 'ok' : row.status === 'declined' ? 'bad' : 'warn'}`} />
              <span>{row.card}</span><span>{row.gateway}</span><span>{row.status}</span>
              <span className="muted">{row.code ?? ''} · {row.recognition}</span>
            </div>
          ))}
        </div>
      </section>
    </>
  );
}
