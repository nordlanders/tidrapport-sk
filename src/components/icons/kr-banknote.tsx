import type { SVGProps } from "react";

/** Sedelikon med "kr" i mitten – markerar debiterbar tid. */
export const KrBanknote = ({ strokeWidth = 2, ...props }: SVGProps<SVGSVGElement> & { strokeWidth?: number }) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={strokeWidth}
    strokeLinecap="round"
    strokeLinejoin="round"
    {...props}
  >
    <rect width="20" height="12" x="2" y="6" rx="2" />
    <path d="M6 12h.01M18 12h.01" />
    <text
      x="12"
      y="15"
      textAnchor="middle"
      fontSize="7.5"
      fontWeight="700"
      fill="currentColor"
      stroke="none"
    >
      kr
    </text>
  </svg>
);
