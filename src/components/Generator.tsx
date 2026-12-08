import { useState } from 'react';
import { detectBrand, generateCard, luhnValid } from '../lib/luhn';
import { setPending } from '../lib/pending';

const OPTIONS = [10, 100, 1000, 5000];

export default function Generator({ onSend }: { onSend: () => void }) {
  const [bin, setBin] = useState('');
  const [amount, setAmount] = useState(100);
  const [output, setOutput] = useState('');
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);

  const brand = bin.trim() ? detectBrand(bin.trim()) : null;

  function generate() {
    const value = bin.trim();
    if (!/^\d{6,8}$/.test(value)) return setError('Use uma raiz de 6 a 8 dígitos.');
    const detected = detectBrand(value);
    if (!detected) return setError('Raiz sem bandeira conhecida.');
    const lines = Array.from({ length: amount }, () => {
      const card = generateCard(value, detected);
      return `${card.number}|${String(card.expMonth).padStart(2, '0')}|${String(card.expYear).padStart(2, '0')}|${card.cvc}`;
    });
    setOutput(lines.join('\n'));
    setError('');
  }

  async function copy() {
    await navigator.clipboard.writeText(output);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  }

  function send() {
    const unique = [...new Set(output.split('\n').map((line) => line.split('|')[0]!.slice(0, 8)))];
    setPending(unique.map((value) => `${value}|${detectBrand(value) ?? ''}`).join('\n'));
    onSend();
  }

  return (
    <>
      <h1>Gere com dígito <span>correto.</span></h1>
      <p className="lead">O número passa no Luhn e na regra de tamanho da bandeira, com validade futura e CVV no formato certo.</p>
      <section className="panel">
        <div className="panel-head"><span>Parâmetros</span>{brand && <span className="badge">{brand}</span>}</div>
        <div className="panel-body">
          <input value={bin} onChange={(event) => { setBin(event.target.value); setError(''); }} placeholder="Raiz de 6 a 8 dígitos. Ex.: 401110" inputMode="numeric" autoComplete="off" />
          <div className="row">
            {OPTIONS.map((option) => (
              <button key={option} className={amount === option ? 'btn primary' : 'btn'} onClick={() => setAmount(option)}>{option}</button>
            ))}
          </div>
          {error && <p className="error">{error}</p>}
          <div className="row">
            <button className="btn primary" onClick={generate}>Gerar</button>
            <button className="btn" onClick={copy} disabled={!output}>{copied ? 'Copiado' : 'Copiar'}</button>
            <button className="btn" onClick={send} disabled={!output}>Enviar ao painel</button>
          </div>
        </div>
      </section>
      {output && (
        <section className="panel">
          <div className="panel-head"><span>Prévia</span><span className="badge">{output.split('\n').length} registros</span></div>
          <div className="log" style={{ padding: 12 }}>
            {output.split('\n').slice(0, 200).map((line) => {
              const [number = ''] = line.split('|');
              return <div key={line} style={{ opacity: luhnValid(number) ? 1 : 0.5 }}>{line}</div>;
            })}
          </div>
        </section>
      )}
    </>
  );
}
