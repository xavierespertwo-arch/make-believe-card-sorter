import { describe, expect, it } from 'vitest';
import { checkDigit, detectBrand, generateCard, luhnValid } from './luhn';

describe('luhn', () => {
  it('aceita válido e rejeita inválido', () => {
    expect(luhnValid('4242424242424242')).toBe(true);
    expect(luhnValid('4242424242424243')).toBe(false);
  });

  it('gera número com luhn correto e mesma raiz', () => {
    const card = generateCard('401110', 'visa');
    expect(card.number).toHaveLength(16);
    expect(luhnValid(card.number)).toBe(true);
    expect(card.number.startsWith('401110')).toBe(true);
  });

  it('detecta bandeira', () => {
    expect(detectBrand('378282246310005')).toBe('amex');
    expect(detectBrand('6062820000000000')).toBe('hipercard');
    expect(detectBrand('999999')).toBeNull();
  });

  it('calcula dígito verificador', () => {
    expect(checkDigit('424242424242424')).toBe(2);
  });
});
