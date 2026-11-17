import { cx } from "@sk-web-gui/react";
import React from "react";

export interface AppSidebarProps extends React.ComponentPropsWithRef<"nav"> {
  /** Accessible name for the navigation landmark. */
  "aria-label": string;
  /** Optional heading above the navigation. */
  heading?: React.ReactNode;
  /** Optional content pinned to the bottom (e.g. version or help link). */
  footer?: React.ReactNode;
}

/** Egen komponent: sidomeny-ram. Lägg officiella `MenuVertical` eller länkar som barn. */
export const AppSidebar = React.forwardRef<HTMLElement, AppSidebarProps>(function AppSidebar(
  { heading, footer, children, className, ...rest },
  ref,
) {
  return (
    <nav ref={ref} className={cx("flex h-full w-[28rem] flex-col gap-16 p-16", className)} {...rest}>
      {heading ? <div className="text-label-medium text-dark-secondary px-8">{heading}</div> : null}
      <div className="flex-1">{children}</div>
      {footer ? <div className="text-small text-dark-secondary px-8">{footer}</div> : null}
    </nav>
  );
});
