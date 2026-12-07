export type SimResult = { id: string; approved: boolean; reason: string; gateway?: string };
export type SimGateway = { id: number; name: string; enabled: boolean };
export type PanelKey = 'approved' | 'declined';
export type PanelResults = Record<PanelKey, SimResult[]>;

// O que você abriu para ver continua salvo; o que ficou minimizado se apaga quando um novo teste começa.
export function carryResults(previous: PanelResults, current: PanelResults, reviewed: Record<PanelKey, boolean>): PanelResults {
  return {
    approved: reviewed.approved ? [...previous.approved, ...current.approved] : [],
    declined: reviewed.declined ? [...previous.declined, ...current.declined] : [],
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
