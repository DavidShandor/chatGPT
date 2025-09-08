"use strict";
(() => {
  // src/content-script.ts
  var PANEL_ID = "chat-graph-overlay-root";
  function ensurePanel() {
    if (document.getElementById(PANEL_ID)) return;
    const host = document.createElement("div");
    host.id = PANEL_ID;
    host.style.position = "fixed";
    host.style.top = "16px";
    host.style.right = "16px";
    host.style.zIndex = "2147483647";
    host.style.width = "360px";
    host.style.height = "500px";
    host.style.pointerEvents = "none";
    document.documentElement.appendChild(host);
    const shadow = host.attachShadow({ mode: "open" });
    const container = document.createElement("div");
    container.style.all = "initial";
    container.style.display = "flex";
    container.style.flexDirection = "column";
    container.style.pointerEvents = "auto";
    container.style.border = "1px solid #ddd";
    container.style.borderRadius = "12px";
    container.style.background = "white";
    container.style.boxShadow = "0 10px 30px rgba(0,0,0,0.2)";
    container.style.overflow = "hidden";
    shadow.appendChild(container);
    const toolbar = document.createElement("div");
    toolbar.style.display = "flex";
    toolbar.style.gap = "8px";
    toolbar.style.alignItems = "center";
    toolbar.style.padding = "8px";
    toolbar.style.background = "#f6f6f7";
    toolbar.style.borderBottom = "1px solid #eee";
    const title = document.createElement("div");
    title.textContent = "Chat Graph";
    title.style.fontFamily = "system-ui, sans-serif";
    title.style.fontSize = "14px";
    title.style.fontWeight = "600";
    const openBtn = document.createElement("button");
    openBtn.textContent = "Open Graph";
    const exportBtn = document.createElement("button");
    exportBtn.textContent = "Export JSON";
    for (const b of [openBtn, exportBtn]) {
      b.style.fontFamily = "system-ui, sans-serif";
      b.style.fontSize = "12px";
      b.style.padding = "6px 10px";
      b.style.border = "1px solid #ccc";
      b.style.borderRadius = "8px";
      b.style.background = "white";
      b.style.cursor = "pointer";
    }
    toolbar.append(title, openBtn, exportBtn);
    container.appendChild(toolbar);
    const iframe = document.createElement("iframe");
    iframe.src = chrome.runtime.getURL("overlay/panel.html");
    iframe.style.border = "0";
    iframe.style.width = "100%";
    iframe.style.height = "100%";
    container.appendChild(iframe);
    openBtn.onclick = () => {
      iframe.contentWindow?.postMessage({ type: "CHAT_GRAPH_OPEN" }, "*");
    };
    exportBtn.onclick = async () => {
      const data = { nodes: [], edges: [], generatedAt: (/* @__PURE__ */ new Date()).toISOString() };
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "chat-graph.json";
      a.click();
      URL.revokeObjectURL(url);
    };
  }
  ensurePanel();
  window.addEventListener("message", (ev) => {
    if (!ev.data) return;
  });
})();
