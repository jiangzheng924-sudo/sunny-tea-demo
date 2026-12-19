import { JUMP_URLS, XHS_SCHEME } from "./constants";
import type { PlatformId } from "./constants";

// ============ 剪贴板双级兼容 ============
export async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // 降级到 legacy 方案
  }
  return legacyCopy(text);
}

function legacyCopy(text: string): boolean {
  try {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.setAttribute("readonly", "");
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    ta.setSelectionRange(0, 99999);
    const ok = document.execCommand("copy");
    document.body.removeChild(ta);
    return ok;
  } catch {
    return false;
  }
}

// ============ 平台唤起 + 降级 ============
export function jumpToPlatform(platform: PlatformId): void {
  if (platform === "xiaohongshu") {
    let handled = false;
    const onVisible = () => {
      if (document.hidden) {
        handled = true;
        document.removeEventListener("visibilitychange", onVisible);
      }
    };
    document.addEventListener("visibilitychange", onVisible);
    try {
      // 尝试 Scheme 唤起 App
      window.location.href = XHS_SCHEME;
    } catch {
      /* ignore */
    }
    // 1200ms 后仍在当前页则降级网页（含微信内置浏览器场景）
    setTimeout(() => {
      if (!handled) {
        window.location.href = JUMP_URLS.xiaohongshu;
      }
    }, 1200);
    return;
  }
  window.open(JUMP_URLS[platform], "_blank");
}
