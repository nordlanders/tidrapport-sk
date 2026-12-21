import { ProgressBar } from '@sk-web-gui/react';
import { StatusBadge } from '@/design-system/sundsvall-design-system-e0288b';
import { formatNumber } from '@/lib/format-number';
import { BUDGET_LEVEL_LABELS, budgetStatus } from '@/lib/project-budget';

const BADGE_STATUS = { ok: 'success', warning: 'warning', exceeded: 'error' } as const;

interface ProjectBudgetMeterProps {
  usedHours: number;
  budgetHours: number | null;
}

/** Shows used hours against the project's hour budget; the status is always written out, never colour alone. */
export function ProjectBudgetMeter({ usedHours, budgetHours }: ProjectBudgetMeterProps) {
  const status = budgetStatus(usedHours, budgetHours);
  if (!status || budgetHours == null) return null;
  const percent = Math.round(status.percent);
  return (
    <div className="flex flex-col gap-[var(--sk-spacing-6)]">
      <div className="flex flex-wrap items-center gap-[var(--sk-spacing-8)]">
        <span>{formatNumber(usedHours, 2)} av {formatNumber(budgetHours, 2)} timmar ({percent} %)</span>
        <StatusBadge status={BADGE_STATUS[status.level]}>{BUDGET_LEVEL_LABELS[status.level]}</StatusBadge>
      </div>
      <ProgressBar
        color="vattjom"
        steps={100}
        current={Math.min(100, Math.max(0, percent))}
        role="progressbar"
        aria-label="Förbrukad andel av timbudgeten"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.min(100, percent)}
      />
      <span>{status.remaining >= 0
        ? `${formatNumber(status.remaining, 2)} timmar kvar`
        : `${formatNumber(-status.remaining, 2)} timmar över budget`}</span>
    </div>
  );
}
