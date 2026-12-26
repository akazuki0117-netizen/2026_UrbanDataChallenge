import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { StoreProvider } from "./store.tsx";
import App from "./App.tsx";
import "./styles/style.css";
import "./styles/chat.css";

const root = document.getElementById("root");
if (!root) throw new Error("index.html に #root がありません");

createRoot(root).render(
  <StrictMode>
    <StoreProvider>
      <App />
    </StoreProvider>
  </StrictMode>
);
