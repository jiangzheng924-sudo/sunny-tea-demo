"use client";

import { PLATFORMS, PLATFORM_IDS } from "@/lib/constants";
import type { PlatformId } from "@/lib/constants";

interface Props {
  value: PlatformId;
  onChange: (p: PlatformId) => void;
}

export default function PlatformSelector({ value, onChange }: Props) {
  return (
    <section>
      <h2 className="text-sm font-medium text-[var(--ink-primary)]">
        02 / 想发在哪个平台？
      </h2>
      <div className="mt-3 grid grid-cols-2 gap-2">
        {PLATFORM_IDS.map((id) => {
          const active = value === id;
          const p = PLATFORMS[id];
          return (
            <button
              key={id}
              type="button"
              onClick={() => onChange(id)}
              className={`min-h-[44px] rounded-lg border px-3 py-2 text-left transition-all ${
                active
                  ? "border-[var(--ink-primary)] bg-[var(--ink-primary)] text-white"
                  : "border-[var(--border-subtle)] bg-[var(--bg-card)] text-[var(--ink-primary)]"
              }`}
            >
              <div className="text-sm font-medium">{p.name}</div>
              <div
                className={`text-xs ${
                  active ? "text-white/70" : "text-[var(--ink-secondary)]"
                }`}
              >
                {p.note}
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
}
