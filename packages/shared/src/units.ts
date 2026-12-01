import { z } from 'zod';

/**
 * หน่วยวัดหลักของโปรเจกต์คือเซนติเมตร (cm)
 * ผืนผ้าใบของ Fabric ใช้ px ภายในที่สเกลคงที่ 96 DPI: 1 ซม. = 96 / 2.54 = 37.795275590551185 px
 * จึงแปลงไปกลับได้เสมอ (ปัดเศษทศนิยม 2 ตำแหน่งของ cm)
 */
export const PX_PER_CM = 96 / 2.54;
export const MIN_DIMENSION_CM = 1;
export const MAX_DIMENSION_CM = 100;
export const cmToPx = (cm: number) => Math.round(cm * PX_PER_CM);
export const pxToCm = (px: number) => Math.round((px / PX_PER_CM) * 100) / 100;
/** ปัดขนาดเป็นทศนิยม 2 ตำแหน่งของเซนติเมตร */
const roundCm = (cm: number) => Math.round(cm * 100) / 100;
/** แสดง cm แบบสั้น เช่น 10, 9.5, 29.7 */
export const formatCm = (cm: number) => String(roundCm(cm));
export const dimensionCmSchema = z.number().min(MIN_DIMENSION_CM).max(MAX_DIMENSION_CM).transform(roundCm);
