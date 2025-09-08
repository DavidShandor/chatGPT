export type NodeData = { id: string; label: string; meta?: Record<string, unknown> };
export type EdgeData = { source: string; target: string };
export type GraphData = { nodes: NodeData[]; edges: EdgeData[] };
