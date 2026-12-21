import { describe, expect, it } from 'vitest';
import { budgetStatus, parseBudgetInput } from './project-budget';

describe('project hour budget', () => {
  it('is within budget below 80 %', () => {
    expect(budgetStatus(79, 100)).toEqual({ level: 'ok', percent: 79, remaining: 21 });
  });
  it('warns from 80 % of the budget', () => {
    expect(budgetStatus(80, 100)?.level).toBe('warning');
    expect(budgetStatus(99.5, 100)?.level).toBe('warning');
  });
  it('is exceeded from 100 % of the budget', () => {
    expect(budgetStatus(100, 100)?.level).toBe('exceeded');
    expect(budgetStatus(150, 100)).toEqual({ level: 'exceeded', percent: 150, remaining: -50 });
  });
  it('has no status without a budget', () => {
    expect(budgetStatus(10, null)).toBeNull();
    expect(budgetStatus(10, 0)).toBeNull();
  });
  it('reads Swedish decimals and rejects invalid budgets', () => {
    expect(parseBudgetInput('')).toBeNull();
    expect(parseBudgetInput('1 200,5')).toBe(1200.5);
    expect(parseBudgetInput('0')).toBeUndefined();
    expect(parseBudgetInput('-5')).toBeUndefined();
    expect(parseBudgetInput('abc')).toBeUndefined();
  });
});
