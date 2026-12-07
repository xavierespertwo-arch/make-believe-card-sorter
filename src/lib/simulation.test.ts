import { describe, expect, it } from 'vitest';
import { generateRecords, parseRecords, simulateRecord, simulateBatch } from './simulation';
describe('Simulação exclusivamente fictícia', () => {
  it('aceita lotes de 1.000 ou mais registros', () => {
    expect(parseRecords(generateRecords(1500))).toHaveLength(1500);
  });
  it('recusa qualquer dado que não seja um identificador fictício', () => {
    expect(() => parseRecords('1234567890123456|12|2030|123')).toThrow('Somente identificadores fictícios');
    expect(() => parseRecords('SIM-000001\ntexto')).toThrow();
  });
  it('separa resultados simulados de forma determinística', () => {
    const results = parseRecords(generateRecords()).map(simulateRecord);
    expect(results.filter((r) => r.approved)).toHaveLength(600);
    expect(results.filter((r) => !r.approved)).toHaveLength(400);
    expect(simulateRecord('SIM-000003').approved).toBe(false);
  });
  it('valida entrada vazia e limite do lote', () => {
    expect(() => parseRecords('  \n')).toThrow();
    expect(() => parseRecords(Array(10001).fill('SIM-000001').join('\n'))).toThrow('10.000');
  });
  it('distribui o lote entre gateways ativas sem duplicar registros e mantém os resultados', () => {
    const gateways = [
      { id: 1, name: 'Gateway 01', enabled: true },
      { id: 2, name: 'Gateway 02', enabled: false },
      { id: 3, name: 'Gateway 03', enabled: true },
    ];
    const records = parseRecords(generateRecords());
    const results = [...simulateBatch(records.slice(0, 51), 0, gateways), ...simulateBatch(records.slice(51), 51, gateways)];
    expect(results).toHaveLength(1000);
    expect(new Set(results.map((r) => r.id)).size).toBe(1000);
    expect(results.filter((r) => r.gateway === 'Gateway 01')).toHaveLength(500);
    expect(results.filter((r) => r.gateway === 'Gateway 03')).toHaveLength(500);
    expect(results[51]?.gateway).toBe('Gateway 03');
    expect(results.filter((r) => r.approved)).toHaveLength(600);
  });
  it('divide o lote em partes iguais quando há 10 gateways ativas', () => {
    const gateways = Array.from({ length: 10 }, (_, i) => ({ id: i + 1, name: `Gateway ${String(i + 1).padStart(2, '0')}`, enabled: true }));
    const results = simulateBatch(parseRecords(generateRecords()), 0, gateways);
    expect(results).toHaveLength(1000);
    for (const gateway of gateways) {
      expect(results.filter((r) => r.gateway === gateway.name)).toHaveLength(100);
    }
  });
  it('exige uma gateway ativa e permite executar com apenas uma', () => {
    expect(() => simulateBatch(['SIM-000001'], 0, [])).toThrow('Ative pelo menos uma');
    expect(() => simulateBatch(['SIM-000001'], 0, [{ id: 1, name: 'Gateway 01', enabled: false }])).toThrow('Ative pelo menos uma');
    expect(simulateBatch(['SIM-000001', 'SIM-000002'], 0, [{ id: 1, name: 'Gateway 01', enabled: true }]).map((r) => r.gateway)).toEqual(['Gateway 01', 'Gateway 01']);
  });
});
