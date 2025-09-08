import { parseThreadDom } from "./parse-thread";

/** אוסף קישורי שיחות מהסייד־בר (עוגנים ל־/c/<id>) */
export function collectThreadLinksFromSidebar(doc: Document = document): string[] {
  const anchors = Array.from(doc.querySelectorAll('a[href*="/c/"], a[href*="/chat/"]')) as HTMLAnchorElement[];
  // ננקה כפילויות וניקח רק מזהים תקינים
  const ids = new Set<string>();
  for (const a of anchors) {
    const href = a.href;
    const m = href.match(/\/c\/([a-z0-9\-]+)/i) || href.match(/\/chat\/([a-z0-9\-]+)/i);
    if (m) ids.add(m[1]);
  }
  return Array.from(ids);
}

/** מביא HTML של דף שיחה ומחזיר title+commits */
export async function fetchThreadSnapshot(threadId: string): Promise<{ title?: string; commits: ReturnType<typeof parseThreadDom>["commits"] }> {
  // נטען את ה-HTML ונפרסר עם DOMParser (באותו דומיין אז מותר ב-host_permissions)
  const url = `/c/${threadId}`;
  const html = await fetch(url, { credentials: "include" }).then(r => r.text());
  const dp = new DOMParser();
  const doc = dp.parseFromString(html, "text/html");
  const parsed = parseThreadDom(doc);
  return { title: parsed.title, commits: parsed.commits };
}
