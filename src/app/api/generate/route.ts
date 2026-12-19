import { NextRequest } from "next/server";
import { generateRequestSchema } from "@/lib/schemas";
import {
  buildGenerateSystemPrompt,
  buildGenerateUserPrompt,
} from "@/lib/prompts";
import { chat } from "@/lib/llm";
import {
  isOriginAllowed,
  rateLimit,
  dailyCapCheck,
  makeRequestId,
} from "@/lib/guard";
import { MAX_REVIEW_TOKENS } from "@/lib/constants";

export const runtime = "nodejs";

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

function jsonError(
  status: number,
  code: string,
  message: string,
  requestId: string,
  retryAfter?: number,
): Response {
  return Response.json(
    { code, message, requestId },
    {
      status,
      ...(retryAfter ? { headers: { "Retry-After": String(retryAfter) } } : {}),
    },
  );
}

// 把整段文本按小片吐出，模拟流式，前端逐字渲染（演示稳定优先）
function sseResponse(meta: {
  text: string;
  model: string;
  requestId: string;
  latencyMs: number;
}): Response {
  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      const send = (event: string, data: unknown) =>
        controller.enqueue(
          encoder.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`),
        );
      const CHUNK = 6;
      for (let i = 0; i < meta.text.length; i += CHUNK) {
        send("delta", { text: meta.text.slice(i, i + CHUNK) });
        await sleep(24);
      }
      send("done", {
        requestId: meta.requestId,
        model: meta.model,
        latencyMs: meta.latencyMs,
      });
      controller.close();
    },
  });
  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Request-Id": meta.requestId,
      "X-Model-Used": meta.model,
    },
  });
}

export async function POST(req: NextRequest) {
  const requestId = makeRequestId();
  const origin = req.headers.get("origin");
  const ip =
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";

  // 1. Origin 校验
  if (!isOriginAllowed(origin)) {
    return jsonError(403, "FORBIDDEN_ORIGIN", "请求来源不受支持", requestId);
  }
  // 2. IP 限流
  const rl = rateLimit(ip);
  if (!rl.ok) {
    return jsonError(
      429,
      "RATE_LIMITED",
      "操作太频繁，请稍候几秒再试",
      requestId,
      rl.retryAfterSeconds,
    );
  }
  // 3. 日额度熔断
  if (!dailyCapCheck()) {
    return jsonError(429, "DAILY_CAP_REACHED", "今日 AI 体验额度已满", requestId);
  }

  // 4. 解析 + 校验入参
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return jsonError(400, "INVALID_INPUT", "请选择 1–2 个消费感受后再试", requestId);
  }
  const parsed = generateRequestSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError(400, "INVALID_INPUT", "请选择 1–2 个消费感受后再试", requestId);
  }
  const input = parsed.data;

  // 5. 调统一 LLM 层（主 DeepSeek，自动降级 Gemini）
  let text: string;
  let model: string;
  let latencyMs: number;
  try {
    const result = await chat(
      [
        { role: "system", content: buildGenerateSystemPrompt(input.platform) },
        { role: "user", content: buildGenerateUserPrompt(input) },
      ],
      { maxTokens: MAX_REVIEW_TOKENS },
    );
    text = result.text;
    model = result.model;
    latencyMs = result.latencyMs;
  } catch {
    return jsonError(
      502,
      "LLM_UPSTREAM_ERROR",
      "生成服务暂时繁忙，请稍后再试",
      requestId,
    );
  }

  // 6. SSE 流式返回
  return sseResponse({ text, model, requestId, latencyMs });
}
