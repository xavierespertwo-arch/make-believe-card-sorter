// Transferência apenas em memória entre as abas do aplicativo; nada é persistido.
let stagedRecords = '';

export function stageGeneratedRecords(records: string): void {
  stagedRecords = records;
}

export function consumeGeneratedRecords(): string {
  const records = stagedRecords;
  stagedRecords = '';
  return records;
}
