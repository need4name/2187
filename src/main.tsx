import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "@fontsource/sora/600.css";
import "@fontsource/manrope/400.css";
import "@fontsource/manrope/500.css";
import "@fontsource/manrope/700.css";
import "./index.css";
import { App } from "./App";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

// the whole game's kept on the phone after the first visit, so it plays without a signal
if (import.meta.env.PROD && "serviceWorker" in navigator) addEventListener("load", () => void navigator.serviceWorker.register("./sw.js", { updateViaCache: "none" }).catch(() => {}));
