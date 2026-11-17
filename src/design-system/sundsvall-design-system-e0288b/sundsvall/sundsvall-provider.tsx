import React from "react";

/** Colour scheme options. */
export type SundsvallColorScheme = "light" | "dark" | "system";

export interface SundsvallProviderProps {
  /** Initial colour scheme. "system" follows the operating system. @default "light" */
  defaultColorScheme?: SundsvallColorScheme;
  children: React.ReactNode;
}

export interface ColorSchemeContextValue {
  /** The chosen scheme. */
  colorScheme: SundsvallColorScheme;
  /** The scheme actually shown ("system" resolved). */
  resolvedColorScheme: "light" | "dark";
  setColorScheme: (scheme: SundsvallColorScheme) => void;
}

const ColorSchemeContext = React.createContext<ColorSchemeContextValue | null>(null);

/** Read and change the active colour scheme. Must be used inside `SundsvallProvider`. */
export function useColorScheme(): ColorSchemeContextValue {
  const ctx = React.useContext(ColorSchemeContext);
  if (!ctx) throw new Error("useColorScheme måste användas inuti <SundsvallProvider>");
  return ctx;
}

function useSystemPrefersDark(): boolean {
  const [dark, setDark] = React.useState(false);
  React.useEffect(() => {
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    setDark(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setDark(e.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);
  return dark;
}

/**
 * Egen komponent: ersätter officiella `GuiProvider` i SSR-appar.
 * Färg-, typsnitts- och avståndsvariablerna ligger statiskt i theme.css (genererade från @sk-web-gui/theme),
 * så providern behöver bara växla klassen `dark` på <html>.
 * Officiella `ConfirmationDialogContextProvider` (för `useConfirm`) ingår inte: den gör sidan oklickbar efter SSR-hydrering. Använd `ConfirmDialog`.
 */
export function SundsvallProvider({ defaultColorScheme = "light", children }: SundsvallProviderProps) {
  const [colorScheme, setColorScheme] = React.useState<SundsvallColorScheme>(defaultColorScheme);
  const systemDark = useSystemPrefersDark();
  const resolvedColorScheme: "light" | "dark" = colorScheme === "system" ? (systemDark ? "dark" : "light") : colorScheme;

  React.useEffect(() => {
    document.documentElement.classList.toggle("dark", resolvedColorScheme === "dark");
  }, [resolvedColorScheme]);

  const value = React.useMemo(() => ({ colorScheme, resolvedColorScheme, setColorScheme }), [colorScheme, resolvedColorScheme]);
  return (
    <ColorSchemeContext.Provider value={value}>
      {children}
    </ColorSchemeContext.Provider>
  );
}
