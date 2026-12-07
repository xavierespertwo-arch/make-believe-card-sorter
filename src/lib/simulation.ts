export type SimResult = { id: string; approved: boolean; reason: string; gateway?: string };
export type SimGateway = { id: number; name: string; enabled: boolean };

export function simulateBatch(records: string[], offset: number, gateways: SimGateway[]): SimResult[] {
  const active = gateways.filter((gateway) => gateway.enabled);
  if (!active.length) throw new Error('Ative pelo menos uma gateway fictícia para iniciar.');
  return records.map((id, index) => {
    const gateway = active[(offset + index) % active.length];
    return { ...simulateRecord(id), gateway: gateway!.name };
  });
}
export const MAX_RECORDS = 10000;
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
export function simulateRecord(id: string): SimResult {
  const number = Number(id.slice(4));
  const approved = number % 5 < 3;
  return { id, approved, reason: approved ? 'Aprovação simulada' : number % 5 === 3 ? 'Recusa simulada' : 'Falha de teste simulada' };
}
