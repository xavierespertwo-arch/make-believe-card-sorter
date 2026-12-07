import { describe, expect, it } from 'vitest';
import { carryResults, formatFixtureCard, generateFromMatrix, generateFromPrefix, getMatrixReference, generateRecords, parseRecords, planRun, previewMatrixRecord, simulateRecord, simulateBatch, type SimResult } from './simulation';

describe('Simulação exclusivamente fictícia', () => {
  it('aceita lotes de 1.000 ou mais registros', () => {
    expect(parseRecords(generateRecords(1500))).toHaveLength(1500);
  });
  it('gera exatamente 1.000 identificadores únicos e embaralhados a partir do prefixo fictício', () => {
    const records = parseRecords(generateFromPrefix('42'));
    expect(records).toHaveLength(1000);
    expect(new Set(records).size).toBe(1000);
    expect(records.every((record) => record.startsWith('SIM-42'))).toBe(true);
    expect(records).toEqual(parseRecords(generateFromPrefix('42')));
    expect(records.slice(0, 10)).not.toEqual(Array.from({ length: 10 }, (_, index) => `SIM-42${String(index).padStart(4, '0')}`));
  });
  it('gera 5.000 identificadores únicos quando o prefixo tem até 2 dígitos', () => {
    const records = parseRecords(generateFromPrefix('42', 5000));
    expect(records).toHaveLength(5000);
    expect(new Set(records).size).toBe(5000);
    expect(() => generateFromPrefix('999', 5000)).toThrow('1 ou 2 dígitos');
  });
  it('recusa prefixos vazios, longos ou não numéricos', () => {
    expect(() => generateFromPrefix('')).toThrow('1 a 3 dígitos');
    expect(() => generateFromPrefix('1234')).toThrow('1 a 3 dígitos');
    expect(() => generateFromPrefix('453201')).toThrow('1 a 3 dígitos');
    expect(() => generateFromPrefix('4x')).toThrow('1 a 3 dígitos');
  });
  it('recusa qualquer dado que não seja um identificador fictício', () => {
    expect(() => parseRecords('1234567890123456|12|2030|123')).toThrow('Somente identificadores fictícios');
    expect(() => parseRecords('SIM-000001\ntexto')).toThrow();
  });
  it('gera lotes únicos e reproduzíveis usando uma referência de seis dígitos', () => {
    const batch = generateFromMatrix('123456', 5000);
    const records = parseRecords(batch);
    expect(records).toHaveLength(5000);
    expect(new Set(records).size).toBe(5000);
    const lines = batch.split('\n');
    expect(lines.every((line) => /^123456-TESTE-\d{6} \| /.test(line))).toBe(true);
    expect(previewMatrixRecord('123456')).toBe(lines[0]);
    expect(lines.slice(0, 1000).join('\n')).toBe(generateFromMatrix('123456'));
    expect(generateFromMatrix('123456', 5000)).toBe(batch);
    expect(generateFromMatrix('012345')).not.toEqual(generateFromMatrix('123456'));
    expect(() => generateFromMatrix('12345')).toThrow('6 dígitos');
    expect(() => generateFromMatrix('1234567')).toThrow('6 dígitos');
  });

  it('usa seis dígitos ou combina 12 dígitos fictícios com a validade MMAA', () => {
    const [number, expiry] = formatFixtureCard('SIM-427316').split(' | ');
    const fragment = number!.slice(0, 12);
    const matrix = fragment.slice(0, 6);
    expect(getMatrixReference('012345')).toBe('012345');
    expect(getMatrixReference(`${fragment}${expiry!.replace('/', '')}`)).toBe(matrix);
    expect(getMatrixReference(`${fragment} | ${expiry}`)).toBe(matrix);
    expect(generateFromMatrix(getMatrixReference(matrix))).toBe(generateFromMatrix(matrix));
    expect(parseRecords(generateFromMatrix(matrix))).toHaveLength(1000);
    const [rooted, rootedExpiry] = previewMatrixRecord('453211').split(' | ');
    const compact = rooted!.replace(/\D/g, '') + rootedExpiry!.replace('/', '');
    expect(getMatrixReference(compact)).toBe('453211');
    expect(parseRecords(previewMatrixRecord('453211'))).toEqual([`SIM-${rooted!.slice(-6)}`]);
    expect(() => parseRecords(previewMatrixRecord('453211').replace(/\d{3}$/, '000'))).toThrow();
    expect(getMatrixReference('9971475718320928')).toBe('997147');
    expect(() => getMatrixReference(`${fragment}0034`)).toThrow('MMAA');
    expect(() => getMatrixReference(`${fragment}0934`)).toThrow('MMAA');
    expect(() => getMatrixReference('1234567890121230')).toThrow('cartão fictício');
    expect(() => getMatrixReference('1234567')).toThrow('seis dígitos');
  });

  it('gera o formato numérico completo para o cartão de teste', () => {
    const fixture = formatFixtureCard('SIM-427316');
    expect(/^[1-9]{16} \| (0[1-9]|1[0-2])\/\d{2} \| [1-9]{3}$/.test(fixture)).toBe(true);
    expect(parseRecords(formatFixtureCard('SIM-000000'))).toEqual(['SIM-000000']);
    expect(parseRecords(formatFixtureCard('SIM-999999'))).toEqual(['SIM-999999']);
  });

  it('importa 5.000 registros numéricos e força um dígito verificador inválido em todos', () => {
    const ids = parseRecords(generateFromPrefix('42', 5000));
    const fixtures = ids.map(formatFixtureCard);

    expect(new Set(fixtures.map((record) => record.split(' | ')[1])).size > 1).toBe(true);
    expect(new Set(fixtures.map((record) => record.split(' | ')[2])).size > 1).toBe(true);
    for (const fixture of fixtures) {
      const [number] = fixture.split(' | ');
      const sum = [...number].reverse().reduce((total, digit, position) => {
        const value = Number(digit) * (position % 2 === 0 ? 1 : 2);
        return total + (value > 9 ? value - 9 : value);
      }, 0);
      expect(sum % 10 === 0).toBe(false);
    }

    expect(parseRecords(fixtures.join('\r\n'))).toEqual(ids);
  });

  it('importa o formato compacto de registros fictícios e valida todos os campos', () => {
    const compact = '9959475718322561|0928|594';
    const spaced = '9959475718322561 | 09/28 | 594';
    expect(parseRecords(`${compact}\n${spaced}`)).toEqual(['SIM-427316', 'SIM-427316']);
    expect(parseRecords('9971475718322561|0928|594')).toEqual(['SIM-427316']);
    expect(() => parseRecords('9959475718322561|1028|594')).toThrow();
    expect(() => parseRecords('9959475718322561|0928|595')).toThrow();
    expect(() => parseRecords('9959475718322562|0928|594')).toThrow();
    expect(() => parseRecords('1234567890123456|0928|594')).toThrow();
  });

  it('aceita a mistura dos formatos fictícios e recusa mudanças nos campos numéricos', () => {
    expect(parseRecords(`SIM-000001\n${formatFixtureCard('SIM-000002')}\nXXXX XXXX XX00 0003 | MM/AA | ***`))
      .toEqual(['SIM-000001', 'SIM-000002', 'SIM-000003']);
    expect(() => parseRecords('0000000004273165 | 12/30 | 000')).toThrow();
    const fixture = formatFixtureCard('SIM-427316');
    expect(parseRecords('0000000004273160 | 12/30 | 000')).toEqual(['SIM-427316']);
    expect(parseRecords('9971475718322561 | 09/28 | 594')).toEqual(['SIM-427316']);
    expect(() => parseRecords(fixture.replace(/\d{2}\//, '00/'))).toThrow();
    expect(() => parseRecords(fixture.replace(/\d{3}$/, '000'))).toThrow();
  });

  it('separa resultados simulados de forma determinística', () => {
    const results = parseRecords(generateRecords()).map((id) => simulateRecord(id));
    expect(results.filter((r) => r.approved)).toHaveLength(600);
    expect(results.filter((r) => !r.approved)).toHaveLength(400);
    expect(simulateRecord('SIM-000003').approved).toBe(false);
  });
  it('valida entrada vazia e limite do lote', () => {
    expect(() => parseRecords('  \n')).toThrow();
    expect(() => parseRecords(Array(10001).fill('SIM-000001').join('\n'))).toThrow('10.000');
  });
  it('testa cada registro em todas as gateways cadastradas, uma após outra', () => {
    const gateways = [
      { id: 1, name: 'Gateway 01' },
      { id: 2, name: 'Gateway 02' },
      { id: 3, name: 'Gateway 03' },
    ];
    const records = parseRecords(generateRecords());
    const results = simulateBatch(records, gateways);
    expect(results).toHaveLength(3000);
    expect(results.filter((r) => r.gateway === 'Gateway 01')).toHaveLength(1000);
    expect(results.filter((r) => r.gateway === 'Gateway 03')).toHaveLength(1000);
    expect(results.filter((r) => r.gateway === 'Gateway 02')).toHaveLength(1000);
    expect(results.slice(0, 3).map((r) => r.gateway)).toEqual(['Gateway 01', 'Gateway 02', 'Gateway 03']);
    expect(results.filter((r) => r.approved)).toHaveLength(1800);
  });
  it('dá a cada gateway um veredicto próprio para o mesmo registro', () => {
    const gateways = [
      { id: 1, name: 'Gateway 01' },
      { id: 2, name: 'Gateway 02' },
    ];
    const results = simulateBatch(['SIM-000004'], gateways);
    expect(results[0]).toMatchObject({ gateway: 'Gateway 01', approved: false });
    expect(results[1]).toMatchObject({ gateway: 'Gateway 02', approved: true });
  });
  it('com 10 gateways cada uma testa todos os registros', () => {
    const gateways = Array.from({ length: 10 }, (_, i) => ({ id: i + 1, name: `Gateway ${String(i + 1).padStart(2, '0')}` }));
    const results = simulateBatch(parseRecords(generateRecords()), gateways);
    expect(results).toHaveLength(10000);
    for (const gateway of gateways) {
      const handled = results.filter((r) => r.gateway === gateway.name);
      expect(handled).toHaveLength(1000);
      expect(handled.filter((r) => r.approved)).toHaveLength(600);
    }
  });
  it('retoma sem processar o mesmo registro duas vezes', () => {
    const gateways = [
      { id: 1, name: 'Gateway 01' },
      { id: 2, name: 'Gateway 02' },
    ];
    const records = parseRecords(generateRecords());
    const results = [...simulateBatch(records.slice(0, 51), gateways), ...simulateBatch(records.slice(51), gateways)];
    expect(results).toHaveLength(2000);
    expect(results).toEqual(simulateBatch(records, gateways));
  });
  it('exige uma gateway cadastrada e limita o total de testes', () => {
    expect(() => simulateBatch(['SIM-000001'], [])).toThrow('Cadastre pelo menos uma');
    expect(() => planRun(['SIM-000001'], [])).toThrow('Cadastre pelo menos uma');
    const eleven = Array.from({ length: 11 }, (_, i) => ({ id: i + 1, name: `Gateway ${i}` }));
    expect(() => planRun(Array(10000).fill('SIM-000001'), eleven)).toThrow('o limite é');
    const ten = Array.from({ length: 10 }, (_, i) => ({ id: i + 1, name: `Gateway ${i}` }));
    expect(planRun(Array(10000).fill('SIM-000001'), ten)).toBe(100000);
  });
  it('mantém as aprovadas e apaga as reprovadas ao iniciar um novo teste', () => {
    const current = { approved: [simulateRecord('SIM-000001')], declined: [simulateRecord('SIM-000003')] };
    const kept = carryResults({ approved: [], declined: [] }, current);
    expect(kept.approved.map((r) => r.id)).toEqual(['SIM-000001']);
    expect(kept.declined).toHaveLength(0);
  });
  it('acumula as aprovadas de todos os testes anteriores', () => {
    const first = { approved: [simulateRecord('SIM-000001')], declined: [] as SimResult[] };
    const second = { approved: [simulateRecord('SIM-000002')], declined: [simulateRecord('SIM-000003')] };
    const kept = carryResults(first, second);
    expect(kept.approved.map((r) => r.id)).toEqual(['SIM-000001', 'SIM-000002']);
    expect(kept.declined).toHaveLength(0);
  });
  it('apaga as reprovadas mesmo quando a lista tinha resultados salvos', () => {
    const previous = { approved: [simulateRecord('SIM-000002')], declined: [simulateRecord('SIM-000003')] };
    const current = { approved: [] as SimResult[], declined: [simulateRecord('SIM-000004')] };
    const kept = carryResults(previous, current);
    expect(kept.approved.map((r) => r.id)).toEqual(['SIM-000002']);
    expect(kept.declined).toEqual([]);
  });
});
