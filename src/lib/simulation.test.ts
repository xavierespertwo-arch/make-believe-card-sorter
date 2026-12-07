import { describe, expect, it } from 'vitest';
import { generateRecords, parseRecords, simulateRecord } from './simulation';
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
});
