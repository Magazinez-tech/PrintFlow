import { z } from 'zod';
import { dimensionCmSchema } from './units';

/**
 * สัญญาระหว่าง Worker กับผู้ให้บริการสร้างภาพ
 * ค่าที่นี่ต้องตรงกับ check constraint ของ public.generation_jobs ใน Supabase
 */
export const providerNameSchema = z.enum(['tokenme', 'vectorart']);
export type ProviderName = z.infer<typeof providerNameSchema>;
export const jobStatusSchema = z.enum(['pending', 'running', 'succeeded', 'failed', 'unknown']);
export type JobStatus = z.infer<typeof jobStatusSchema>;
/** จำนวนภาพสูงสุดต่อคำขอ ใช้คำนวณประมาณการค่าใช้จ่ายก่อนเรียกผู้ให้บริการ */
export const MAX_GENERATION_COUNT = 4;

export const generationRequestSchema = z.object({
  projectId: z.string().uuid(),
  provider: providerNameSchema,
  prompt: z.string().trim().min(3).max(2000),
  widthCm: dimensionCmSchema,
  heightCm: dimensionCmSchema,
  count: z.number().int().min(1).max(MAX_GENERATION_COUNT).default(1),
});
export type GenerationRequest = z.infer<typeof generationRequestSchema>;

/** งานข้อความ (TokenMe/LLM) — ยืนยันจาก GET /v1/models และ POST /v1/chat/completions แล้ว */
export const textCompletionRequestSchema = z.object({
  projectId: z.string().uuid(),
  provider: providerNameSchema,
  prompt: z.string().trim().min(1).max(8000),
  maxTokens: z.number().int().min(16).max(2048).default(512),
});
export type TextCompletionRequest = z.infer<typeof textCompletionRequestSchema>;

/** คีย์กันคิดเงินซ้ำ ต้องเป็น UUID เพราะผูกกับ unique(owner_id, idempotency_key) */
export const idempotencyKeySchema = z.string().uuid();
