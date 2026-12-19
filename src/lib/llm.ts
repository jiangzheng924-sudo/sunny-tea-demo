import {
  MAX_REVIEW_TOKENS,
  MAX_SUMMARY_TOKENS,
  LLM_TIMEOUT_MS,
} from "./constants";

interface LLMConfig {
  name: string;
  baseURL: string;
  apiKey: string;
}

function primaryConfig(): LLMConfig | null {
  const key = process.env.DEEPSEEK_API_KEY;
  if (!key) return null;
  return {
    name: process.env.DEEPSEEK_MODEL || "deepseek-chat",
    baseURL: process.env.DEEPSEEK_BASE_URL || "https://api.deepseek.com",
    apiKey: key,
  };
}

function fallbackConfig(): LLMConfig | null {
  const key = process.env.GEMINI_API_KEY;
  if (!key) return null;
  return {
    name: "gemini-2.5-flash",
    baseURL: "https://generativelanguage.googleapis.com/v1beta/openai",
    apiKey: key,
  };
}

function configs(): LLMConfig[] {
  return [primaryConfig(), fallbackConfig()].filter(Boolean) as LLMConfig[];
}

export interface ChatMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

export interface ChatOptions {
  maxTokens?: number;
  json?: boolean;
}

export interface LLMResult {
  text: string;
  model: string;
  latencyMs: number;
}

async function chatOnce(
  cfg: LLMConfig,
  messages: ChatMessage[],
  opts: ChatOptions,
): Promise<LLMResult> {
  const started = Date.now();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), LLM_TIMEOUT_MS);
  try {
    const res = await fetch(`${cfg.baseURL.replace(/\/$/, "")}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${cfg.apiKey}`,
      },
      body: JSON.stringify({
        model: cfg.name,
        messages,
        temperature: 0.8,
        frequency_penalty: 0.25,
        max_tokens: opts.maxTokens ?? MAX_REVIEW_TOKENS,
        ...(opts.json ? { response_format: { type: "json_object" } } : {}),
        stream: false,
      }),
      signal: controller.signal,
    });
    if (!res.ok) {
      throw new Error(`upstream_status_${res.status}`);
    }
    const data = await res.json();
    const text: string = data?.choices?.[0]?.message?.content ?? "";
    if (!text) throw new Error("empty_completion");
    return { text, model: cfg.name, latencyMs: Date.now() - started };
  } finally {
    clearTimeout(timer);
  }
}

/**
 * 统一 LLM 调用层：主用 DeepSeek，失败自动降级 Gemini。
 * 采用「整段生成 + 前端逐字渲染」，保证移动端演示稳定；
 * 生产如需真 SSE，可在此层扩展 stream: true 的分块解析。
 */
export async function chat(
  messages: ChatMessage[],
  opts: ChatOptions = {},
): Promise<LLMResult> {
  const list = configs();
  if (list.length === 0) {
    throw new Error("no_llm_configured");
  }
  let lastErr: unknown;
  for (const cfg of list) {
    try {
      return await chatOnce(cfg, messages, opts);
    } catch (e) {
      lastErr = e;
    }
  }
  throw lastErr ?? new Error("llm_unavailable");
}

export function summaryChatOptions(): ChatOptions {
  return { maxTokens: MAX_SUMMARY_TOKENS, json: true };
}
