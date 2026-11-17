import { cx } from "@sk-web-gui/react";
import React from "react";

/** Direction of a KPI trend. */
export type KPITrend = "up" | "down" | "flat";

export interface KPIBlockProps extends React.ComponentPropsWithRef<"div"> {
  /** What the figure measures. */
  label: React.ReactNode;
  /** The pre-formatted value, e.g. "1 284" or "94,2 %". */
  value: React.ReactNode;
  /** Optional unit shown after the value. */
  unit?: React.ReactNode;
  /** Pre-formatted change text, e.g. "+4,1 % mot förra veckan". */
  change?: React.ReactNode;
  /** Trend direction, drives colour and arrow. */
  trend?: KPITrend;
  /** Whether "up" is good (default) or bad, e.g. for waiting times. @default true */
  upIsPositive?: boolean;
  /** Visual size; "wallboard" is for large screens viewed at distance. @default "md" */
  size?: "md" | "wallboard";
}

const arrow: Record<KPITrend, string> = { up: "↑", down: "↓", flat: "→" };

/** Egen komponent: nyckeltal med etikett, värde och trend. */
export const KPIBlock = React.forwardRef<HTMLDivElement, KPIBlockProps>(function KPIBlock(
  { label, value, unit, change, trend, upIsPositive = true, size = "md", className, ...rest },
  ref,
) {
  const positive = trend === "flat" ? undefined : (trend === "up") === upIsPositive;
  return (
    <div ref={ref} className={cx("flex flex-col gap-4", className)} {...rest}>
      <span className={cx("text-dark-secondary", size === "wallboard" ? "text-large" : "text-small")}>{label}</span>
      <span className="flex items-baseline gap-6">
        <span className={cx("font-header text-dark-primary tabular-nums", size === "wallboard" ? "text-display-2-md" : "text-h2-md")}>
          {value}
        </span>
        {unit ? <span className="text-base text-dark-secondary">{unit}</span> : null}
      </span>
      {change ? (
        <span
          className={cx(
            "text-small font-bold",
            positive === true && "text-gronsta-text-primary",
            positive === false && "text-error-text-primary",
            positive === undefined && "text-dark-secondary",
          )}
        >
          {trend ? <span aria-hidden="true">{arrow[trend]} </span> : null}
          {change}
        </span>
      ) : null}
    </div>
  );
});
