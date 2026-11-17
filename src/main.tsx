import { createRoot } from "react-dom/client";
import App from "./App.tsx";
// The Sundsvall theme ships precompiled utilities whose names (p-4, h-4, ...) clash with
// this app's Tailwind classes, so it loads first: its tokens apply, the app's utilities keep their meaning.
import "@/design-system/sundsvall-design-system-e0288b/styles.css";
import "./index.css";
import { SundsvallProvider } from "@/design-system/sundsvall-design-system-e0288b";

type StoredTheme = "light" | "dark" | "system";
const stored = localStorage.getItem("theme");
const initialScheme: StoredTheme = stored === "light" || stored === "dark" ? stored : "system";

createRoot(document.getElementById("root")!).render(
  <SundsvallProvider defaultColorScheme={initialScheme}>
    <App />
  </SundsvallProvider>,
);
