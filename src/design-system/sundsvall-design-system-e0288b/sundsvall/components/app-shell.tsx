import { cx } from "@sk-web-gui/react";
import React from "react";

export interface AppShellProps extends React.ComponentPropsWithRef<"div"> {
  /** Top header, typically the official `Header`. */
  header?: React.ReactNode;
  /** Side navigation, typically `AppSidebar`. Hidden below the desktop breakpoint unless `sidebarOpen`. */
  sidebar?: React.ReactNode;
  /** Shows the sidebar on small screens. @default false */
  sidebarOpen?: boolean;
  /** Footer below the main content. */
  footer?: React.ReactNode;
  /** Accessible label for the skip link. @default "Hoppa till huvudinnehåll" */
  skipLinkLabel?: string;
}

/** Egen komponent: grundlayout med sidhuvud, sidomeny, huvudinnehåll och sidfot. */
export const AppShell = React.forwardRef<HTMLDivElement, AppShellProps>(function AppShell(
  { header, sidebar, sidebarOpen = false, footer, skipLinkLabel = "Hoppa till huvudinnehåll", children, className, ...rest },
  ref,
) {
  return (
    <div ref={ref} className={cx("min-h-screen flex flex-col bg-background-100 text-dark-primary", className)} {...rest}>
      <a
        href="#huvudinnehall"
        className="sr-only focus:not-sr-only focus:fixed focus:top-8 focus:left-8 focus:z-50 focus:p-12 focus:rounded-utility focus:bg-background-content focus:text-dark-primary focus:ring focus:ring-ring"
      >
        {skipLinkLabel}
      </a>
      {header}
      <div className="flex flex-1 min-h-0">
        {sidebar ? (
          <div className={cx(sidebarOpen ? "block" : "hidden", "lg:block shrink-0 border-r-1 border-divider bg-background-content")}>
            {sidebar}
          </div>
        ) : null}
        <main id="huvudinnehall" tabIndex={-1} className="flex-1 min-w-0 py-24 focus:outline-none">
          {children}
        </main>
      </div>
      {footer}
    </div>
  );
});
