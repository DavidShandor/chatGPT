import cytoscape from "cytoscape";
import dagre from "cytoscape-dagre";
import type { GraphData } from "./types";

cytoscape.use(dagre);

export default function initGraph(container: HTMLElement) {
  const cy = cytoscape({
    container,
    style: [
      { selector: "node",
        style: {
          "background-color": "#6b93ff",
          label: "data(label)",
          color: "#fff",
          "font-size": 10,
          "text-wrap": "wrap",
          "text-max-width": 140,
          "border-width": 2,
          "border-color": "#2e5bff"
        }},
      { selector: "edge",
        style: {
          width: 2,
          "line-color": "#c3d0ff",
          "target-arrow-color": "#c3d0ff",
          "target-arrow-shape": "triangle"
        }}
    ],
    elements: [],
    wheelSensitivity: 0.2
  });

  function layout() {
    cy.layout({ name: "dagre", rankDir: "TB", nodeSep: 30, rankSep: 40 }).run();
  }

  function setData(data: GraphData) {
    cy.elements().remove();
    cy.add([
      ...data.nodes.map(n => ({ data: { id: n.id, label: n.label, ...n.meta } })),
      ...data.edges.map(e => ({ data: { source: e.source, target: e.target } }))
    ]);
    layout();
  }

  function filter(query: string) {
    cy.nodes().forEach(n => {
      const match = n.data("label")?.toLowerCase().includes(query.toLowerCase());
      n.style("opacity", match || !query ? 1 : 0.2);
    });
    cy.edges().forEach(e => {
      const srcVisible = e.source().style("opacity") !== "0.2";
      const tgtVisible = e.target().style("opacity") !== "0.2";
      e.style("opacity", srcVisible && tgtVisible ? 1 : 0.1);
    });
  }

  // ריסייז דינמי
  const resizeObserver = new ResizeObserver(() => cy.resize());
  resizeObserver.observe(container);

  return { setData, filter, cy };
}
