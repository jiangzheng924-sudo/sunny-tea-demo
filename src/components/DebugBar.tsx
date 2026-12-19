"use client";

export interface DebugInfo {
  requestId?: string;
  model?: string;
  latencyMs?: number;
  promptVersion?: string;
}

interface Props {
  info: DebugInfo | null;
  enabled: boolean;
}

export default function DebugBar({ info, enabled }: Props) {
  if (!enabled) return null;
  return (
    <div className="fixed bottom-0 left-0 right-0 z-50 border-t border-white/20 bg-[var(--ink-primary)] px-4 py-2 text-xs text-white/90">
      <div className="mx-auto flex max-w-[480px] flex-wrap gap-x-4 gap-y-1">
        {info ? (
          <>
            <span>model: {info.model ?? "-"}</span>
            <span>latency: {info.latencyMs ?? "-"}ms</span>
            <span>prompt: {info.promptVersion ?? "v3.0"}</span>
            <span>id: {info.requestId ?? "-"}</span>
          </>
        ) : (
          <span>调试模式已开启（?debug=1）</span>
        )}
      </div>
    </div>
  );
}
