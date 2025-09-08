import injectSidebar from "./overlay/sidebar";
import { initBranchCapture } from "./branch-capture";
import { indexCurrentThreadFromDom, connectPendingParentIfAny } from "./thread-indexer";

(async function main() {
  try {
    initBranchCapture();          // לוכד יצירת Branch כדי לדעת מי ילד של מי
    await indexCurrentThreadFromDom(); // מאנדקס את השיחה הנוכחית כקומיטים (user/assistant)
    await connectPendingParentIfAny(); // מחבר parent/child אם רלוונטי
    injectSidebar();              // מזריק סיידבר “מתחת ל-Chats”
  } catch (e) {
    console.warn("[ChatGraph] init failed", e);
  }
})();
