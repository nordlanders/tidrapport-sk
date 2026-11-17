import { cx } from "@sk-web-gui/react";
import React from "react";

export interface EmptyStateProps extends Omit<React.ComponentPropsWithRef<"div">, "title"> {
  /** Icon element, e.g. `<Icon icon={<Inbox />} />`. */
  icon?: React.ReactNode;
  /** Short headline. */
  title: React.ReactNode;
  /** Explanation and what the user can do next. */
  description?: React.ReactNode;
  /** Primary action, e.g. a Button. */
  action?: React.ReactNode;
  /** Size of the empty state. @default "md" */
  size?: "sm" | "md";
}

/** Egen komponent: tomt läge när en lista eller vy saknar innehåll. */
export const EmptyState = React.forwardRef<HTMLDivElement, EmptyStateProps>(function EmptyState(
  { icon, title, description, action, size = "md", className, ...rest },
  ref,
) {
  return (
    <div
      ref={ref}
      className={cx(
        "flex flex-col items-center text-center gap-12 rounded-groups border-1 border-dashed border-divider",
        size === "md" ? "px-24 py-48" : "px-16 py-24",
        className,
      )}
      {...rest}
    >
      {icon ? <div aria-hidden="true">{icon}</div> : null}
      <p className={cx("font-header text-dark-primary m-0", size === "md" ? "text-h4-md" : "text-h4-sm")}>{title}</p>
      {description ? <p className="text-base text-dark-secondary m-0 max-w-[48rem]">{description}</p> : null}
      {action ? <div className="pt-8">{action}</div> : null}
    </div>
  );
});
