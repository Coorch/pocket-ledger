import { describe, expect, it } from 'vitest';
import { centsToInputString, updateExpression, formatCents, parseAmountToCents } from './money';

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

it.each([[1, '0.01'], [100000, '1000.00'], [123450, '1234.50'], [9999999999, '99999999.99']] as const)(
  '金额 %i 分可编辑后原值保存', (cents, expected) => {
    expect(centsToInputString(cents)).toBe(expected);
    expect(parseAmountToCents(expected)).toBe(cents);
  }
);
it('键盘运算限制操作符和小数精度，计算结果可以继续编辑', () => {
  const enter = (keys: string) => Array.from(keys).reduce(updateExpression, '');
  expect(enter('++1000++..555=')).toBe('1000.55');
  expect(enter('1000+-1=')).toBe('999.00');
  expect(enter('1C23⌫')).toBe('2');
});
