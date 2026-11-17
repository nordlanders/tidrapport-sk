import { cx } from "@sk-web-gui/react";
import React from "react";

export interface PageHeaderProps extends Omit<React.ComponentPropsWithRef<"header">, "title"> {
  /** Page title, rendered as h1. */
  title: React.ReactNode;
  /** Short description below the title. */
  description?: React.ReactNode;
  /** Breadcrumbs shown above the title. */
  breadcrumbs?: React.ReactNode;
  /** Actions (buttons) aligned to the right. */
  actions?: React.ReactNode;
}

/** Egen komponent: sidhuvud med rubrik, beskrivning, brödsmulor och åtgärder. */
export const PageHeader = React.forwardRef<HTMLElement, PageHeaderProps>(function PageHeader(
  { title, description, breadcrumbs, actions, className, ...rest },
  ref,
) {
  return (
    <header ref={ref} className={cx("flex flex-col gap-16 pb-24", className)} {...rest}>
      {breadcrumbs}
      <div className="flex flex-col gap-16 md:flex-row md:items-end md:justify-between">
        <div className="flex flex-col gap-8">
          <h1 className="text-h2-sm md:text-h2-md font-header text-dark-primary m-0">{title}</h1>
          {description ? <p className="text-base text-dark-secondary m-0 max-w-[72rem]">{description}</p> : null}
        </div>
        {actions ? <div className="flex flex-wrap gap-12">{actions}</div> : null}
      </div>
    </header>
  );
});
