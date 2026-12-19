import { z } from "zod";
import { TAG_IDS, PLATFORM_IDS } from "./constants";

// 接口 1：生成评价
export const generateRequestSchema = z.object({
  tags: z.array(z.enum(TAG_IDS)).min(1).max(2),
  platform: z.enum(PLATFORM_IDS),
  note: z.string().max(30).optional().default(""),
  variation: z.number().int().min(0).max(5).optional().default(0),
});

// 接口 2：附加题（摘要 + 商家回复 + 企微推送）
export const notifyRequestSchema = z.object({
  reviewText: z.string().min(5).max(1200),
  platform: z.enum(PLATFORM_IDS),
  tags: z.array(z.enum(TAG_IDS)).min(1).max(2),
  // 仅收 key 字符段，服务端固定拼 qyapi 官方域名，从根源杜绝 SSRF
  customWebhookKey: z
    .string()
    .regex(/^[a-fA-F0-9-]{20,64}$/)
    .optional()
    .default(""),
});

export type GenerateRequest = z.infer<typeof generateRequestSchema>;
export type NotifyRequest = z.infer<typeof notifyRequestSchema>;

// 统一错误返回格式
export interface ApiError {
  code: string;
  message: string;
  requestId: string;
}
