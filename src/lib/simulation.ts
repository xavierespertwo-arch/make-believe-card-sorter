export type SimResult = { id: string; approved: boolean; reason: string; gateway?: string };
export type SimGateway = { id: number; name: string };
export type PanelKey = 'approved' | 'declined';
export type PanelResults = Record<PanelKey, SimResult[]>;

// As aprovadas se acumulam entre testes; as reprovadas se apagam quando um novo teste começa.
export function carryResults(previous: PanelResults, current: PanelResults): PanelResults {
  return {
    approved: [...previous.approved, ...current.approved],
    declined: [],
  };
}

export const MAX_RECORDS = 10000;
export const MAX_RESULTS = 100000;

const MASKED_CARD_PATTERN = /^XXXX XXXX XX(\d{2}) (\d{4}) \| MM\/AA \| \*\*\*$/;

const FIXTURE_CARD_PATTERN = /^9971[1-9]{4}([1-9]{7})[12]$/;
const LEGACY_CARD_PATTERN = /^(000000000(\d{6}))([01]) \| 12\/30 \| 000$/;

function encodeDigits(value: number, width: number): string {
  return value.toString(9).padStart(width, '0').replace(/[0-8]/g, (digit) => String(Number(digit) + 1));
}

function luhnBodySum(body: string): number {
  return Array.from(body).reduce((total, digit, index) => {
    const weighted = Number(digit) * (index % 2 === 0 ? 2 : 1);
    return total + (weighted > 9 ? weighted - 9 : weighted);
  }, 0);
}

export function formatFixtureCard(id: string): string {
  const serial = Number(id.slice(4));
  const variation = encodeDigits((serial * 7919 + 1793) % 6561, 4);
  const body = `9971${variation}${encodeDigits(serial, 7)}`;
  const invalidCheckDigit = (luhnBodySum(body) + 1) % 10 === 0 ? 2 : 1;
  const month = String(1 + serial % 12).padStart(2, '0');
  const year = 27 + Math.floor(serial / 12) % 8;
  const code = encodeDigits((serial * 37 + 259) % 729, 3);
  return `${body}${invalidCheckDigit} | ${month}/${year} | ${code}`;
}

function fixtureIdFromNumber(number: string): string | undefined {
  const encoded = FIXTURE_CARD_PATTERN.exec(number)?.[1];
  if (!encoded) return;

  const serial = Array.from(encoded).reduce((value, digit) => value * 9 + Number(digit) - 1, 0);
  if (serial > 999999) return;

  return `SIM-${String(serial).padStart(6, '0')}`;
}

export function getFixtureMatrixReference(number: string, expiry: string): string {
  const normalized = number.trim().replaceAll(' ', '');
  const id = fixtureIdFromNumber(normalized);
  if (id) {
    const [expectedNumber, expectedExpiry] = formatFixtureCard(id).split(' | ');
    if (normalized === expectedNumber && expiry.trim() === expectedExpiry) return id.slice(4);
  }

  throw new Error('Use o número e a validade de um cartão fictício gerado pelo Pulse.');
}

export function parseRecords(value: string): string[] {
  const lines = value.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
  if (!lines.length) throw new Error('Insira registros fictícios ou gere uma lista de exemplo.');
  if (lines.length > MAX_RECORDS) throw new Error('Use até 10.000 registros por simulação.');
  return lines.map((line) => {
    if (/^SIM-\d{6}$/.test(line)) return line;

    const fixtureId = fixtureIdFromNumber(line.split(' | ', 1)[0] ?? '');
    if (fixtureId && formatFixtureCard(fixtureId) === line) return fixtureId;

    const legacy = LEGACY_CARD_PATTERN.exec(line);
    if (legacy) {
      const invalidCheckDigit = luhnBodySum(legacy[1]!) % 10 === 0 ? 1 : 0;
      if (Number(legacy[3]) === invalidCheckDigit) return `SIM-${legacy[2]}`;
    }

    const masked = MASKED_CARD_PATTERN.exec(line);
    if (masked) return `SIM-${masked[1]}${masked[2]}`;

    throw new Error('Somente identificadores fictícios SIM-000001 ou registros de teste do gerador são aceitos.');
  });
}

