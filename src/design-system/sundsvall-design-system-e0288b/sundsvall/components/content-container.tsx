import { cx } from "@sk-web-gui/react";
import React from "react";

/** Width options for ContentContainer. */
export type ContentContainerWidth = "narrow" | "default" | "wide" | "full";

export interface ContentContainerProps extends React.ComponentPropsWithRef<"div"> {
  /** Maximum content width. @default "default" */
  width?: ContentContainerWidth;
  /** Render as another element, e.g. "main" or "section". @default "div" */
  as?: "div" | "main" | "section" | "article";
}

const widthClass: Record<ContentContainerWidth, string> = {
  narrow: "max-w-[72rem]",
  default: "max-w-[120rem]",
  wide: "max-w-[160rem]",
  full: "max-w-none",
};

/** Egen komponent: centrerar innehåll med officiella avstånd och maxbredder. */
export const ContentContainer = React.forwardRef<HTMLDivElement, ContentContainerProps>(
  function ContentContainer({ width = "default", as: Component = "div", className, ...rest }, ref) {
    return (
      <Component
        ref={ref}
        className={cx("mx-auto w-full px-16 md:px-24 lg:px-40", widthClass[width], className)}
        {...rest}
      />
    );
  },
);
