const KEY = 'pulse.pending';

export function setPending(value: string): void {
  window.sessionStorage.setItem(KEY, value);
}

export function consumePending(): string | null {
  const value = window.sessionStorage.getItem(KEY);
  if (value) window.sessionStorage.removeItem(KEY);
  return value;
}
