import { Label, cx } from "@sk-web-gui/react";
import React from "react";

/** Semantic statuses for StatusBadge. */
export type StatusBadgeStatus = "neutral" | "info" | "success" | "warning" | "error";

export interface StatusBadgeProps extends Omit<React.ComponentPropsWithRef<"div">, "color"> {
  /** Semantic status, maps to the official status colours. @default "neutral" */
  status?: StatusBadgeStatus;
  /** Visible status text. Never rely on colour alone. */
  children: React.ReactNode;
}

const colorMap: Record<StatusBadgeStatus, "tertiary" | "vattjom" | "gronsta" | "warning" | "error"> = {
  neutral: "tertiary",
  info: "vattjom",
  success: "gronsta",
  warning: "warning",
  error: "error",
};

/** Egen komponent: statusetikett byggd på officiella `Label`. */
export const StatusBadge = React.forwardRef<HTMLDivElement, StatusBadgeProps>(function StatusBadge(
  { status = "neutral", className, children, ...rest },
  ref,
) {
  return (
    <Label ref={ref} color={colorMap[status]} rounded className={cx("whitespace-nowrap", className)} {...rest}>
      {children}
    </Label>
  );
});
