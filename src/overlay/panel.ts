import initGraph from "../graph/cytoscape-init";

declare global {
  interface Window {
    __chatGraph?: ReturnType<typeof initGraph>;
  }
}

function boot() {
  const graphEl = document.getElementById("graph")!;
  window.__chatGraph = initGraph(graphEl);

  window.addEventListener("message", (ev) => {
    if (ev.data?.type === "CHAT_GRAPH_OPEN") {
      // TODO: למשוך נתונים אמיתיים מה-Content Script או לנתח Export
      const mock = {
        nodes: [
          { id: "root", label: "Root chat", meta: { model: "gpt-5" } },
          { id: "a", label: "Branch A", meta: { model: "gpt-5" } },
          { id: "b", label: "Branch B", meta: { model: "gpt-4o" } }
        ],
        edges: [
          { source: "root", target: "a" },
          { source: "root", target: "b" }
        ]
      };
      window.__chatGraph?.setData(mock);
    }
  });

  const search = document.getElementById("search") as HTMLInputElement;
  search?.addEventListener("input", () => {
    window.__chatGraph?.filter(search.value);
  });
}

document.addEventListener("DOMContentLoaded", boot);
