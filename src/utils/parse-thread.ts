import { hashFNV1a } from "./hash";
import type { Commit } from "./store";

export function getCurrentThreadId(): string | null {
  const m = location.pathname.match(/\/c\/([a-z0-9\-]+)/i) || location.pathname.match(/\/chat\/([a-z0-9\-]+)/i);
  return m ? m[1] : null;
}

export function parseThreadDom(doc: Document = document): { title?: string; commits: Commit[] } {
  const title = doc.title.replace(/ \| .*$/, "").trim();

  // הודעות מסומנות לרוב ב-data-message-author-role
  const nodes = Array.from(doc.querySelectorAll('[data-message-author-role]')) as HTMLElement[];
  const commits: Commit[] = nodes.map((el, idx) => {
    const roleAttr = (el.getAttribute("data-message-author-role") || "assistant") as "user" | "assistant";
    const text = (el.innerText || "").trim().slice(0, 4000);
    const preview = text.slice(0, 80).replace(/\s+/g, " ");
    const id = hashFNV1a(roleAttr + "|" + text);
    return { id, idx, role: roleAttr, preview };
  });

  return { title, commits };
}
