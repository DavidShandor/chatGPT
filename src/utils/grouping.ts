// תלויות: אין. הכל ונילי.

export type ChatLink = {
  id: string;       // מזהה ייחודי (מהלינק) או כותרת
  title: string;    // שם/כותרת ברשימת הצ'אטים
  href?: string;    // קישור לשיחה
  isBranch: boolean;
  rootKey: string;  // מפתח לקבוצת שורש (שם השורש)
};

export type GroupedGraph = {
  roots: Record<string, { name: string; branches: Array<{ id: string; title: string; href?: string }> }>;
};

// היוריסטיקה: אם הכותרת מתחילה ב-"Branch · " — זה ענף של מה שבא אחרי.
export function groupChatsHeuristically(): GroupedGraph {
  const links = collectChatLinks();
  const grouped: GroupedGraph = { roots: {} };

  for (const l of links) {
    if (!grouped.roots[l.rootKey]) grouped.roots[l.rootKey] = { name: l.rootKey, branches: [] };

    if (l.isBranch) {
      grouped.roots[l.rootKey].branches.push({ id: l.id, title: l.title, href: l.href });
    } else {
      // ודא ששורש קיים בשם הנכון (ממש שם השיחה)
      grouped.roots[l.rootKey].name = l.title;
    }
  }
  return grouped;
}

function collectChatLinks(): ChatLink[] {
  // חפש ברשימת היסטוריה: <a> עם href לשיחות
  const anchors = Array.from(document.querySelectorAll('a[href*="/c/"], a[href*="/chat/"]')) as HTMLAnchorElement[];
  const items: ChatLink[] = [];

  for (const a of anchors) {
    const title = (a.textContent || "").trim();
    if (!title) continue;

    const href = a.href;
    const id = href?.split("/").slice(-1)[0] || title;

    let isBranch = false;
    let rootKey = title;

    const BRANCH_PREFIX = "Branch · ";
    if (title.startsWith(BRANCH_PREFIX)) {
      isBranch = true;
      // הוצא את שם השורש אחרי הנקודה
      const rootName = title.slice(BRANCH_PREFIX.length).trim();
      // יש מקרים ששם הענף ארוך וכולל טקסט הענף עצמו. להשאיר rootName
      rootKey = rootName || "Root";
    }

    items.push({ id, title, href, isBranch, rootKey });
  }

  return dedupeBy(items, x => x.id);
}

function dedupeBy<T>(arr: T[], key: (x: T) => string): T[] {
  const m = new Map<string, T>();
  arr.forEach(v => m.set(key(v), v));
  return Array.from(m.values());
}

/** שמירת שם מותאם לענף (לוקאלי) */
export function saveBranchName(branchId: string, name: string) {
  const k = "cg-branch-names";
  chrome.storage.local.get([k], (res) => {
    const map = res[k] || {};
    map[branchId] = name;
    chrome.storage.local.set({ [k]: map });
  });
}

export function getSavedBranchName(branchId: string, fallback?: string) {
  // שים לב: chrome.storage אסינכרוני; כדי להשתמש בסנכרון בזמן רנדר,
  // אנחנו נטען לחזקה (cache) על ידי קריאה מוקדמת — אבל ל-MVP פשוט נחזיר fallback.
  // אפשר לשדרג בהמשך: לטעון למפה סטטית בעת init.
  return fallback;
}
