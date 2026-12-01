import { createStore, get, set, update } from 'idb-keyval';
import { legacyLocalProjectSchema, localProjectSchema, migrateLegacyProject, type LocalProject, type ProjectInput } from '@printflow/shared';

const store = createStore('printflow-studio', 'projects');
// รุ่นที่เก็บขนาดเป็น cm; รุ่นเดิม (px) ถูกแปลงครั้งเดียวแล้วเขียนทับเป็นคีย์ใหม่
const key = 'projects-v2';
const legacyKey = 'projects-v1';
export async function loadProjects(): Promise<LocalProject[]> {
  await migrateLegacyProjects();
  const value: unknown = await get(key, store);
  return value === undefined ? [] : localProjectSchema.array().parse(value);
}
/** แปลงคีย์รุ่น px เดิมเป็น cm ครั้งเดียวก่อนอ่าน/เขียน เพื่อไม่ให้ข้อมูลเดิมหาย */
async function migrateLegacyProjects(): Promise<void> {
  if (await get(key, store) !== undefined) return;
  const legacy: unknown = await get(legacyKey, store);
  if (legacy === undefined) return;
  await set(key, legacyLocalProjectSchema.array().parse(legacy).map(migrateLegacyProject), store);
}
export async function updateProjects(change: (projects: LocalProject[]) => LocalProject[]): Promise<LocalProject[]> {
  await migrateLegacyProjects();
  let next: LocalProject[] = [];
  await update(key, (value: unknown) => {
    const existing = value === undefined ? [] : localProjectSchema.array().parse(value);
    next = localProjectSchema.array().parse(change(existing));
    return next;
  }, store);
  return next;
}
export function newProject(input: ProjectInput): LocalProject {
  const now = new Date().toISOString();
  return localProjectSchema.parse({...input, id: crypto.randomUUID(), status: 'draft', createdAt: now, updatedAt: now, document: {version: 1, background: '#ffffff', elements: []}});
}
export function downloadFile(content: string | Blob, name: string, type = 'application/json') {
  const url = URL.createObjectURL(content instanceof Blob ? content : new Blob([content], {type}));
  const anchor = document.createElement('a'); anchor.href = url; anchor.download = name; anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export function safeName(name: string) { return name.replace(/[<>:"/\\|?*\u0000-\u001f]/g, '-').slice(0, 100) || 'printflow'; }
