import { Button, cx } from "@sk-web-gui/react";
import React from "react";

export interface FilterPanelProps extends React.ComponentPropsWithRef<"form"> {
  /** Panel heading. @default "Filtrera" */
  title?: string;
  /** Number of active filters, shown in the heading and enabling reset. @default 0 */
  activeCount?: number;
  /** Called when the user clears all filters. */
  onReset?: () => void;
  /** Reset button text. @default "Rensa filter" */
  resetLabel?: string;
  /** Horizontal toolbar or vertical side panel. @default "horizontal" */
  layout?: "horizontal" | "vertical";
}

/** Egen komponent: ram för filterkontroller. Lägg officiella `Filter`, `Select`, `SearchField` m.fl. som barn. */
export const FilterPanel = React.forwardRef<HTMLFormElement, FilterPanelProps>(function FilterPanel(
  { title = "Filtrera", activeCount = 0, onReset, resetLabel = "Rensa filter", layout = "horizontal", children, className, onSubmit, ...rest },
  ref,
) {
  const headingId = React.useId();
  return (
    <form
      ref={ref}
      role="search"
      aria-labelledby={headingId}
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit?.(e);
      }}
      className={cx("flex flex-col gap-16 rounded-groups bg-background-content p-16 border-1 border-divider", className)}
      {...rest}
    >
      <div className="flex items-center justify-between gap-12">
        <h2 id={headingId} className="text-label-medium text-dark-primary m-0">
          {title}
          {activeCount > 0 ? <span className="text-dark-secondary"> ({activeCount} aktiva)</span> : null}
        </h2>
        {onReset ? (
          <Button type="button" variant="link" size="sm" onClick={onReset} disabled={activeCount === 0}>
            {resetLabel}
          </Button>
        ) : null}
      </div>
      <div className={cx("flex gap-16", layout === "horizontal" ? "flex-col md:flex-row md:flex-wrap md:items-end" : "flex-col")}>
        {children}
      </div>
    </form>
  );
});
