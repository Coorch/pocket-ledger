import { describe, expect, it } from 'vitest';
import { formatCents, parseAmountToCents } from './money';

describe('money', () => {
  it('解析金额与加减表达式', () => {
    expect(parseAmountToCents('25.5+12')).toBe(3750);
    expect(parseAmountToCents('100-18.5+6')).toBe(8750);
    expect(parseAmountToCents(' 38 ')).toBe(3800);
  });
  it('拒绝非法、非正和超限金额', () => {
    expect(parseAmountToCents('1.234')).toBeNull();
    expect(parseAmountToCents('1--2')).toBeNull();
    expect(parseAmountToCents('1-2')).toBeNull();
    expect(parseAmountToCents('100000000')).toBeNull();
  });
  it('格式化正负数和符号', () => {
    expect(formatCents(-1234)).toBe('-¥12.34');
    expect(formatCents(0)).toBe('¥0.00');
    expect(formatCents(123, { showSign: true })).toBe('+¥1.23');
  });
});
