-- หน่วยวัดหลักของโครงการเปลี่ยนเป็นเซนติเมตร (cm) เก็บทศนิยม 2 ตำแหน่ง
-- ค่าเดิมที่เคยเก็บเป็น px (100–4,000) ถูกแปลงด้วยสเกล 96 DPI: cm = px × 2.54 / 96
begin;
alter table public.projects drop constraint if exists projects_width_check;
alter table public.projects drop constraint if exists projects_height_check;
alter table public.projects
  alter column width type numeric(6,2) using round(width * 2.54 / 96, 2),
  alter column height type numeric(6,2) using round(height * 2.54 / 96, 2);
alter table public.projects add column unit text not null default 'cm' check (unit = 'cm');
alter table public.projects
  add constraint projects_width_cm_check check (width between 1 and 100),
  add constraint projects_height_cm_check check (height between 1 and 100);
comment on column public.projects.width is 'ความกว้างหน่วยเซนติเมตร (1–100 ซม.)';
comment on column public.projects.height is 'ความสูงหน่วยเซนติเมตร (1–100 ซม.)';
comment on column public.projects.unit is 'หน่วยวัดหลักของขนาดโครงการ ค่าที่รองรับคือ cm';
commit;
