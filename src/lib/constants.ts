// 门店事实锚点（所有 Prompt 都从这里取门店信息，防止幻觉）
export const STORE = {
  name: "Sunny Tea House",
  city: "San Jose",
  state: "California",
  descriptionEn: "a small shop for hand-made milk tea and fruit tea",
  descriptionZh: "手工现泡奶茶与水果茶小店",
} as const;

// 感受标签白名单（id 稳定，供前端与后端共用）
export const TAG_IDS = [
  "service",
  "fast",
  "clean",
  "aesthetics",
  "taste",
  "toppings",
] as const;

export type TagId = (typeof TAG_IDS)[number];

export const TAGS: { id: TagId; label: string }[] = [
  { id: "service", label: "服务好" },
  { id: "fast", label: "出餐快" },
  { id: "clean", label: "环境干净" },
  { id: "aesthetics", label: "饮品颜值高" },
  { id: "taste", label: "茶香不腻" },
  { id: "toppings", label: "小料很足" },
];

export function tagLabel(id: TagId): string {
  return TAGS.find((t) => t.id === id)?.label ?? id;
}

export const PLATFORM_IDS = ["google", "xiaohongshu"] as const;
export type PlatformId = (typeof PLATFORM_IDS)[number];

export const PLATFORMS: Record<
  PlatformId,
  { name: string; note: string; lang: "en" | "zh" }
> = {
  google: { name: "Google", note: "English · 本地真实口碑", lang: "en" },
  xiaohongshu: { name: "小红书", note: "中文 · 种草笔记风格", lang: "zh" },
};

// 跳转地址（移动端唤起 App / 打开网页入口）
export const JUMP_URLS: Record<PlatformId, string> = {
  google:
    "https://www.google.com/maps/search/?api=1&query=Sunny+Tea+House+San+Jose",
  xiaohongshu: "https://www.xiaohongshu.com/explore",
};

export const XHS_SCHEME = "xhsdiscover://home";

// 限流与额度
export const RATE_LIMIT = { perMinute: 10, perHour: 40 } as const;
export const DAILY_CAP = Number(process.env.DAILY_REQUEST_CAP || 300);

// 模型输出与超时上限（防烧钱 / 防失控）
export const MAX_REVIEW_TOKENS = 350;
export const MAX_SUMMARY_TOKENS = 300;
export const LLM_TIMEOUT_MS = 15000;
