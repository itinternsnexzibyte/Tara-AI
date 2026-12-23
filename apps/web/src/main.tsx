import React, { startTransition } from "react";
import { createRoot, hydrateRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import { loadPage } from "./App.js";
import { captureAttribution } from "./lib/attribution.js";
import { newQueryClient, Root, type PageData } from "./Root.js";
import "./index.css";

captureAttribution();

const sent = document.getElementById("tara-data");
const client = newQueryClient(JSON.parse(sent?.textContent || "[]") as PageData);
sent?.remove();

const root = document.getElementById("root")!;
const app = (
  <React.StrictMode>
    <BrowserRouter>
      <Root client={client} />
    </BrowserRouter>
  </React.StrictMode>
);

if (root.hasChildNodes()) {
  // The server drew this page (see server.tsx), so take it over instead of drawing it again
  loadPage(window.location.pathname)
    .catch(() => {})
    // In small steps, so the page keeps answering meanwhile
    .finally(() => startTransition(() => void hydrateRoot(root, app)));
} else {
  createRoot(root).render(app);
}
