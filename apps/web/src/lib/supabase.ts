import { createClient } from '@supabase/supabase-js';
const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
export const supabase = url && key ? createClient(url, key) : null;

/**
 * Supabase Auth ระบุตัวตนด้วยอีเมล จึงแมป "ชื่อผู้ใช้" ภายในทีมเป็นอีเมลบนโดเมนที่กำหนด
 * เช่น admin → admin@printflow.bid (ตั้ง VITE_AUTH_EMAIL_DOMAIN เพื่อเปลี่ยนโดเมน)
 */
export const AUTH_EMAIL_DOMAIN = import.meta.env.VITE_AUTH_EMAIL_DOMAIN || 'printflow.bid';
export function resolveLoginEmail(input: string): string {
  const value = input.trim().toLowerCase();
  return value.includes('@') ? value : `${value}@${AUTH_EMAIL_DOMAIN}`;
}
