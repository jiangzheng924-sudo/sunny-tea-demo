"use client";

import { useState } from "react";
import { ChevronDown, ChevronUp, Copy } from "lucide-react";
import { copyText } from "@/lib/clipboard";

export interface WeComReceipt {
  requestId: string;
  analysis: {
    sentiment: "positive" | "neutral" | "negative";
    zhSummary: string;
    highlights: string[];
    replyDraft: string;
  };
  webhook: {
    mode: "live" | "mock";
    sent: boolean;
    errcode?: number;
    errmsg?: string;
    targetMasked?: string;
    payload?: unknown;
  };
}

interface Props {
  receipt: WeComReceipt | null;
  syncing: boolean;
  onRepush: () => void;
}

export default function WeComReceiptDrawer({
  receipt,
  syncing,
  onRepush,
}: Props) {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  if (!receipt && !syncing) return null;

  const copyReply = async () => {
    if (!receipt) return;
    await copyText(receipt.analysis.replyDraft);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  const statusText = syncing
    ? "商家运营同步 · 生成中…"
    : receipt?.webhook.mode === "live"
      ? "商家运营同步 · ✅ 已生成摘要与回复并推送企微"
      : "沙箱演示模式 · 已生成摘要与回复（未配真实 Webhook）";

  return (
    <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)]">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center justify-between px-4 py-3 text-sm text-[var(--ink-primary)]"
      >
        <span>{statusText}</span>
        {open ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
      </button>

      {open && receipt && (
        <div className="space-y-3 border-t border-[var(--border-subtle)] px-4 py-3 text-sm">
          <div>
            <div className="text-xs text-[var(--ink-secondary)]">📌 中文摘要</div>
            <p className="mt-1">{receipt.analysis.zhSummary}</p>
          </div>

          <div>
            <div className="flex items-center justify-between text-xs text-[var(--ink-secondary)]">
              <span>✍️ 商家回复草稿</span>
              <button
                type="button"
                onClick={copyReply}
                className="flex items-center gap-1 text-xs underline"
              >
                <Copy size={12} /> {copied ? "已复制" : "复制"}
              </button>
            </div>
            <p className="mt-1 whitespace-pre-wrap text-neutral-700">
              {receipt.analysis.replyDraft}
            </p>
          </div>

          <div className="rounded-lg bg-neutral-50 p-3 text-xs text-[var(--ink-secondary)]">
            <div className="mb-1 font-medium">企微群消息拟真预览（Payload）</div>
            <pre className="whitespace-pre-wrap break-all font-mono">
              {JSON.stringify(receipt.webhook.payload, null, 2)}
            </pre>
          </div>

          <div className="flex items-center justify-between text-xs text-[var(--ink-secondary)]">
            <span>
              推送：{" "}
              {receipt.webhook.mode === "live"
                ? `已发送 (errcode=${receipt.webhook.errcode})`
                : "沙箱模式（未发送）"}
            </span>
            <button type="button" onClick={onRepush} className="underline">
              用当前编辑版重新推送
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
