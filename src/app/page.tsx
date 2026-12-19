"use client";

import { useState, useCallback, useEffect } from "react";
import { Sparkles } from "lucide-react";
import TagSelector from "@/components/TagSelector";
import PlatformSelector from "@/components/PlatformSelector";
import ReviewEditor from "@/components/ReviewEditor";
import WeComReceiptDrawer from "@/components/WeComReceiptDrawer";
import type { WeComReceipt } from "@/components/WeComReceiptDrawer";
import DebugBar from "@/components/DebugBar";
import type { DebugInfo } from "@/components/DebugBar";
import type { TagId, PlatformId } from "@/lib/constants";

function parseSSE(part: string): { event: string; data: unknown } | null {
  let event = "message";
  let dataStr = "";
  for (const line of part.split("\n")) {
    if (line.startsWith("event: ")) event = line.slice(7).trim();
    else if (line.startsWith("data: ")) dataStr += line.slice(6);
  }
  if (!dataStr) return null;
  try {
    return { event, data: JSON.parse(dataStr) };
  } catch {
    return null;
  }
}

export default function Home() {
  const [tags, setTags] = useState<TagId[]>([]);
  const [platform, setPlatform] = useState<PlatformId>("google");
  const [note, setNote] = useState("");
  const [noteOpen, setNoteOpen] = useState(false);
  const [variation, setVariation] = useState(0);

  const [text, setText] = useState("");
  const [generating, setGenerating] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const [receipt, setReceipt] = useState<WeComReceipt | null>(null);
  const [syncing, setSyncing] = useState(false);

  const [debug, setDebug] = useState<DebugInfo | null>(null);
  const [debugEnabled, setDebugEnabled] = useState(false);

  useEffect(() => {
    setDebugEnabled(
      new URLSearchParams(window.location.search).get("debug") === "1",
    );
  }, []);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2200);
  };

  const triggerWeCom = useCallback(
    async (reviewText: string) => {
      if (!reviewText.trim() || tags.length === 0) return;
      setSyncing(true);
      try {
        const res = await fetch("/api/notify-wecom", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ reviewText, platform, tags }),
        });
        if (res.ok) setReceipt(await res.json());
      } catch {
        /* 静默失败，不打断主流程 */
      } finally {
        setSyncing(false);
      }
    },
    [platform, tags],
  );

  const generate = useCallback(
    async (variationIndex: number) => {
      if (tags.length === 0) {
        showToast("请先选择 1–2 个消费感受");
        return;
      }
      setGenerating(true);
      setReceipt(null);
      setText("");
      setDebug(null);
      let full = "";
      try {
        const res = await fetch("/api/generate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            tags,
            platform,
            note,
            variation: variationIndex,
          }),
        });
        if (!res.ok || !res.body) {
          const data = await res.json().catch(() => null);
          showToast(data?.message ?? "生成失败，请稍后重试");
          return;
        }
        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";
        while (true) {
          const { value, done } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const parts = buffer.split("\n\n");
          buffer = parts.pop() ?? "";
          for (const part of parts) {
            const ev = parseSSE(part);
            if (!ev) continue;
            if (ev.event === "delta") {
              full += (ev.data as { text: string }).text;
              setText(full);
            } else if (ev.event === "done") {
              const d = ev.data as {
                requestId: string;
                model: string;
                latencyMs: number;
              };
              setDebug({
                requestId: d.requestId,
                model: d.model,
                latencyMs: d.latencyMs,
                promptVersion: "v3.0",
              });
            } else if (ev.event === "error") {
              const d = ev.data as { message?: string };
              showToast(d.message ?? "生成失败");
            }
          }
        }
        if (full) triggerWeCom(full);
      } catch {
        showToast("网络异常，请重试");
      } finally {
        setGenerating(false);
      }
    },
    [tags, platform, note, triggerWeCom],
  );

  const handleGenerate = () => generate(variation);
  const handleRegenerate = () => {
    const next = (variation + 1) % 6;
    setVariation(next);
    generate(next);
  };

  return (
    <main className="mx-auto max-w-[480px] px-4 py-6 pb-[env(safe-area-inset-bottom)]">
      <header className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">
            Sunny Tea House
          </h1>
          <p className="text-xs text-[var(--ink-secondary)]">
            San Jose, CA · 评价助手
          </p>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-[var(--accent-tea)]" />
          <span className="text-xs text-[var(--ink-secondary)]">1 min</span>
        </div>
      </header>

      <div className="space-y-6">
        <TagSelector
          selected={tags}
          onChange={setTags}
          onMaxExceeded={() => showToast("最多选择 2 项，点已选标签可取消")}
        />

        <div>
          <button
            type="button"
            onClick={() => setNoteOpen((v) => !v)}
            className="text-xs text-[var(--ink-secondary)] underline"
          >
            + 补充点单细节（选填，如饮品名）
          </button>
          {noteOpen && (
            <input
              value={note}
              onChange={(e) => setNote(e.target.value.slice(0, 30))}
              placeholder="如：乌龙鲜奶茶半糖"
              className="mt-2 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] px-3 py-2 text-sm outline-none"
            />
          )}
        </div>

        <PlatformSelector value={platform} onChange={setPlatform} />

        <button
          type="button"
          onClick={handleGenerate}
          disabled={generating || tags.length === 0}
          className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[var(--ink-primary)] font-medium text-white transition-opacity disabled:opacity-35"
        >
          <Sparkles size={16} />
          {generating
            ? "正在生成…"
            : tags.length === 0
              ? "请先选择 1–2 个消费感受"
              : "生成我的评价"}
        </button>

        {(text || generating) && (
          <ReviewEditor
            platform={platform}
            text={text}
            generating={generating}
            onRegenerate={handleRegenerate}
            onTextChange={setText}
          />
        )}

        <WeComReceiptDrawer
          receipt={receipt}
          syncing={syncing}
          onRepush={() => triggerWeCom(text)}
        />
      </div>

      {toast && (
        <div className="fixed left-1/2 top-4 z-50 -translate-x-1/2 rounded-full bg-[var(--ink-primary)] px-4 py-2 text-sm text-white shadow-lg">
          {toast}
        </div>
      )}

      <DebugBar info={debug} enabled={debugEnabled} />
    </main>
  );
}
