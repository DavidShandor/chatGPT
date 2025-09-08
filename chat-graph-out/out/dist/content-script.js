"use strict";
(() => {
  // src/utils/grouping.ts
  function groupChatsHeuristically() {
    const links = collectChatLinks();
    const grouped = { roots: {} };
    for (const l of links) {
      if (!grouped.roots[l.rootKey]) grouped.roots[l.rootKey] = { name: l.rootKey, branches: [] };
      if (l.isBranch) {
        grouped.roots[l.rootKey].branches.push({ id: l.id, title: l.title, href: l.href });
      } else {
        grouped.roots[l.rootKey].name = l.title;
      }
    }
    return grouped;
  }
  function collectChatLinks() {
    const anchors = Array.from(document.querySelectorAll('a[href*="/c/"], a[href*="/chat/"]'));
    const items = [];
    for (const a of anchors) {
      const title = (a.textContent || "").trim();
      if (!title) continue;
      const href = a.href;
      const id = href?.split("/").slice(-1)[0] || title;
      let isBranch = false;
      let rootKey = title;
      const BRANCH_PREFIX = "Branch \xB7 ";
      if (title.startsWith(BRANCH_PREFIX)) {
        isBranch = true;
        const rootName = title.slice(BRANCH_PREFIX.length).trim();
        rootKey = rootName || "Root";
      }
      items.push({ id, title, href, isBranch, rootKey });
    }
    return dedupeBy(items, (x) => x.id);
  }
  function dedupeBy(arr, key) {
    const m = /* @__PURE__ */ new Map();
    arr.forEach((v) => m.set(key(v), v));
    return Array.from(m.values());
  }
  function saveBranchName(branchId, name) {
    const k = "cg-branch-names";
    chrome.storage.local.get([k], (res) => {
      const map = res[k] || {};
      map[branchId] = name;
      chrome.storage.local.set({ [k]: map });
    });
  }
  function getSavedBranchName(branchId, fallback) {
    return fallback;
  }

  // src/overlay/sidebar.ts
  var SHADOW_ID = "cg-under-chats";
  function el(tag, cls, text) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text) e.textContent = text;
    return e;
  }
  var PALETTE = ["#6b93ff", "#a178ff", "#ff8da1", "#55c3a5", "#f1b562", "#7ec3f0", "#d979f0", "#9dd79a", "#f28e62", "#8e9eff"];
  function injectSidebarUnderChats() {
    const mountTarget = findChatsSidebar();
    if (!mountTarget) return;
    if (mountTarget.querySelector(`#${SHADOW_ID}`)) return;
    const host = document.createElement("div");
    host.id = SHADOW_ID;
    host.style.marginTop = "8px";
    const shadow = host.attachShadow({ mode: "open" });
    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = chrome.runtime.getURL("overlay/sidebar.css");
    shadow.appendChild(link);
    const wrap = el("div", "cg-sidebar");
    const title = el("div", "cg-title");
    title.innerHTML = `
    <svg width="16" height="16" viewBox="0 0 24 24" style="flex:0 0 16px">
      <path fill="#6b93ff" d="M4 4h16v10H7l-3 3z"/>
    </svg>
    \u05E2\u05E5 \u05E2\u05E0\u05E4\u05D9\u05DD (Chat Graph)
  `;
    wrap.appendChild(title);
    const search = el("input", "cg-search");
    search.placeholder = "\u05D7\u05D9\u05E4\u05D5\u05E9...";
    wrap.appendChild(search);
    const rootsList = el("div", "cg-root-list");
    wrap.appendChild(rootsList);
    shadow.appendChild(wrap);
    mountTarget.appendChild(host);
    const rebuild = () => {
      const grouped = groupChatsHeuristically();
      renderRoots(rootsList, grouped, search.value);
    };
    rebuild();
    search.addEventListener("input", () => rebuild());
    const obs = new MutationObserver(() => rebuild());
    obs.observe(mountTarget, { childList: true, subtree: true });
  }
  function renderRoots(container, data, query) {
    container.innerHTML = "";
    const q = (query || "").toLowerCase();
    const rootEntries = Object.entries(data.roots);
    rootEntries.forEach(([rootKey, root], idx) => {
      const showRoot = !q || root.name.toLowerCase().includes(q) || root.branches.some((b) => (getSavedBranchName(b.id, b.title) || b.title).toLowerCase().includes(q));
      if (!showRoot) return;
      const item = el("div", "cg-root-item");
      const dot = el("div", "cg-root-dot");
      dot.setAttribute("style", `background:${PALETTE[idx % PALETTE.length]}`);
      const name = el("div", "cg-root-name", root.name);
      const popWrap = el("div", "cg-branch-popover");
      const btn = el("button", "cg-branches-btn");
      btn.innerHTML = branchIcon();
      popWrap.appendChild(btn);
      let opened = false;
      let card = null;
      const open = () => {
        if (opened) return;
        opened = true;
        card = el("div", "cg-branch-card");
        const header = el("div", "cg-branch-header", "\u05E2\u05E0\u05E4\u05D9\u05DD \u05E9\u05DC: " + root.name);
        const list = el("div", "cg-branch-list");
        root.branches.forEach((b) => {
          const item2 = el("div", "cg-branch-item");
          const displayName = getSavedBranchName(b.id, b.title) || b.title;
          const nameEl = el("div", "cg-branch-name", displayName);
          nameEl.title = displayName;
          nameEl.onclick = () => {
            if (b.href) window.location.assign(b.href);
          };
          const actions = el("div", "cg-branch-actions");
          const renameBtn = el("button", "cg-btn", "\u05E9\u05D9\u05E0\u05D5\u05D9 \u05E9\u05DD");
          renameBtn.onclick = () => {
            const input = el("input", "cg-rename-input");
            input.value = getSavedBranchName(b.id, b.title) || b.title;
            item2.innerHTML = "";
            item2.appendChild(input);
            input.focus();
            input.onkeydown = (e) => {
              if (e.key === "Enter") {
                saveBranchName(b.id, input.value.trim());
                open();
              } else if (e.key === "Escape") open();
            };
            input.onblur = () => open();
          };
          actions.appendChild(renameBtn);
          item2.appendChild(nameEl);
          item2.appendChild(actions);
          list.appendChild(item2);
        });
        card.appendChild(header);
        card.appendChild(list);
        popWrap.appendChild(card);
        const close = (ev) => {
          if (card && !card.contains(ev.target) && ev.target !== btn) {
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
  function findChatsSidebar() {
    const cand = document.querySelector('[data-testid="left-sidebar"]') || document.querySelector('nav[aria-label*="Chat"]') || document.querySelector("aside");
    if (cand) return cand;
    const all = Array.from(document.querySelectorAll("*"));
    return all.find((el2) => el2.textContent?.trim() === "Chats")?.parentElement ?? null;
  }

  // src/content-script.ts
  (function main() {
    try {
      injectSidebarUnderChats();
    } catch (e) {
      console.warn("[ChatGraph] sidebar injection failed", e);
    }
  })();
})();
