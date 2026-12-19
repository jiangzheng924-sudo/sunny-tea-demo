"use client";

import { useState } from "react";
import { RefreshCw, Copy, ExternalLink } from "lucide-react";
import type { PlatformId } from "@/lib/constants";
import { PLATFORMS } from "@/lib/constants";
import { copyText, jumpToPlatform } from "@/lib/clipboard";

interface Props {
  platform: PlatformId;
  text: string;
  generating: boolean;
  onRegenerate: () => void;
  onTextChange: (t: string) => void;
}

export default function ReviewEditor({
  platform,
  text,
  generating,
  onRegenerate,
  onTextChange,
}: Props) {
  const [toast, setToast] = useState<string | null>(null);
  const [cooldown, setCooldown] = useState(false);

  const p = PLATFORMS[platform];
  const isEn = platform === "google";
  const wordCount = text.trim() ? text.trim().split(/\s+/).length : 0;
  const count = isEn ? `${wordCount} words` : `${text.length} 字数`;

  const handleRegenerate = () => {
    if (cooldown || generating) return;
    onRegenerate();
    setCooldown(true);
    setTimeout(() => setCooldown(false), 3000);
  };

  const handleCopyJump = async () => {
    const ok = await copyText(text);
    setToast(ok ? `已复制评价，正在为你打开 ${p.name}…` : "复制失败，请长按手动复制");
    setTimeout(() => setToast(null), 2200);
    jumpToPlatform(platform);
  };

  return (
    <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-4">
      <div className="flex items-center justify-between">
        <span className="text-xs text-[var(--ink-secondary)]">
          {isEn ? "Google Review · 英文草稿" : "小红书 · 中文种草草稿"}
        </span>
        <button
          type="button"
          onClick={handleRegenerate}
          disabled={generating || cooldown}
          className="flex items-center gap-1 rounded-md px-2 py-1 text-xs text-[var(--ink-secondary)] transition-colors hover:text-[var(--ink-primary)] disabled:opacity-40"
        >
          <RefreshCw size={14} />
          换一种写法
        </button>
      </div>

      <textarea
        value={text}
        onChange={(e) => onTextChange(e.target.value)}
        readOnly={generating}
        placeholder={generating ? "正在生成…" : "点击下方「生成我的评价」"}
        className="mt-3 min-h-[140px] w-full resize-none bg-transparent text-base leading-relaxed text-[var(--ink-primary)] outline-none placeholder:text-neutral-400"
      />

      {generating && (
        <div className="h-4 w-[2px] animate-pulse bg-[var(--ink-primary)]" />
      )}

      <div className="mt-2 flex items-center justify-between text-xs text-[var(--ink-secondary)]">
        <span>可自由修改内容</span>
        <span>{count}</span>
      </div>

      <button
        type="button"
        onClick={handleCopyJump}
        disabled={!text.trim() || generating}
        className="mt-3 flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[var(--ink-primary)] font-medium text-white transition-opacity disabled:opacity-40"
      >
        <Copy size={16} />
        一键复制并跳转至 {p.name}
        <ExternalLink size={14} />
      </button>
      <p className="mt-2 text-center text-xs text-[var(--ink-secondary)]">
        未自动跳转？{" "}
        <button
          type="button"
          className="underline"
          onClick={() => jumpToPlatform(platform)}
        >
          点此手动前往 →
        </button>
      </p>

      {toast && (
        <div className="fixed left-1/2 top-4 z-50 -translate-x-1/2 rounded-full bg-[var(--ink-primary)] px-4 py-2 text-sm text-white shadow-lg">
          {toast}
        </div>
      )}
    </div>
  );
}