export function generateRecords(count = 1000): string {
  return Array.from({ length: Math.min(MAX_RECORDS, Math.max(1, count)) }, (_, i) => `SIM-${String(i + 1).padStart(6, '0')}`).join('\n');
}

// O prefixo é apenas um rótulo numérico fictício: nunca representa uma BIN ou um cartão real.
export function generateFromPrefix(prefix: string, count: 1000 | 5000 = 1000): string {
  const normalized = prefix.trim();
  if (!/^\d{1,3}$/.test(normalized)) {
    throw new Error('Digite um prefixo fictício de 1 a 3 dígitos. Não insira dados de cartões.');
  }
  if (count !== 1000 && count !== 5000) throw new Error('Escolha 1.000 ou 5.000 registros fictícios.');
  const sequenceWidth = 6 - normalized.length;
  const capacity = 10 ** sequenceWidth;
  if (count > capacity) throw new Error('Para gerar 5.000 registros únicos, use um prefixo de 1 ou 2 dígitos.');

  return sampleSequences(capacity, count, `SIM-${normalized}:${count}`)
    .map((sequence) => `SIM-${normalized}${String(sequence).padStart(sequenceWidth, '0')}`)
    .join('\n');
}

export function generateFromMatrix(reference: string, count: 1000 | 5000 = 1000): string {
  const normalized = reference.trim();
  if (!/^\d{6}$/.test(normalized)) throw new Error('Digite uma referência fictícia de 6 dígitos.');
  if (count !== 1000 && count !== 5000) throw new Error('Escolha 1.000 ou 5.000 registros fictícios.');

  return sampleSequences(1000000, count, `matrix:${normalized}`)
    .map((sequence) => formatFixtureCard(`SIM-${String(sequence).padStart(6, '0')}`))
    .join('\n');
}

function sampleSequences(capacity: number, count: number, key: string): number[] {
  let seed = Array.from(key).reduce((hash, char) => Math.imul(hash ^ char.charCodeAt(0), 16777619), 2166136261);
  const random = () => {
    seed += 0x6D2B79F5;
    let value = seed;
    value = Math.imul(value ^ value >>> 15, value | 1);
    value ^= value + Math.imul(value ^ value >>> 7, value | 61);
    return ((value ^ value >>> 14) >>> 0) / 4294967296;
  };

  // Embaralhamento parcial. Armazena somente as posições que já foram trocadas.
  const swaps = new Map<number, number>();
  const sample: number[] = [];
  for (let index = 0; index < count; index += 1) {
    const other = index + Math.floor(random() * (capacity - index));
    sample.push(swaps.get(other) ?? other);
    swaps.set(other, swaps.get(index) ?? index);
    swaps.delete(index);
  }
  return sample;
}

export function planRun(records: string[], gateways: SimGateway[]): number {
  if (!gateways.length) throw new Error('Cadastre pelo menos uma gateway fictícia para iniciar.');
  const expected = records.length * gateways.length;
  if (expected > MAX_RESULTS) throw new Error(`Isso daria ${expected.toLocaleString('pt-BR')} testes. Use menos registros ou menos gateways: o limite é ${MAX_RESULTS.toLocaleString('pt-BR')}.`);
  return expected;
}

// Cada registro passa por todas as gateways cadastradas, uma após outra, na ordem da lista.
export function simulateBatch(records: string[], gateways: SimGateway[]): SimResult[] {
  if (!gateways.length) throw new Error('Cadastre pelo menos uma gateway fictícia para iniciar.');
  const results: SimResult[] = [];
  for (const id of records) {
    gateways.forEach((gateway, index) => {
      results.push({ ...simulateRecord(id, index), gateway: gateway.name });
    });
  }
  return results;
}

// O turno da gateway desloca o mesmo identificador, então cada uma dá seu próprio veredicto fictício.
export function simulateRecord(id: string, gatewayIndex = 0): SimResult {
  const number = Number(id.slice(4)) + gatewayIndex;
  const approved = number % 5 < 3;
  return { id, approved, reason: approved ? 'Aprovação simulada' : number % 5 === 3 ? 'Recusa simulada' : 'Falha de teste simulada' };
}
