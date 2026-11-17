import { cx } from "@sk-web-gui/react";
import React from "react";

export interface DashboardCardProps extends Omit<React.ComponentPropsWithRef<"section">, "title"> {
  /** Card heading. */
  title: React.ReactNode;
  /** Supporting text below the heading. */
  description?: React.ReactNode;
  /** Actions in the top right corner. */
  actions?: React.ReactNode;
  /** Footer content, e.g. "Uppdaterad 2026-11-17 08:30". */
  footer?: React.ReactNode;
  /** Heading level for document outline. @default "h2" */
  headingAs?: "h2" | "h3" | "h4";
}

/** Egen komponent: panel för dashboards och wallboards. */
export const DashboardCard = React.forwardRef<HTMLElement, DashboardCardProps>(function DashboardCard(
  { title, description, actions, footer, headingAs: Heading = "h2", children, className, ...rest },
  ref,
) {
  const headingId = React.useId();
  return (
    <section
      ref={ref}
      aria-labelledby={headingId}
      className={cx("flex flex-col gap-16 rounded-cards bg-background-content p-24 shadow-50", className)}
      {...rest}
    >
      <div className="flex items-start justify-between gap-12">
        <div className="flex min-w-0 flex-col gap-4">
          <Heading id={headingId} className="text-h4-md font-header text-dark-primary m-0 break-words hyphens-auto">
            {title}
          </Heading>
          {description ? <p className="text-small text-dark-secondary m-0">{description}</p> : null}
        </div>
        {actions ? <div className="flex gap-8">{actions}</div> : null}
      </div>
      <div className="flex-1">{children}</div>
      {footer ? <div className="text-small text-dark-secondary border-t-1 border-divider pt-12">{footer}</div> : null}
    </section>
  );
});
