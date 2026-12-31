import "@fontsource-variable/fraunces/opsz.css";
import "@fontsource-variable/nunito-sans/wght-italic.css";
import "@fontsource-variable/nunito-sans/wght.css";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App";
import "./tokens.css";
import "./styles.css";

const root = document.getElementById("root");
if (!root) throw new Error("Missing #root element");

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
