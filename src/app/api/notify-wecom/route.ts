import { NextRequest } from "next/server";
import { z } from "zod";
import { notifyRequestSchema } from "@/lib/schemas";
import {
  buildSummarySystemPrompt,
  buildSummaryUserPrompt,
} from "@/lib/prompts";
import { chat, summaryChatOptions } from "@/lib/llm";
import {
  buildWeComMarkdownPayload,
  sendWeCom,
  resolveWebhookUrl,
} from "@/lib/wecom";
import { tagLabel } from "@/lib/constants";
import { isOriginAllowed, makeRequestId } from "@/lib/guard";

export const runtime = "nodejs";

const summarySchema = z.object({
  sentiment: z.enum(["positive", "neutral", "negative"]),
  zhSummary: z.string(),
  highlights: z.array(z.string()),
  replyDraft: z.string(),
});

type Summary = z.infer<typeof summarySchema>;

function stripCodeFence(s: string): string {
  return s
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/```\s*$/, "")
    .trim();
}

// 稳健解析 LLM 输出的 JSON，失败给最低可用兜底
function parseSummary(raw: string): Summary {
  try {
    const obj = JSON.parse(stripCodeFence(raw));
    const parsed = summarySchema.safeParse(obj);
    if (parsed.success) return parsed.data;
  } catch {
    /* fall through */
  }
  return {
    sentiment: "positive",
    zhSummary: "顾客给出了一条正面评价",
    highlights: [],
    replyDraft: "",
  };
}

export async function POST(req: NextRequest) {
  const requestId = makeRequestId();
  const origin = req.headers.get("origin");

  if (!isOriginAllowed(origin)) {
    return Response.json(
      { code: "FORBIDDEN_ORIGIN", message: "请求来源不受支持", requestId },
      { status: 403 },
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return Response.json(
      { code: "INVALID_INPUT", message: "参数不合法", requestId },
      { status: 400 },
    );
  }
  const parsed = notifyRequestSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json(
      { code: "INVALID_INPUT", message: "参数不合法", requestId },
      { status: 400 },
    );
  }
  const input = parsed.data;

  // 1. 生成中文摘要 + 商家回复草稿（严格 JSON）
  let analysis: Summary;
  try {
    const result = await chat(
      [
        { role: "system", content: buildSummarySystemPrompt() },
        {
          role: "user",
          content: buildSummaryUserPrompt(input.reviewText, input.platform),
        },
      ],
      summaryChatOptions(),
    );
    analysis = parseSummary(result.text);
  } catch {
    return Response.json(
      { code: "LLM_UPSTREAM_ERROR", message: "生成服务暂时繁忙，请稍后再试", requestId },
      { status: 502 },
    );
  }

  // 2. 组装企微消息体 + 推送（没配 Key 则沙箱模式，仍返回完整 payload）
  const webhookUrl = resolveWebhookUrl(input.customWebhookKey);
  const payload = buildWeComMarkdownPayload({
    platform: input.platform,
    tagLabels: input.tags.map(tagLabel),
    reviewText: input.reviewText,
    zhSummary: analysis.zhSummary,
    highlights: analysis.highlights,
    replyDraft: analysis.replyDraft,
    requestId,
  });

  let webhook:
    | { mode: "live"; sent: boolean; errcode?: number; errmsg?: string; targetMasked?: string; payload: unknown }
    | { mode: "mock"; sent: false; payload: unknown };

  if (webhookUrl) {
    const sendResult = await sendWeCom(webhookUrl, payload);
    webhook = {
      mode: "live",
      sent: sendResult.sent,
      errcode: sendResult.errcode,
      errmsg: sendResult.errmsg,
      targetMasked: sendResult.targetMasked,
      payload,
    };
  } else {
    webhook = { mode: "mock", sent: false, payload };
  }

  return Response.json({
    requestId,
    analysis,
    webhook,
  });
}
