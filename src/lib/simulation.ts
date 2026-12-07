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

const FIXTURE_CARD_PATTERN = /^99[12345689][1-9]{5}([1-9]{7})[12]$/;
const PREVIOUS_FIXTURE_CARD_PATTERN = /^9971[1-9]{4}([1-9]{7})[12]$/;
const MATRIX_RECORD_PATTERN = /^(\d{6})-TESTE-(\d{6}) \| /;
const COMPACT_FIXTURE_PATTERN = /^(99[1-9]{14})\|(0[1-9]|1[0-2])(\d{2})\|([1-9]{3})$/;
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

function fixtureNumber(serial: number, previousFormat = false): string {
  const prefix = previousFormat
    ? `9971${encodeDigits((serial * 7919 + 1793) % 6561, 4)}`
    : `99${'12345689'[serial % 8]}${encodeDigits((serial * 7919 + 1793) % 59049, 5)}`;
  const body = prefix + encodeDigits(serial, 7);
  const invalidCheckDigit = (luhnBodySum(body) + 1) % 10 === 0 ? 2 : 1;
  return body + invalidCheckDigit;
}

function fixtureExpiry(serial: number): string {
  const month = String(1 + serial % 12).padStart(2, '0');
  const year = 27 + Math.floor(serial / 12) % 8;
  return `${month}/${year}`;
}

function fixtureLine(serial: number, number: string): string {
  const code = encodeDigits((serial * 37 + 259) % 729, 3);
  return `${number} | ${fixtureExpiry(serial)} | ${code}`;
}

function matrixRecord(reference: string, serial: number): string {
  return fixtureLine(serial, `${reference}-TESTE-${String(serial).padStart(6, '0')}`);
}

function sampleMatrixSerials(reference: string, count: number): number[] {
  return sampleSequences(1000000, count, `matrix:${reference}`);
}

export function previewMatrixRecord(reference: string): string {
  return matrixRecord(reference, sampleMatrixSerials(reference, 1)[0]!);
}

function decodeDigits(encoded: string): number {
  return Array.from(encoded).reduce((value, digit) => value * 9 + Number(digit) - 1, 0);
}

export function formatFixtureCard(id: string): string {
  const serial = Number(id.slice(4));
  return fixtureLine(serial, fixtureNumber(serial));
}

function readFixtureSerial(number: string): number | undefined {
  const previous = PREVIOUS_FIXTURE_CARD_PATTERN.exec(number);
  const encoded = previous?.[1] ?? FIXTURE_CARD_PATTERN.exec(number)?.[1];
  if (!encoded) return;

  const serial = decodeDigits(encoded);
  if (serial <= 999999 && fixtureNumber(serial, previous !== null) === number) return serial;
}

export function getMatrixReference(value: string): string {
  const normalized = value.trim().replaceAll(' ', '');
  if (/^\d{6}$/.test(normalized)) return normalized;
  const partial = /^(\d{12})\|?(0[1-9]|1[0-2])\/?(\d{2})$/.exec(normalized);
  if (partial) {
    const fragment = partial[1]!;
    const reference = fragment.slice(0, 6);
    const expiry = `${partial[2]}/${partial[3]}`;
    const serial = Number(fragment.slice(6));
    if (fixtureExpiry(serial) === expiry && sampleMatrixSerials(reference, 5000).includes(serial)) {
      return reference;
    }

    if (isPreviousMatrixSource(fragment, expiry)) return reference;
  }

  throw new Error('Digite seis dígitos de referência ou os 12 primeiros dígitos de um cartão fictício do Pulse seguidos da validade MMAA.');
}

function isPreviousMatrixSource(fragment: string, expiry: string): boolean {
  if (!/^(?:9971[1-9]{8}|99[12345689][1-9]{9})$/.test(fragment)) return false;

  // Os 12 primeiros dígitos do formato anterior codificam quatro dos sete dígitos do serial.
  const span = 9 ** 3;
  const first = decodeDigits(fragment.slice(8)) * span;
  const end = Math.min(first + span, 1000000);
  const previousFormat = fragment.startsWith('9971');
  for (let serial = first; serial < end; serial += 1) {
    if (fixtureExpiry(serial) === expiry && fixtureNumber(serial, previousFormat).startsWith(fragment)) {
      return true;
    }
  }
  return false;
}

export function parseRecords(value: string): string[] {
  const lines = value.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
  if (!lines.length) throw new Error('Insira registros fictícios ou gere uma lista de exemplo.');
  if (lines.length > MAX_RECORDS) throw new Error('Use até 10.000 registros por simulação.');
  return lines.map((line) => {
    if (/^SIM-\d{6}$/.test(line)) return line;

    const rooted = MATRIX_RECORD_PATTERN.exec(line);
    if (rooted && matrixRecord(rooted[1]!, Number(rooted[2])) === line) return `SIM-${rooted[2]}`;

    const compact = COMPACT_FIXTURE_PATTERN.exec(line);
    const fixture = compact ? `${compact[1]} | ${compact[2]}/${compact[3]} | ${compact[4]}` : line;
    const number = fixture.split(' | ', 1)[0] ?? '';
    const serial = readFixtureSerial(number);
    if (serial !== undefined && fixtureLine(serial, number) === fixture) {
      return `SIM-${String(serial).padStart(6, '0')}`;
    }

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

  return sampleMatrixSerials(normalized, count)
    .map((serial) => matrixRecord(normalized, serial))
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
