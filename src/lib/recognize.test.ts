import { describe, expect, it } from 'vitest';
import { classify } from './recognize';

describe('classify', () => {
  it('trata aprovação', () => {
    expect(classify(null, 'approved')).toBe('approved');
  });

  it('marca número inexistente como não reconhecido', () => {
    expect(classify('incorrect_number', 'declined')).toBe('unrecognized');
    expect(classify('card_not_supported', 'declined')).toBe('unrecognized');
  });

  it('marca emissor que respondeu como reconhecido', () => {
    expect(classify('expired_card', 'declined')).toBe('recognized');
    expect(classify('do_not_honor', 'declined')).toBe('recognized');
  });

  it('cai em desconhecido sem código', () => {
    expect(classify(null, 'declined')).toBe('unknown');
  });
});
