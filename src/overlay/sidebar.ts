import { loadStore, saveStore } from "../utils/store";
import { collectThreadLinksFromSidebar, fetchThreadSnapshot } from "../utils/crawl";

function colorFor(s: string) {
  let h=0; for (let i=0;i<s.length;i++) h = (h*31 + s.charCodeAt(i)) >>> 0;
  const hues = [210,260,340,140,30,190,280,20];
  return `hsl(${hues[h%hues.length]} 70% 60%)`;
}

export default function injectSidebar() {
  const nav = document.querySelector('[data-testid="left-sidebar"]') || document.querySelector('nav[aria-label*="Chat"]');
  if (!nav) return;
  if (nav.querySelector("#cg-under-chats")) return;

  const host = document.createElement("div"); host.id = "cg-under-chats";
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
  title.textContent = "עץ ענפים + היסטוריה";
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

  // אירועים
  idxBtn.onclick = async () => {
    idxBtn.disabled = true; idxBtn.textContent = "Indexing…";
    try {
      const ids = collectThreadLinksFromSidebar();
      let store = await loadStore();
      for (const id of ids) {
        try {
          const snap = await fetchThreadSnapshot(id);
          const t = store.threads[id] || { id, commits: [] };
          store.threads[id] = { ...t, id, title: snap.title, commits: snap.commits };
        } catch {}
      }
      await saveStore(store);
      await render();
    } finally {
      idxBtn.disabled = false; idxBtn.textContent = "Index history now";
    }
  };

  expBtn.onclick = async () => {
    const store = await loadStore();
    const blob = new Blob([JSON.stringify(store, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a"); a.href = url; a.download = "chat-graph-store.json"; a.click();
    URL.revokeObjectURL(url);
  };

  // רנדר
  const render = async () => {
    list.innerHTML = "";
    const store = await loadStore();
    // “שורשים” = שיחות שיש להן ילדים
    const roots = Object.values(store.threads).filter(t => (t.children?.length || 0) > 0);

    if (roots.length === 0) {
      const small = document.createElement("div");
      small.className = "cg-small";
      small.textContent = "עוד אין ענפים מזוהים. צור Branch, או לחץ 'Index history now' כדי לאנדקס היסטוריה של קומיטים לכל שיחה.";
      list.appendChild(small);
      return;
    }

    roots.forEach(root => {
      const row = document.createElement("div");
      row.className = "cg-root";
      const dot = document.createElement("div"); dot.className = "cg-dot"; dot.style.background = colorFor(root.id);
      const name = document.createElement("div"); name.className = "cg-root-name"; name.textContent = root.title || root.id.slice(0,8);
      const btn = document.createElement("button"); btn.className = "cg-btn"; btn.textContent = "ענפים";
      btn.onclick = () => showBranches(btn, root);
      row.append(dot, name, btn);
      list.appendChild(row);
    });
  };

  function showBranches(anchor: HTMLElement, root: any) {
    const card = document.createElement("div");
    card.className = "cg-pop";
    const title = document.createElement("div");
    title.className = "cg-small";
    title.textContent = "ענפים מ: " + (root.title || root.id.slice(0,8));
    card.appendChild(title);

    (root.children || []).forEach((c: any) => {
      const row = document.createElement("div"); row.className = "cg-branch-row";
      const a = document.createElement("div");
      a.textContent = (c.threadId && c.threadId in cacheThreads) ? cacheThreads[c.threadId] : c.threadId.slice(0,8);
      a.style.cursor = "pointer";
      a.onclick = () => location.assign(`/c/${c.threadId}`);
      const meta = document.createElement("div");
      meta.className = "cg-small";
      meta.textContent = "מקור: commit " + c.commitId.slice(0,7);
      row.append(a, meta);
      card.appendChild(row);
    });

    document.body.appendChild(card);
    const r = anchor.getBoundingClientRect();
    card.style.top = `${r.top + window.scrollY}px`;
    card.style.left = `${r.left + window.scrollX - 300}px`;

    const close = (e: MouseEvent) => {
      if (!card.contains(e.target as Node) && e.target !== anchor) {
        card.remove();
        document.removeEventListener("click", close, true);
      }
    };
    setTimeout(() => document.addEventListener("click", close, true), 0);
  }

  const cacheThreads: Record<string,string> = {};
  (async () => {
    const s = await loadStore();
    Object.values(s.threads).forEach(t => { if (t.title) cacheThreads[t.id] = t.title; });
  })();

  render();
}
