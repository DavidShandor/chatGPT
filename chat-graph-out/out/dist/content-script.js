"use strict";
(() => {
  // src/utils/store.ts
  var KEY = "cg-store";
  function loadStore() {
    return new Promise((res) => chrome.storage.local.get([KEY], (r) => res(r[KEY] || { threads: {} })));
  }
  function saveStore(s) {
    return new Promise((res) => chrome.storage.local.set({ [KEY]: s }, () => res()));
  }

  // src/utils/hash.ts
  function hashFNV1a(str) {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h += (h << 1) + (h << 4) + (h << 7) + (h << 8) + (h << 24);
    }
    return ("0000000" + (h >>> 0).toString(16)).slice(-8);
  }

  // src/utils/parse-thread.ts
  function getCurrentThreadId() {
    const m = location.pathname.match(/\/c\/([a-z0-9\-]+)/i) || location.pathname.match(/\/chat\/([a-z0-9\-]+)/i);
    return m ? m[1] : null;
  }
  function parseThreadDom(doc = document) {
    const title = doc.title.replace(/ \| .*$/, "").trim();
    const nodes = Array.from(doc.querySelectorAll("[data-message-author-role]"));
    const commits = nodes.map((el, idx) => {
      const roleAttr = el.getAttribute("data-message-author-role") || "assistant";
      const text = (el.innerText || "").trim().slice(0, 4e3);
      const preview = text.slice(0, 80).replace(/\s+/g, " ");
      const id = hashFNV1a(roleAttr + "|" + text);
      return { id, idx, role: roleAttr, preview };
    });
    return { title, commits };
  }

  // src/utils/crawl.ts
  function collectThreadLinksFromSidebar(doc = document) {
    const anchors = Array.from(doc.querySelectorAll('a[href*="/c/"], a[href*="/chat/"]'));
    const ids = /* @__PURE__ */ new Set();
    for (const a of anchors) {
      const href = a.href;
      const m = href.match(/\/c\/([a-z0-9\-]+)/i) || href.match(/\/chat\/([a-z0-9\-]+)/i);
      if (m) ids.add(m[1]);
    }
    return Array.from(ids);
  }
  async function fetchThreadSnapshot(threadId) {
    const url = `/c/${threadId}`;
    const html = await fetch(url, { credentials: "include" }).then((r) => r.text());
    const dp = new DOMParser();
    const doc = dp.parseFromString(html, "text/html");
    const parsed = parseThreadDom(doc);
    return { title: parsed.title, commits: parsed.commits };
  }

  // src/overlay/sidebar.ts
  function colorFor(s) {
    let h = 0;
    for (let i = 0; i < s.length; i++) h = h * 31 + s.charCodeAt(i) >>> 0;
    const hues = [210, 260, 340, 140, 30, 190, 280, 20];
    return `hsl(${hues[h % hues.length]} 70% 60%)`;
  }
  function injectSidebar() {
    const nav = document.querySelector('[data-testid="left-sidebar"]') || document.querySelector('nav[aria-label*="Chat"]');
    if (!nav) return;
    if (nav.querySelector("#cg-under-chats")) return;
    const host = document.createElement("div");
    host.id = "cg-under-chats";
    const shadow = host.attachShadow({ mode: "open" });
    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = chrome.runtime.getURL("overlay/sidebar.css");
    shadow.appendChild(link);
    const box = document.createElement("div");
    box.className = "cg-box";
    shadow.appendChild(box);
    const title = document.createElement("div");
    title.className = "cg-title";
    title.textContent = "\u05E2\u05E5 \u05E2\u05E0\u05E4\u05D9\u05DD + \u05D4\u05D9\u05E1\u05D8\u05D5\u05E8\u05D9\u05D4";
    box.appendChild(title);
    const actions = document.createElement("div");
    actions.className = "cg-actions";
    const idxBtn = document.createElement("button");
    idxBtn.className = "cg-btn";
    idxBtn.textContent = "Index history now";
    const expBtn = document.createElement("button");
    expBtn.className = "cg-btn";
    expBtn.textContent = "Export JSON";
    actions.append(idxBtn, expBtn);
    box.appendChild(actions);
    const list = document.createElement("div");
    list.className = "cg-list";
    box.appendChild(list);
    idxBtn.onclick = async () => {
      idxBtn.disabled = true;
      idxBtn.textContent = "Indexing\u2026";
      try {
        const ids = collectThreadLinksFromSidebar();
        let store = await loadStore();
        for (const id of ids) {
          try {
            const snap = await fetchThreadSnapshot(id);
            const t = store.threads[id] || { id, commits: [] };
            store.threads[id] = { ...t, id, title: snap.title, commits: snap.commits };
          } catch {
          }
        }
        await saveStore(store);
        await render();
      } finally {
        idxBtn.disabled = false;
        idxBtn.textContent = "Index history now";
      }
    };
    expBtn.onclick = async () => {
      const store = await loadStore();
      const blob = new Blob([JSON.stringify(store, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "chat-graph-store.json";
      a.click();
      URL.revokeObjectURL(url);
    };
    const render = async () => {
      list.innerHTML = "";
      const store = await loadStore();
      const roots = Object.values(store.threads).filter((t) => (t.children?.length || 0) > 0);
      if (roots.length === 0) {
        const small = document.createElement("div");
        small.className = "cg-small";
        small.textContent = "\u05E2\u05D5\u05D3 \u05D0\u05D9\u05DF \u05E2\u05E0\u05E4\u05D9\u05DD \u05DE\u05D6\u05D5\u05D4\u05D9\u05DD. \u05E6\u05D5\u05E8 Branch, \u05D0\u05D5 \u05DC\u05D7\u05E5 'Index history now' \u05DB\u05D3\u05D9 \u05DC\u05D0\u05E0\u05D3\u05E7\u05E1 \u05D4\u05D9\u05E1\u05D8\u05D5\u05E8\u05D9\u05D4 \u05E9\u05DC \u05E7\u05D5\u05DE\u05D9\u05D8\u05D9\u05DD \u05DC\u05DB\u05DC \u05E9\u05D9\u05D7\u05D4.";
        list.appendChild(small);
        return;
      }
      roots.forEach((root) => {
        const row = document.createElement("div");
        row.className = "cg-root";
        const dot = document.createElement("div");
        dot.className = "cg-dot";
        dot.style.background = colorFor(root.id);
        const name = document.createElement("div");
        name.className = "cg-root-name";
        name.textContent = root.title || root.id.slice(0, 8);
        const btn = document.createElement("button");
        btn.className = "cg-btn";
        btn.textContent = "\u05E2\u05E0\u05E4\u05D9\u05DD";
        btn.onclick = () => showBranches(btn, root);
        row.append(dot, name, btn);
        list.appendChild(row);
      });
    };
    function showBranches(anchor, root) {
      const card = document.createElement("div");
      card.className = "cg-pop";
      const title2 = document.createElement("div");
      title2.className = "cg-small";
      title2.textContent = "\u05E2\u05E0\u05E4\u05D9\u05DD \u05DE: " + (root.title || root.id.slice(0, 8));
      card.appendChild(title2);
      (root.children || []).forEach((c) => {
        const row = document.createElement("div");
        row.className = "cg-branch-row";
        const a = document.createElement("div");
        a.textContent = c.threadId && c.threadId in cacheThreads ? cacheThreads[c.threadId] : c.threadId.slice(0, 8);
        a.style.cursor = "pointer";
        a.onclick = () => location.assign(`/c/${c.threadId}`);
        const meta = document.createElement("div");
        meta.className = "cg-small";
        meta.textContent = "\u05DE\u05E7\u05D5\u05E8: commit " + c.commitId.slice(0, 7);
        row.append(a, meta);
        card.appendChild(row);
      });
      document.body.appendChild(card);
      const r = anchor.getBoundingClientRect();
      card.style.top = `${r.top + window.scrollY}px`;
      card.style.left = `${r.left + window.scrollX - 300}px`;
      const close = (e) => {
        if (!card.contains(e.target) && e.target !== anchor) {
          card.remove();
          document.removeEventListener("click", close, true);
        }
      };
      setTimeout(() => document.addEventListener("click", close, true), 0);
    }
    const cacheThreads = {};
    (async () => {
      const s = await loadStore();
      Object.values(s.threads).forEach((t) => {
        if (t.title) cacheThreads[t.id] = t.title;
      });
    })();
    render();
  }

  // src/branch-capture.ts
  function findBranchButtons() {
    return Array.from(document.querySelectorAll('button, [role="menuitem"]')).filter((el) => /Branch/i.test(el.textContent || "") || (el.getAttribute("aria-label") || "").includes("Branch"));
  }
  function initBranchCapture() {
    const pickCurrentCommit = () => {
      const { commits } = parseThreadDom();
      const lastAssistant = [...commits].reverse().find((c) => c.role === "assistant") || commits[commits.length - 1];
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
    const attach = () => findBranchButtons().forEach((btn) => btn.addEventListener("click", onClick, { capture: true }));
    attach();
    const mo = new MutationObserver(() => attach());
    mo.observe(document.body, { childList: true, subtree: true });
  }

  // src/thread-indexer.ts
  async function indexCurrentThreadFromDom() {
    const id = getCurrentThreadId();
    if (!id) return;
    const { title, commits } = parseThreadDom();
    const store = await loadStore();
    const prev = store.threads[id] || { id, commits: [] };
    store.threads[id] = { ...prev, id, title, commits };
    await saveStore(store);
  }
  async function connectPendingParentIfAny() {
    const id = getCurrentThreadId();
    if (!id) return;
    const store = await loadStore();
    const pb = store.pendingBranch;
    if (pb && Date.now() - pb.createdAt < 6e4) {
      const child = store.threads[id] || { id, commits: [] };
      if (!child.parent) child.parent = { threadId: pb.sourceThreadId, commitId: pb.commitId };
      store.threads[id] = child;
      const parent = store.threads[pb.sourceThreadId] || { id: pb.sourceThreadId, commits: [] };
      parent.children = parent.children || [];
      if (!parent.children.find((c) => c.threadId === id)) parent.children.push({ threadId: id, commitId: pb.commitId });
      store.threads[parent.id] = parent;
      delete store.pendingBranch;
      await saveStore(store);
    }
  }

  // src/content-script.ts
  (async function main() {
    try {
      initBranchCapture();
      await indexCurrentThreadFromDom();
      await connectPendingParentIfAny();
      injectSidebar();
    } catch (e) {
      console.warn("[ChatGraph] init failed", e);
    }
  })();
})();
