import { maskSecret } from "./guard";
import type { PlatformId } from "./constants";

const WECOM_BASE = "https://qyapi.weixin.qq.com/cgi-bin/webhook/send?key=";

export interface WeComInput {
  platform: PlatformId;
  tagLabels: string[];
  reviewText: string;
  zhSummary: string;
  highlights: string[];
  replyDraft: string;
  requestId: string;
}

// 组装企微 Markdown 消息体
export function buildWeComMarkdownPayload(input: WeComInput) {
  const platformName =
    input.platform === "google" ? "Google Reviews (EN)" : "小红书 (ZH)";
  const safeQuote = (s: string) => s.replace(/\r?\n/g, "\n> ");
  return {
    msgtype: "markdown",
    markdown: {
      content: [
        "### 🧋 Sunny Tea House · 新口碑动态",
        `> **发布平台**：<font color="info">${platformName}</font>`,
        `> **核心标签**：${input.tagLabels.join(" / ")}`,
        `> **关键词**：${input.highlights.join(" · ")}`,
        "",
        "**📌 中文摘要**",
        input.zhSummary,
        "",
        "**💬 顾客评价内容**",
        `> ${safeQuote(input.reviewText)}`,
        "",
        "**✍️ 建议商家回复（可直接复制）**",
        `> ${safeQuote(input.replyDraft)}`,
        "",
        `<font color="comment">AI 评价助手自动推送 · ${input.requestId}</font>`,
      ].join("\n"),
    },
  };
}

export interface WeComSendResult {
  sent: boolean;
  errcode?: number;
  errmsg?: string;
  targetMasked?: string;
}

export async function sendWeCom(
  webhookUrl: string,
  payload: Record<string, unknown>,
): Promise<WeComSendResult> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);
  try {
    const res = await fetch(webhookUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });
    const data = await res.json();
    const errcode = data?.errcode as number | undefined;
    // 企微在 Key 错误 / 超频时仍可能返回 HTTP 200，必须校验 errcode === 0
    return {
      sent: errcode === 0,
      errcode,
      errmsg: data?.errmsg as string | undefined,
      targetMasked: maskSecret(webhookUrl),
    };
  } catch {
    return { sent: false, targetMasked: maskSecret(webhookUrl) };
  } finally {
    clearTimeout(timer);
  }
}

// 组装完整 Webhook 地址：只收 key 字符段，写死官方域名，杜绝 SSRF
export function resolveWebhookUrl(customKey: string): string | null {
  const envUrl = process.env.WECOM_WEBHOOK_URL;
  if (envUrl) return envUrl;
  if (customKey) return `${WECOM_BASE}${customKey}`;
  return null;
}
