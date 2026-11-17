import { Spinner, cx } from "@sk-web-gui/react";
import React from "react";

export interface LoadingStateProps extends React.ComponentPropsWithRef<"div"> {
  /** Text read by screen readers and shown below the spinner. @default "Laddar…" */
  label?: string;
  /** Hide the visible label (still announced). @default false */
  hideLabel?: boolean;
  /** Spinner size in official units (rem × 10). @default 4 */
  size?: number;
}

/** Egen komponent: laddningsläge med officiella `Spinner` och live-region. */
export const LoadingState = React.forwardRef<HTMLDivElement, LoadingStateProps>(function LoadingState(
  { label = "Laddar…", hideLabel = false, size = 4, className, ...rest },
  ref,
) {
  return (
    <div
      ref={ref}
      role="status"
      aria-live="polite"
      className={cx("flex flex-col items-center justify-center gap-12 py-32", className)}
      {...rest}
    >
      <Spinner size={size} aria-hidden="true" />
      <span className={cx("text-small text-dark-secondary", hideLabel && "sr-only")}>{label}</span>
    </div>
  );
});
