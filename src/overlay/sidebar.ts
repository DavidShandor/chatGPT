import { groupChatsHeuristically, type GroupedGraph, saveBranchName, getSavedBranchName } from "../utils/grouping";

const SHADOW_ID = "cg-under-chats";

function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls?: string, text?: string) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text) e.textContent = text;
  return e;
}

// אוסף צבעים לשורשים
const PALETTE = ["#6b93ff","#a178ff","#ff8da1","#55c3a5","#f1b562","#7ec3f0","#d979f0","#9dd79a","#f28e62","#8e9eff"];

export default function injectSidebarUnderChats() {
  // נסה לאתר את הפאנל השמאלי של ההיסטוריה (יכול להשתנות ע"פ דומ)
  const mountTarget = findChatsSidebar();
  if (!mountTarget) return;

  // אל תזריק פעמיים
  if (mountTarget.querySelector(`#${SHADOW_ID}`)) return;

  // מארח + Shadow
  const host = document.createElement("div");
  host.id = SHADOW_ID;
  host.style.marginTop = "8px";
  const shadow = host.attachShadow({ mode: "open" });

  // טען CSS
  const link = document.createElement("link");
  link.rel = "stylesheet";
  link.href = chrome.runtime.getURL("overlay/sidebar.css");
  shadow.appendChild(link);

  // מעטפת
  const wrap = el("div", "cg-sidebar");

  const title = el("div", "cg-title");
  title.innerHTML = `
    <svg width="16" height="16" viewBox="0 0 24 24" style="flex:0 0 16px">
      <path fill="#6b93ff" d="M4 4h16v10H7l-3 3z"/>
    </svg>
    עץ ענפים (Chat Graph)
  `;
  wrap.appendChild(title);

  const search = el("input", "cg-search") as HTMLInputElement;
  search.placeholder = "חיפוש...";
  wrap.appendChild(search);

  const rootsList = el("div", "cg-root-list");
  wrap.appendChild(rootsList);

  shadow.appendChild(wrap);
  mountTarget.appendChild(host);

  // Build data פעם ראשונה + על שינויים
  const rebuild = () => {
    const grouped = groupChatsHeuristically();
    renderRoots(rootsList, grouped, search.value);
  };
  rebuild();

  // חיפוש
  search.addEventListener("input", () => rebuild());

  // האזן לשינויים ב-DOM של רשימת הצ'אטים (כשנגללים/נטענים עוד)
  const obs = new MutationObserver(() => rebuild());
  obs.observe(mountTarget, { childList: true, subtree: true });
}

function renderRoots(container: HTMLElement, data: GroupedGraph, query: string) {
  container.innerHTML = "";

  const q = (query || "").toLowerCase();
  const rootEntries = Object.entries(data.roots);

  rootEntries.forEach(([rootKey, root], idx) => {
    // סינון לפי חיפוש
    const showRoot = !q ||
      root.name.toLowerCase().includes(q) ||
      root.branches.some(b => (getSavedBranchName(b.id, b.title) || b.title).toLowerCase().includes(q));
    if (!showRoot) return;

    const item = el("div", "cg-root-item");
    const dot = el("div", "cg-root-dot");
    dot.setAttribute("style", `background:${PALETTE[idx % PALETTE.length]}`);
    const name = el("div", "cg-root-name", root.name);

    // פופאובר ענפים
    const popWrap = el("div", "cg-branch-popover");
    const btn = el("button", "cg-branches-btn");
    btn.innerHTML = branchIcon();
    popWrap.appendChild(btn);

    let opened = false;
    let card: HTMLDivElement | null = null;

    const open = () => {
      if (opened) return;
      opened = true;
      card = el("div", "cg-branch-card") as HTMLDivElement;
      const header = el("div", "cg-branch-header", "ענפים של: " + root.name);
      const list = el("div", "cg-branch-list");

      // רשימת ענפים
      root.branches.forEach(b => {
        const item = el("div", "cg-branch-item");
        const displayName = getSavedBranchName(b.id, b.title) || b.title;

        const nameEl = el("div", "cg-branch-name", displayName);
        nameEl.title = displayName;
        nameEl.onclick = () => {
          // נווט לשיחה
          if (b.href) window.location.assign(b.href);
        };

        const actions = el("div", "cg-branch-actions");

        // rename
        const renameBtn = el("button", "cg-btn", "שינוי שם");
        renameBtn.onclick = () => {
          const input = el("input", "cg-rename-input") as HTMLInputElement;
          input.value = getSavedBranchName(b.id, b.title) || b.title;
          // החלף זמנית את השם לשדה
          item.innerHTML = "";
          item.appendChild(input);
          input.focus();
          input.onkeydown = (e) => {
            if (e.key === "Enter") {
              saveBranchName(b.id, input.value.trim());
              open(); // לרנדר מחדש
            } else if (e.key === "Escape") open();
          };
          input.onblur = () => open();
        };

        actions.appendChild(renameBtn);
        item.appendChild(nameEl);
        item.appendChild(actions);
        list.appendChild(item);
      });

      card.appendChild(header);
      card.appendChild(list);
      popWrap.appendChild(card);

      // סגירה כשמקליקים בחוץ
      const close = (ev: MouseEvent) => {
        if (card && !card.contains(ev.target as Node) && ev.target !== btn) {
          card.remove();
          opened = false;
          document.removeEventListener("click", close, true);
        }
      };
      setTimeout(() => document.addEventListener("click", close, true), 0);
    };

    btn.onclick = (e) => {
      e.stopPropagation();
      if (!opened) open();
    };

    item.appendChild(dot);
    item.appendChild(name);
    item.appendChild(popWrap);
    container.appendChild(item);
  });
}

function branchIcon() {
  return `
  <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
    <path fill="#5b6aa6" d="M7 6a2 2 0 1 0-2-2 2 2 0 0 0 2 2Zm10 14a2 2 0 1 0-2-2 2 2 0 0 0 2 2ZM7 13a2 2 0 1 0-2-2 2 2 0 0 0 2 2Zm3-6h4a3 3 0 0 1 3 3v2"/>
    <path fill="none" stroke="#5b6aa6" stroke-width="2" d="M7 4v7c0 3 3 5 6 5h2"/>
  </svg>`;
}

function findChatsSidebar(): HTMLElement | null {
  // נסה כמה סלקטורים נפוצים; אם אין — חפש לפי טקסט "Chats"
  const cand = document.querySelector('[data-testid="left-sidebar"]') as HTMLElement
           || document.querySelector('nav[aria-label*="Chat"]') as HTMLElement
           || document.querySelector('aside') as HTMLElement;
  if (cand) return cand;

  // Fallback: מצא אלמנט המכיל את טקסט "Chats"
  const all = Array.from(document.querySelectorAll("*")) as HTMLElement[];
  return all.find(el => el.textContent?.trim() === "Chats")?.parentElement as HTMLElement ?? null;
}
