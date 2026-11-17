import type { Config } from "tailwindcss";
import defaultTheme from "tailwindcss/defaultTheme";

/**
 * The Sundsvall theme sets the root font size to 10px (0.625em), while Tailwind's
 * default scale assumes 16px. Rescale every rem value so existing utilities keep
 * their real size alongside the design system.
 */
const REM_FACTOR = 1.6;
function scaleRem<T>(value: T): T {
  if (typeof value === "string") {
    return value.replace(/(-?\d*\.?\d+)rem/g, (_m, n: string) => `${parseFloat((parseFloat(n) * REM_FACTOR).toFixed(4))}rem`) as T;
  }
  if (Array.isArray(value)) return value.map((v) => scaleRem(v)) as T;
  if (value && typeof value === "object") {
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, scaleRem(v)])) as T;
  }
  return value;
}

/** Sundsvall colour token usable with Tailwind opacity modifiers. */
const sk = (name: string) => `rgb(from var(--sk-colors-${name}) r g b / <alpha-value>)`;

export default {
  darkMode: ["class"],
  content: ["./pages/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}", "./app/**/*.{ts,tsx}", "./src/**/*.{ts,tsx}"],
  prefix: "",
  theme: {
    spacing: scaleRem(defaultTheme.spacing),
    fontSize: scaleRem(defaultTheme.fontSize),
    lineHeight: scaleRem(defaultTheme.lineHeight),
    maxWidth: scaleRem(defaultTheme.maxWidth),
    container: {
      center: true,
      padding: "3.2rem",
      screens: { "2xl": "1400px" },
    },
    extend: {
      fontFamily: {
        sans: ["var(--sk-fontFamily-DEFAULT)"],
        header: ["var(--sk-fontFamily-header)"],
        mono: ["var(--sk-fontFamily-mono)"],
      },
      colors: {
        border: "var(--sk-colors-divider)",
        input: "var(--sk-colors-input-field-outline-DEFAULT)",
        ring: sk("ring"),
        background: sk("background-100"),
        foreground: sk("dark-primary"),
        primary: { DEFAULT: sk("vattjom-surface-primary-DEFAULT"), foreground: sk("light-primary") },
        secondary: { DEFAULT: sk("background-200"), foreground: sk("dark-primary") },
        destructive: { DEFAULT: sk("error-surface-primary-DEFAULT"), foreground: sk("light-primary") },
        muted: { DEFAULT: sk("background-200"), foreground: sk("dark-secondary") },
        accent: { DEFAULT: sk("vattjom-surface-primary-DEFAULT"), foreground: sk("light-primary") },
        popover: { DEFAULT: sk("background-content"), foreground: sk("dark-primary") },
        card: { DEFAULT: sk("background-content"), foreground: sk("dark-primary") },
        note: { DEFAULT: sk("warning-background-200"), foreground: sk("dark-primary") },
        absence: { DEFAULT: sk("error-background-100"), foreground: sk("error-text-primary") },
        success: { DEFAULT: sk("success-surface-primary-DEFAULT"), foreground: sk("light-primary") },
        warning: { DEFAULT: sk("warning-surface-primary-DEFAULT"), foreground: sk("light-primary") },
        info: { DEFAULT: sk("info-surface-primary-DEFAULT"), foreground: sk("light-primary") },
        sidebar: {
          DEFAULT: sk("background-content"),
          foreground: sk("dark-primary"),
          primary: sk("vattjom-surface-primary-DEFAULT"),
          "primary-foreground": sk("light-primary"),
          accent: sk("background-200"),
          "accent-foreground": sk("dark-primary"),
          border: "var(--sk-colors-divider)",
          ring: sk("ring"),
        },
      },
      borderRadius: {
        lg: "var(--sk-radius-button-DEFAULT)",
        md: "var(--sk-radius-utility-DEFAULT)",
        sm: "var(--sk-radius-utility-sm)",
        xl: "var(--sk-radius-groups-DEFAULT)",
        "2xl": "var(--sk-radius-cards-DEFAULT)",
      },
      keyframes: {
        "accordion-down": { from: { height: "0" }, to: { height: "var(--radix-accordion-content-height)" } },
        "accordion-up": { from: { height: "var(--radix-accordion-content-height)" }, to: { height: "0" } },
      },
      animation: {
        "accordion-down": "accordion-down 0.2s ease-out",
        "accordion-up": "accordion-up 0.2s ease-out",
      },
    },
  },
  plugins: [require("tailwindcss-animate")],
} satisfies Config;
