import { loadStore, saveStore } from "./utils/store";
import { parseThreadDom, getCurrentThreadId } from "./utils/parse-thread";

function findBranchButtons(): HTMLElement[] {
  return Array.from(document.querySelectorAll('button, [role="menuitem"]'))
    .filter(el => /Branch/i.test(el.textContent || "") || (el.getAttribute("aria-label") || "").includes("Branch"));
}

export function initBranchCapture() {
  const pickCurrentCommit = () => {
    const { commits } = parseThreadDom();
    const lastAssistant = [...commits].reverse().find(c => c.role === "assistant") || commits[commits.length - 1];
    return lastAssistant?.id;
  };

  const onClick = async () => {
    const sourceThreadId = getCurrentThreadId();
    const commitId = pickCurrentCommit();
    if (!sourceThreadId || !commitId) return;
    const store = await loadStore();
    store.pendingBranch = { sourceThreadId, commitId, createdAt: Date.now() };
    await saveStore(store);
  };

  // ללכוד גם כפתורים עתידיים (MutationObserver)
  const attach = () => findBranchButtons().forEach(btn => btn.addEventListener("click", onClick, { capture: true }));
  attach();
  const mo = new MutationObserver(() => attach());
  mo.observe(document.body, { childList: true, subtree: true });
}
