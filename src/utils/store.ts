export type Commit = {
  id: string;
  idx: number;
  role: "user" | "assistant";
  ts?: number;
  preview: string;
};

export type Thread = {
  id: string;
  title?: string;
  commits: Commit[];
  parent?: { threadId: string; commitId: string };
  children?: Array<{ threadId: string; commitId: string }>;
};

export type GraphStore = {
  threads: Record<string, Thread>;
  pendingBranch?: { sourceThreadId: string; commitId: string; createdAt: number };
};

const KEY = "cg-store";

export function loadStore(): Promise<GraphStore> {
  return new Promise(res => chrome.storage.local.get([KEY], r => res(r[KEY] || { threads: {} })));
}
export function saveStore(s: GraphStore): Promise<void> {
  return new Promise(res => chrome.storage.local.set({ [KEY]: s }, () => res()));
}
