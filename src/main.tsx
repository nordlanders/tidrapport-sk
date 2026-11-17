import { createRoot } from "react-dom/client";
import App from "./App.tsx";
import "./index.css";
// Design system theme loads after the project's own styles so its values take precedence.
import "@/design-system/sundsvall-design-system-e0288b/styles.css";
import { SundsvallProvider } from "@/design-system/sundsvall-design-system-e0288b";

type StoredTheme = "light" | "dark" | "system";
const stored = localStorage.getItem("theme");
const initialScheme: StoredTheme = stored === "light" || stored === "dark" ? stored : "system";

createRoot(document.getElementById("root")!).render(
  <SundsvallProvider defaultColorScheme={initialScheme}>
    <App />
  </SundsvallProvider>,
);
