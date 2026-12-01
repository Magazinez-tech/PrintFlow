import { z } from 'zod';
import { dimensionCmSchema, MAX_DIMENSION_CM, MIN_DIMENSION_CM, pxToCm } from './units';
export * from './units';
export * from './providers';

export const moduleSchema = z.enum(['graphic', 'vinyl', 'mockup', 'marketing']);

export const projectInputSchema = z.object({
  name: z.string().trim().min(1, 'กรุณาระบุชื่อโครงการ').max(100),
  module: moduleSchema,
  width: dimensionCmSchema,
  height: dimensionCmSchema,
});
export const projectPatchSchema = projectInputSchema.partial().extend({status: z.enum(['draft', 'in_progress', 'completed']).optional()}).refine(v => Object.keys(v).length > 0);
const color = z.string().regex(/^#[\da-f]{6}$/i);
export const elementSchema = z.object({
  id: z.string().uuid(), kind: z.enum(['rect', 'circle', 'text']),
  x: z.number().finite().min(-20000).max(20000), y: z.number().finite().min(-20000).max(20000),
  width: z.number().positive().max(20000), height: z.number().positive().max(20000),
  scaleX: z.number().positive().max(100), scaleY: z.number().positive().max(100),
  angle: z.number().finite(), fill: color,
  text: z.string().max(2000).optional(), fontSize: z.number().min(8).max(1000).optional(),
});
export const documentSchema = z.object({version: z.literal(1), background: color, elements: z.array(elementSchema).max(200)});
export const localProjectSchema = projectInputSchema.extend({
  unit: z.literal('cm').default('cm'),
  id: z.string().uuid(), status: z.enum(['draft', 'in_progress', 'completed']),
  createdAt: z.string().datetime(), updatedAt: z.string().datetime(), document: documentSchema,
});
/** โครงการรุ่น Foundation แรกที่เก็บขนาดเป็น px — ใช้เพื่อแปลงข้อมูลเดิมเป็น cm */
const legacyDimensionPx = z.number().int().min(100).max(4000);
export const legacyLocalProjectSchema = projectInputSchema.omit({width: true, height: true}).extend({
  width: legacyDimensionPx, height: legacyDimensionPx,
  id: z.string().uuid(), status: z.enum(['draft', 'in_progress', 'completed']),
  createdAt: z.string().datetime(), updatedAt: z.string().datetime(), document: documentSchema,
});
/** px → cm โดยจำกัดไม่ให้เกินเพดานปัจจุบัน โครงการเดิมจึงไม่หายระหว่างอัปเดต */
export function migrateLegacyProject(project: z.infer<typeof legacyLocalProjectSchema>): LocalProject {
  const clamp = (px: number) => Math.min(MAX_DIMENSION_CM, Math.max(MIN_DIMENSION_CM, pxToCm(px)));
  return localProjectSchema.parse({...project, unit: 'cm', width: clamp(project.width), height: clamp(project.height)});
}
export const backupSchema = z.union([
  z.object({format: z.literal('printflow-project'), version: z.literal(1), project: legacyLocalProjectSchema}),
  z.object({format: z.literal('printflow-project'), version: z.literal(2), project: localProjectSchema}),
]);
/** อ่านไฟล์สำรองได้ทั้งรุ่น px เดิม (version 1) และรุ่น cm (version 2) แล้วคืนเป็น LocalProject หน่วย cm */
export function readBackup(value: unknown): LocalProject {
  const backup = backupSchema.parse(value);
  return 'unit' in backup.project ? backup.project : migrateLegacyProject(backup.project);
}
export type ProjectInput = z.infer<typeof projectInputSchema>;
export type LocalProject = z.infer<typeof localProjectSchema>;
export type DesignDocument = z.infer<typeof documentSchema>;
export type DesignElement = z.infer<typeof elementSchema>;
export type StudioModule = z.infer<typeof moduleSchema>;
export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;
export function detectRaster(bytes: Uint8Array): 'image/png' | 'image/jpeg' | null {
  if (bytes.length >= 8 && [137,80,78,71,13,10,26,10].every((v,i) => bytes[i] === v)) return 'image/png';
  if (bytes.length >= 3 && bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255) return 'image/jpeg';
  return null;
}
