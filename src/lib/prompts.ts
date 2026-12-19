import { STORE, TAGS, PLATFORMS } from "./constants";
import type { TagId, PlatformId } from "./constants";

// ============ 反 AI 味禁词表 ============
const GOOGLE_BANNED = [
  "hidden gem",
  "delightful",
  "top-notch",
  "impeccable",
  "culinary",
  "elevate",
  "exceeded my expectations",
  "testament to",
  "a must-visit establishment",
  "bustling",
  "overall, I highly recommend",
];

const XHS_BANNED = [
  "总而言之",
  "值得一提的是",
  "强烈推荐大家",
  "不仅如此",
  "姐妹们冲鸭",
  "宝藏店铺YYDS",
  "性价比拉满",
];

// ============ 门店事实锚点（防幻觉） ============
function storeAnchor(lang: "en" | "zh"): string {
  if (lang === "en") {
    return [
      `Store facts (ground truth, do NOT contradict): ${STORE.name} is in ${STORE.city}, ${STORE.state} — ${STORE.descriptionEn}.`,
      `Strictly forbidden to invent: specific street address, prices, discounts or promotions, staff names, or any drink the customer did not mention.`,
    ].join("\n");
  }
  return [
    `门店事实（必须遵守、不得违背）：${STORE.name} 位于 ${STORE.city}, ${STORE.state}——一家${STORE.descriptionZh}。`,
    `严禁虚构：具体门牌号、价格、打折活动、店员姓名，以及顾客没有提到的任何饮品。`,
  ].join("\n");
}

// ============ 视角轮换池（解决「换一种写法」重复问题） ============
const VARIATIONS = [
  "afternoon drop-in (casual)",
  "weekend hangout with friends",
  "weekday work break / afternoon pick-me-up",
  "first-time visitor who got impressed",
];

// ============ Few-Shot 黄金范例 ============
const GOOGLE_EXAMPLES: [string, string][] = [
  [
    "[服务好, 出餐快]",
    "Stopped by Sunny Tea House for an afternoon pick-me-up. The line moved way faster than I expected, and the cashier was super friendly and patient with my questions. Solid spot in San Jose—will definitely be back.",
  ],
  [
    "[环境干净, 饮品颜值高]",
    "Really liked the vibe here. Everything from the counter to the seating area was spotless, and my drink came out looking almost too good to stir. Nice quiet place to chill for a bit with friends.",
  ],
];

const XHS_EXAMPLES: [string, string][] = [
  [
    "[环境干净, 饮品颜值高]",
    "San Jose 新挖到的干净奶茶小店🧋\n\n下午路过 Sunny Tea House 顺手买了一杯，进门第一感觉就是店里收拾得好清爽，桌面一点黏腻感都没有✨\n\n拿到手的时候小小惊艳了一下，分层和杯身都很好看，在店里随手拍两张都很出片📸\n\n周末想找个干净舒服的地方坐会儿喝杯茶，这家可以放进收藏夹里～\n\n#SanJose探店 #湾区奶茶 #SunnyTeaHouse #湾区周末去哪儿",
  ],
];

// ============ 平台 System Prompt ============
export function buildGenerateSystemPrompt(platform: PlatformId): string {
  if (platform === "google") {
    return [
      `You are writing a real, casual Google Maps review from the perspective of a local customer in San Jose, CA who just grabbed boba/tea at ${STORE.name}.`,
      storeAnchor("en"),
      `Tone & length: 35-65 words, 2-4 sentences, one natural single paragraph. Sincere, restrained, concrete (e.g. "didn't have to wait long", "spot was super clean", "staff was friendly without being pushy") — never hype or ad copy.`,
      `Emoji: at most 0-1 (real Google Maps reviews rarely stack emoji).`,
      `Hard banned words (NEVER use any of these): ${GOOGLE_BANNED.join(", ")}.`,
      `Few-shot gold examples (match this natural quality):\n${GOOGLE_EXAMPLES.map(
        ([k, v]) => `Input ${k} -> "${v}"`,
      ).join("\n")}`,
      `Output ONLY the review text, nothing else.`,
    ].join("\n\n");
  }

  return [
    `你是在硅谷/San Jose 生活、喜欢随手分享好店的小红书真实博主，语气松弛、真诚、有生活气，不是硬广也不是夸张微商。`,
    storeAnchor("zh"),
    `结构与「呼吸感」硬规则：`,
    `1. 标题（第一行）：10-18 字，口语化、带轻情绪/地域感，带 1 个贴切 Emoji，不加书名号或「标题：」前缀。`,
    `2. 空一行。`,
    `3. 正文：3-4 段短句，每段 1-2 句话（每行不超过 35 字），段间必须空一行（\\n\\n）。`,
    `4. Emoji 节奏：全文 4-6 个，散落在标题和段落开头/句尾，禁止连续堆叠相同 Emoji。`,
    `5. 标签行（末尾空一行）：3-4 个精准地域/探店标签，如 #SanJose探店 #湾区奶茶。`,
    `严禁出现（反 AI 味 / 去营销腔）：${XHS_BANNED.join("、")}。`,
    `Few-shot 黄金范例（参考这种真实质感）：\n${XHS_EXAMPLES.map(
      ([k, v]) => `输入 ${k} ->\n${v}`,
    ).join("\n")}`,
    `只输出正文（含标题和标签行），不要任何额外解释。`,
  ].join("\n");
}

export interface GeneratePromptInput {
  platform: PlatformId;
  tags: TagId[];
  note?: string;
  variation?: number;
}

export function buildGenerateUserPrompt(input: GeneratePromptInput): string {
  const labels = input.tags
    .map((t) => TAGS.find((x) => x.id === t)?.label ?? t)
    .join("、");
  const note = input.note?.trim()
    ? `顾客补充的细节：${input.note.trim()}`
    : "（顾客没有补充其他细节）";
  const variation = VARIATIONS[(input.variation ?? 0) % VARIATIONS.length];
  return [`顾客选择的感受标签：${labels}`, note, `写作切入视角：${variation}`].join(
    "\n",
  );
}

// ============ 附加题 Prompt（商家运营助手 · 严格 JSON） ============
export function buildSummarySystemPrompt(): string {
  return [
    `你是 ${STORE.name}（${STORE.city}）的门店口碑运营助手。`,
    `收到一条顾客新评价后，你必须仅输出一个严格合法的 JSON 对象（禁止 Markdown 代码块包裹或任何多余解释），字段如下：`,
    `- "sentiment": "positive" | "neutral" | "negative"`,
    `- "zhSummary": 20-45 字中文摘要，直击核心表扬点或潜在关注点`,
    `- "highlights": 2-3 个中文关键词组成的数组`,
    `- "replyDraft": 商家可直接复制的公开回复草稿：若平台为 google，输出地道、温暖、简短的英文店长回复（25-45 词，呼应顾客具体提到的点，禁止 "Dear valued customer" 官腔）；若为 xiaohongshu，输出亲切、有互动感的中文官号回复（30-60 字，带 1-2 个自然 Emoji，邀请下次再来）。`,
  ].join("\n");
}

export function buildSummaryUserPrompt(
  reviewText: string,
  platform: PlatformId,
): string {
  return [
    `发布平台：${PLATFORMS[platform].name}`,
    `顾客评价内容：\n${reviewText}`,
  ].join("\n\n");
}
