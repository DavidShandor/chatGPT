import { loadStore, saveStore, type Thread } from "./utils/store";
import { getCurrentThreadId, parseThreadDom } from "./utils/parse-thread";

/** מאנדקס את השיחה הנוכחית מה-DOM בזמן טעינה */
export async function indexCurrentThreadFromDom() {
  const id = getCurrentThreadId();
  if (!id) return;
  const { title, commits } = parseThreadDom();
  const store = await loadStore();
  const prev = store.threads[id] || ({ id, commits: [] } as Thread);
  store.threads[id] = { ...prev, id, title, commits };
  await saveStore(store);
}

/** אם זה עמוד שהגענו אליו “מיד אחרי” יצירת Branch – חבר parent/child */
export async function connectPendingParentIfAny() {
  const id = getCurrentThreadId();
  if (!id) return;
  const store = await loadStore();
  const pb = store.pendingBranch;
  if (pb && Date.now() - pb.createdAt < 60_000) {
    const child = store.threads[id] || ({ id, commits: [] } as Thread);
    if (!child.parent) child.parent = { threadId: pb.sourceThreadId, commitId: pb.commitId };
    store.threads[id] = child;

    const parent = store.threads[pb.sourceThreadId] || ({ id: pb.sourceThreadId, commits: [] } as Thread);
    parent.children = parent.children || [];
    if (!parent.children.find(c => c.threadId === id)) parent.children.push({ threadId: id, commitId: pb.commitId });
    store.threads[parent.id] = parent;

    delete store.pendingBranch;
    await saveStore(store);
  }
}
