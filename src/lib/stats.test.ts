import { describe, expect, it } from 'vitest';
import { wilsonLower } from './stats';

describe('wilsonLower', () => {
  it('penaliza amostra pequena', () => {
    expect(wilsonLower(3, 5)).toBeLessThan(0.6);
  });

  it('zera sem amostra', () => {
    expect(wilsonLower(0, 0)).toBe(0);
  });
});
