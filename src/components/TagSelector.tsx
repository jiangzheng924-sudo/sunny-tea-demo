"use client";

import { TAGS } from "@/lib/constants";
import type { TagId } from "@/lib/constants";
import { Check } from "lucide-react";

interface Props {
  selected: TagId[];
  onChange: (tags: TagId[]) => void;
  onMaxExceeded?: () => void;
}

const MAX = 2;

export default function TagSelector({
  selected,
  onChange,
  onMaxExceeded,
}: Props) {
  const full = selected.length >= MAX;

  const toggle = (id: TagId) => {
    if (selected.includes(id)) {
      onChange(selected.filter((t) => t !== id));
    } else if (selected.length < MAX) {
      onChange([...selected, id]);
    } else {
      onMaxExceeded?.();
    }
  };

  return (
    <section>
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-medium text-[var(--ink-primary)]">
          01 / 这次体验最打动你的是？
        </h2>
        <span
          className={`rounded-full px-2 py-0.5 text-xs transition-colors ${
            full
              ? "bg-[var(--ink-primary)] text-white"
              : "bg-[var(--border-subtle)] text-[var(--ink-secondary)]"
          }`}
        >
          已选 {selected.length} / 2
        </span>
      </div>
      <div className="mt-3 grid grid-cols-2 gap-2">
        {TAGS.map((tag) => {
          const active = selected.includes(tag.id);
          const dim = full && !active;
          return (
            <button
              key={tag.id}
              type="button"
              onClick={() => toggle(tag.id)}
              className={`flex min-h-[44px] items-center justify-between rounded-lg border px-3 text-sm transition-all ${
                active
                  ? "border-[var(--ink-primary)] bg-[var(--ink-primary)] text-white"
                  : "border-[var(--border-subtle)] bg-[var(--bg-card)] text-[var(--ink-primary)]"
              } ${dim ? "opacity-45" : ""}`}
            >
              <span>{tag.label}</span>
              {active && <Check size={16} strokeWidth={2.5} />}
            </button>
          );
        })}
      </div>
    </section>
  );
}
