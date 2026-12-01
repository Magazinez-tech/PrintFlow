import { z } from 'zod';

/**
 * อ่านและตรวจ configuration จาก environment ของ Worker
 * กติกา: ฟังก์ชันในไฟล์นี้ห้ามคืนหรือ log ค่าลับ (API key / webhook) ออกไป
 * ค่าที่รายงานออกภายนอกมีเฉพาะ "ชื่อตัวแปรที่ยังขาด" และ boolean สถานะ
 */
const optionalText = z.preprocess(
  value => (typeof value === 'string' && value.trim() === '' ? undefined : value),
  z.string().trim().min(1).optional(),
);
const optionalUrl = z.preprocess(
  value => (typeof value === 'string' && value.trim() === '' ? undefined : value),
  z.string().url().optional(),
);
const optionalAmount = z.preprocess(
  value => (typeof value === 'string' && value.trim() === '' ? undefined : value),
  z.coerce.number().finite().nonnegative().optional(),
);
const flag = z.preprocess(
  value => {
    const text = typeof value === 'string' ? value.trim().toLowerCase() : value;
    return text === '' ? undefined : text;
  },
  z.enum(['true', 'false']).optional(),
);

export const envSchema = z.object({
  SUPABASE_URL: optionalUrl,
  SUPABASE_PUBLISHABLE_KEY: optionalText,
  ALLOWED_ORIGIN: optionalUrl,
  AI_ENABLED: flag,
  AI_DAILY_BUDGET_USD: optionalAmount,
  AI_ESTIMATED_COST_USD: optionalAmount,
  TOKENME_API_KEY: optionalText,
  TOKENME_BASE_URL: optionalUrl,
  TOKENME_MODEL: optionalText,
  VECTORART_API_KEY: optionalText,
  VECTORART_BASE_URL: optionalUrl,
  DISCORD_WEBHOOK_URL: optionalUrl,
});

/** โมเดลเริ่มต้นที่ยืนยันว่ามีจริงจาก GET /v1/models ของ TokenMe */
export const DEFAULT_TOKENME_MODEL = 'deepseek-ai/deepseek-v4.1-flash-1017';
export type ProviderCredentials = {apiKey?: string; baseUrl?: string; model?: string};
export type AppConfig = {
  /** origin ที่อนุญาต คั่นด้วย comma ใน ALLOWED_ORIGIN เพื่อรองรับ dev + production พร้อมกัน */
  allowedOrigins: string[];
  supabase: {url?: string; publishableKey?: string; configured: boolean};
  ai: {
    enabled: boolean;
    dailyBudgetUsd?: number;
    estimatedCostUsd?: number;
    providers: Record<'tokenme' | 'vectorart', ProviderCredentials>;
  };
  discordConfigured: boolean;
  /** ชื่อ environment variable ที่ยังไม่ถูกกำหนด — ไม่ใช่ค่า */
  missing: string[];
  /** ชื่อ environment variable ที่กำหนดแล้วแต่รูปแบบไม่ถูกต้อง — ไม่ใช่ค่า */
  invalid: string[];
};

const aiEnvNames = ['TOKENME_API_KEY', 'TOKENME_BASE_URL', 'VECTORART_API_KEY', 'VECTORART_BASE_URL', 'AI_DAILY_BUDGET_USD', 'AI_ESTIMATED_COST_USD'];
/** ALLOWED_ORIGIN รองรับหลาย origin คั่นด้วย comma; origin ที่ไม่ใช่ http(s) ถูกตัดทิ้ง */
export function parseAllowedOrigins(raw: unknown): string[] {
  const list = Array.isArray(raw) ? raw.map(String) : String(raw ?? '').split(',');
  return [...new Set(list.map(value => value.trim()).filter(value => /^https?:\/\/[^/\s]+$/i.test(value)))];
}

export function readConfig(env: Record<string, unknown>): AppConfig {
  const parsed = envSchema.safeParse(env);
  const data = parsed.success ? parsed.data : {};
  const invalid = parsed.success ? [] : [...new Set(parsed.error.issues.map(issue => String(issue.path[0] ?? 'UNKNOWN')))];
  const missing = aiEnvNames.filter(name => (data as Record<string, unknown>)[name] === undefined);
  return {
    allowedOrigins: parseAllowedOrigins(data.ALLOWED_ORIGIN ?? env.ALLOWED_ORIGIN ?? 'http://127.0.0.1:5173'),
    supabase: {
      url: data.SUPABASE_URL,
      publishableKey: data.SUPABASE_PUBLISHABLE_KEY,
      configured: Boolean(data.SUPABASE_URL && data.SUPABASE_PUBLISHABLE_KEY),
    },
    ai: {
      enabled: data.AI_ENABLED === 'true',
      dailyBudgetUsd: data.AI_DAILY_BUDGET_USD,
      estimatedCostUsd: data.AI_ESTIMATED_COST_USD,
      providers: {
        tokenme: {apiKey: data.TOKENME_API_KEY, baseUrl: data.TOKENME_BASE_URL, model: data.TOKENME_MODEL ?? (data.TOKENME_API_KEY ? DEFAULT_TOKENME_MODEL : undefined)},
        vectorart: {apiKey: data.VECTORART_API_KEY, baseUrl: data.VECTORART_BASE_URL},
      },
    },
    discordConfigured: Boolean(data.DISCORD_WEBHOOK_URL),
    missing,
    invalid,
  };
}
