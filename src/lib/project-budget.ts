// Hour budget rules for projects: every registered hour counts, with a warning at 80 % and overrun at 100 %.
export const BUDGET_WARNING_RATIO = 0.8;

export type BudgetLevel = 'ok' | 'warning' | 'exceeded';

export interface BudgetStatus {
  level: BudgetLevel;
  /** Share of the budget used, in percent, not capped at 100. */
  percent: number;
  /** Hours left; negative when the budget is exceeded. */
  remaining: number;
}

export const BUDGET_LEVEL_LABELS: Record<BudgetLevel, string> = {
  ok: 'Inom budget',
  warning: 'Nära taket',
  exceeded: 'Budget överskriden',
};

export function budgetStatus(usedHours: number, budgetHours: number | null | undefined): BudgetStatus | null {
  if (budgetHours == null || !(budgetHours > 0)) return null;
  const ratio = usedHours / budgetHours;
  const level: BudgetLevel = ratio >= 1 ? 'exceeded' : ratio >= BUDGET_WARNING_RATIO ? 'warning' : 'ok';
  return { level, percent: ratio * 100, remaining: budgetHours - usedHours };
}

/** Parses the budget field. Empty means no budget; returns undefined for an invalid value. */
export function parseBudgetInput(raw: string): number | null | undefined {
  const text = raw.trim().replace(/\s/g, '').replace(',', '.');
  if (text === '') return null;
  if (!/^\d+(\.\d{1,2})?$/.test(text)) return undefined;
  const value = Number(text);
  return value > 0 ? value : undefined;
}
