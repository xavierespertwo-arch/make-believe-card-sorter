export type SimResult = { id: string; approved: boolean; reason: string; gateway?: string };
export type SimGateway = { id: number; name: string; enabled: boolean };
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

export function parseRecords(value: string): string[] {
  const lines = value.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
  if (!lines.length) throw new Error('Insira registros fictícios ou gere uma lista de exemplo.');
  if (lines.length > MAX_RECORDS) throw new Error('Use até 10.000 registros por simulação.');
  if (lines.some((line) => !/^SIM-\d{6}$/.test(line))) {
    throw new Error('Somente identificadores fictícios no formato SIM-000001 são aceitos. Não insira dados de cartões.');
  }
  return lines;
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

  // Embaralhamento parcial com semente estável: aleatório para o usuário, reproduzível nos testes.
  let seed = Array.from(`SIM-${normalized}:${count}`).reduce((hash, char) => Math.imul(hash ^ char.charCodeAt(0), 16777619), 2166136261);
  const random = () => {
    seed += 0x6D2B79F5;
    let value = seed;
    value = Math.imul(value ^ value >>> 15, value | 1);
    value ^= value + Math.imul(value ^ value >>> 7, value | 61);
    return ((value ^ value >>> 14) >>> 0) / 4294967296;
  };
  const sequences = Array.from({ length: capacity }, (_, index) => index);
  for (let index = 0; index < count; index += 1) {
    const other = index + Math.floor(random() * (capacity - index));
    [sequences[index], sequences[other]] = [sequences[other]!, sequences[index]!];
  }
  return sequences.slice(0, count).map((sequence) => `SIM-${normalized}${String(sequence).padStart(sequenceWidth, '0')}`).join('\n');
}

export function activeGateways(gateways: SimGateway[]): SimGateway[] {
  const active = gateways.filter((gateway) => gateway.enabled);
  if (!active.length) throw new Error('Ative pelo menos uma gateway fictícia para iniciar.');
  return active;
}

export function planRun(records: string[], gateways: SimGateway[]): number {
  const active = activeGateways(gateways);
  const expected = records.length * active.length;
  if (expected > MAX_RESULTS) throw new Error(`Isso daria ${expected.toLocaleString('pt-BR')} testes. Use menos registros ou menos gateways: o limite é ${MAX_RESULTS.toLocaleString('pt-BR')}.`);
  return expected;
}

// Cada registro passa por todas as gateways ativas, uma após outra, na ordem da lista.
export function simulateBatch(records: string[], gateways: SimGateway[]): SimResult[] {
  const active = activeGateways(gateways);
  const results: SimResult[] = [];
  for (const id of records) {
    active.forEach((gateway, index) => {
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
