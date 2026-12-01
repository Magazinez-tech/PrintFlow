import { lazy, Suspense, useEffect, useRef, useState, type FormEvent } from 'react';
import { LayoutDashboard, FolderOpen, PenTool, ScanLine, Box, Megaphone, Settings, Plus, Search, SlidersHorizontal, Upload, HardDrive, Sparkles, ChevronDown, MoreHorizontal, Download, Trash2, Copy, Pencil, Check, Cloud, LogOut, Layers, X } from 'lucide-react';
import { MAX_DIMENSION_CM, MIN_DIMENSION_CM, formatCm, projectInputSchema, readBackup, type LocalProject, type StudioModule } from '@printflow/shared';
import { Button } from './components/ui/button';
import { Modal } from './components/Modal';
import { ProjectPreview } from './components/ProjectPreview';
import { downloadFile, loadProjects, newProject, updateProjects, safeName } from './lib/projects';
import { supabase, resolveLoginEmail } from './lib/supabase';
import { LoginGate } from './components/LoginGate';

const Editor = lazy(() => import('./components/Editor'));
const modules = [
  {id: 'graphic', label: 'Graphic Studio', thai: 'กราฟิกและเวกเตอร์', icon: PenTool, className: 'graphic', description: 'เริ่มจากไอเดีย สู่ชิ้นงานที่เป็นคุณ', detail: 'จัดวางข้อความและรูปทรง ปรับสี แล้วส่งออกเป็น SVG หรือ PNG', ready: true},
  {id: 'vinyl', label: 'Vinyl Designer', thai: 'ไวนิลและสติ๊กเกอร์', icon: ScanLine, className: 'vinyl', description: 'ออกแบบให้พร้อมสำหรับงานพิมพ์', detail: 'อยู่ในระยะกำหนดหน่วยจริง Bleed เส้นตัด และมาตรฐานสีร่วมกับกระบวนการผลิต', ready: false},
  {id: 'mockup', label: 'Mockup Studio', thai: 'ภาพจำลองสินค้า', icon: Box, className: 'mockup', description: 'เห็นภาพจริง ก่อนเริ่มผลิต', detail: 'วางแผนระบบ Template และ Perspective ในเบราว์เซอร์ ยังไม่เปิดสร้าง Mockup', ready: false},
  {id: 'marketing', label: 'Marketing Studio', thai: 'คอนเทนต์และสื่อโฆษณา', icon: Megaphone, className: 'marketing', description: 'เล่าเรื่องแบรนด์ให้น่าสนใจ', detail: 'เตรียมเชื่อม TokenMe สำหรับ Caption และแนวคิดคอนเทนต์ ยังไม่มีการเรียก AI', ready: false},
] as const;
type View = 'home' | 'projects' | 'settings' | StudioModule;
const date = (value: string) => new Intl.DateTimeFormat('th-TH', {day:'numeric', month:'short', timeZone:'Asia/Bangkok'}).format(new Date(value));

export default function App() {
  const [view, setView] = useState<View>('home'), [projects, setProjects] = useState<LocalProject[]>([]), [loading, setLoading] = useState(true), [storageReady, setStorageReady] = useState(false);
  const [error, setError] = useState(''), [notice, setNotice] = useState(''), [query, setQuery] = useState(''), [sort, setSort] = useState('recent');
  const [create, setCreate] = useState(false), [edit, setEdit] = useState<LocalProject | null>(null), [active, setActive] = useState<LocalProject | null>(null), [remove, setRemove] = useState<LocalProject | null>(null), [busy, setBusy] = useState(false);
  const [menu, setMenu] = useState<string | null>(null), [mobileNav, setMobileNav] = useState(false);
  // เมื่อตั้งค่า Supabase แล้วต้องล็อกอินก่อนใช้พื้นที่ทำงาน; ถ้ายังไม่ตั้งค่าเว็บจะทำงานแบบ local เหมือนเดิม
  const [auth, setAuth] = useState<'checking' | 'signed-in' | 'signed-out'>(supabase ? 'checking' : 'signed-in');
  useEffect(() => {
    if (!supabase) return;
    void supabase.auth.getSession().then(({data}) => setAuth(data.session ? 'signed-in' : 'signed-out'));
    const {data} = supabase.auth.onAuthStateChange((_event, session) => setAuth(session ? 'signed-in' : 'signed-out'));
    return () => data.subscription.unsubscribe();
  }, []);
  const importRef = useRef<HTMLInputElement>(null), current = useRef(projects), mutation = useRef(false);
  useEffect(() => {loadProjects().then(data => {setProjects(data); current.current = data; setStorageReady(true);}).catch(() => setError('อ่านข้อมูลโครงการไม่สำเร็จ กรุณาเปิดใช้งานพื้นที่จัดเก็บของเบราว์เซอร์ หรือตรวจข้อมูลสำรองก่อนใช้งานต่อ')).finally(() => setLoading(false));}, []);
  useEffect(() => {if (!notice) return; const timer = setTimeout(() => setNotice(''), 4500); return () => clearTimeout(timer);}, [notice]);
  async function commit(update: (p: LocalProject[]) => LocalProject[]) {
    if (!storageReady) throw new Error('Storage unavailable');
    if (mutation.current) throw new Error('Another operation is in progress');
    mutation.current = true; setBusy(true);
    try {const next = await updateProjects(update); current.current = next; setProjects(next); setError('');}
    finally {mutation.current = false; setBusy(false);}
  }
  async function saveProject(project: LocalProject) {await commit(all => {
    const stored = all.find(p => p.id === project.id);
    if (!stored || stored.updatedAt !== active?.updatedAt) throw new Error('Project changed in another tab. Export a backup before reloading.');
    return all.map(p => p.id === project.id ? project : p);
  }); setActive(project);}
  function navigate(next: View) {setView(next); setQuery(''); setMobileNav(false); setMenu(null);}
  async function importProject(file?: File) {
    if (!file) return;
    try {
      if (file.size > 2 * 1024 * 1024) throw new Error('File too large');
      const project = readBackup(JSON.parse(await file.text()));
      const copy = {...project, id: crypto.randomUUID(), name: `${project.name.slice(0,85)} (นำเข้า)`, updatedAt: new Date().toISOString()};
      await commit(all => [copy, ...all]); setNotice('นำเข้าไฟล์สำรองแล้ว');
    } catch {setError('นำเข้าไม่สำเร็จ ใช้ไฟล์ .printflow.json ที่ส่งออกจาก PrintFlow ขนาดไม่เกิน 2 MB');}
  }
  const selectedModule = modules.find(m => m.id === view);
  const filtered = projects.filter(p => (!selectedModule || p.module === selectedModule.id) && p.name.toLowerCase().includes(query.toLowerCase())).sort((a,b) => sort === 'name' ? a.name.localeCompare(b.name, 'th') : b.updatedAt.localeCompare(a.updatedAt));
  if (auth === 'checking') return <main className="loading-screen">กำลังตรวจสอบสถานะการเข้าสู่ระบบ…</main>;
  if (auth === 'signed-out') return <LoginGate/>;


  if (active) return <Suspense fallback={<main className="loading-screen">กำลังเปิด Graphic Studio…</main>}><Editor key={active.id} project={active} onSave={saveProject} onClose={() => setActive(null)}/></Suspense>;
  return <div className="app-shell">
    <aside className={`sidebar ${mobileNav ? 'sidebar-open' : ''}`}><a href="#" className="brand" onClick={e => {e.preventDefault(); navigate('home');}}><span className="brand-mark"><Layers size={25}/></span><span>PrintFlow<small>AI STUDIO</small></span></a><button className="mobile-close" aria-label="ปิดเมนู" onClick={() => setMobileNav(false)}><X/></button>
      <div className="workspace-tag"><div className="workspace-avatar">P</div><div><strong>พื้นที่ทำงานของฉัน</strong><span>Internal workspace</span></div></div>
      <nav aria-label="เมนูหลัก"><p className="nav-label">WORKSPACE</p><button className={view === 'home' ? 'nav-item active' : 'nav-item'} onClick={() => navigate('home')}><LayoutDashboard size={19}/>ภาพรวม</button><button className={view === 'projects' ? 'nav-item active' : 'nav-item'} onClick={() => navigate('projects')}><FolderOpen size={19}/>โครงการทั้งหมด<span className="nav-count">{projects.length}</span></button><p className="nav-label studio-label">CREATIVE TOOLS</p>{modules.map(m => <button key={m.id} className={view === m.id ? 'nav-item active' : 'nav-item'} onClick={() => navigate(m.id)}><m.icon size={19}/>{m.label}{!m.ready && <span className="soon-dot" title="อยู่ในแผนพัฒนา"/>}</button>)}</nav>
      <div className="sidebar-bottom"><div className="local-card"><HardDrive size={19}/><strong>งานของคุณ อยู่กับคุณ</strong><p>บันทึกในเบราว์เซอร์นี้<br/>ส่งออกไฟล์สำรองได้ทุกเมื่อ</p><span>LOCAL WORKSPACE</span></div><button className={view === 'settings' ? 'nav-item active' : 'nav-item'} onClick={() => navigate('settings')}><Settings size={19}/>การเชื่อมต่อระบบ</button><div className="sidebar-foot"><span>PrintFlow v0.1</span><span>Foundation</span></div></div>
    </aside>
    <div className="main-shell"><header className="topbar"><div className="flex items-center gap-3"><Button variant="ghost" size="icon" className="mobile-toggle" aria-label="เปิดเมนู" onClick={() => setMobileNav(true)}><MoreHorizontal/></Button><span className="breadcrumb">พื้นที่ทำงาน <span>/</span> <strong>{view === 'home' ? 'ภาพรวม' : view === 'projects' ? 'โครงการทั้งหมด' : view === 'settings' ? 'การเชื่อมต่อระบบ' : selectedModule?.label}</strong></span></div><span className="local-badge"><HardDrive size={14}/>บันทึกบนเครื่อง</span></header>
      <main className="main-content">
        {error && <div className="error-banner" role="alert">{error}</div>}
        {view === 'settings' ? <SettingsPanel/> : <>
          <div className="page-heading"><div><p className="eyebrow">YOUR CREATIVE WORKSPACE</p><h1>{view === 'home' ? 'พื้นที่เล็ก ๆ สำหรับไอเดียใหญ่' : view === 'projects' ? 'โครงการทั้งหมด' : selectedModule?.label}</h1><p>{view === 'home' ? 'รวมงานออกแบบของทีม ตั้งแต่ไอเดียแรกจนถึงไฟล์พร้อมส่งต่อ' : selectedModule?.detail || 'จัดการชิ้นงาน และกลับมาสานต่อไอเดียของคุณ'}</p></div>{(!selectedModule || selectedModule.ready) && <Button disabled={!storageReady || busy} onClick={() => setCreate(true)}><Plus size={18}/>สร้างโครงการ</Button>}</div>
          {view === 'home' && <><section className="hero-panel"><div className="hero-copy"><span className="hero-kicker"><Sparkles size={15}/> MADE FOR YOUR NEXT IDEA</span><h2>ออกแบบได้เต็มที่<br/><span>ให้ทุกไอเดียเป็นชิ้นงาน</span></h2><p>เริ่มสร้างกราฟิกด้วยเครื่องมือในเบราว์เซอร์<br/>แล้วส่งต่อเป็นไฟล์เวกเตอร์ที่แก้ไขได้</p><Button disabled={!storageReady || busy} onClick={() => setCreate(true)}><PenTool size={17}/>เริ่มออกแบบ</Button><span className="hero-caption">Graphic Studio พร้อมให้ทดลองแล้ว</span></div><div className="hero-art" aria-hidden="true"><div className="art-paper"><div className="paper-kicker">MAKE SOMETHING</div><div className="paper-title">wonder<br/><i>ful.</i></div><div className="art-flower">✳</div><div className="paper-bottom">CREATIVE WITHOUT LIMITS <span>PF / 01</span></div></div><span className="art-chip"><span/> YOUR NEXT BIG IDEA</span><div className="art-swatch"><i/><i/><i/><i/></div></div></section>
          <section aria-labelledby="studios-heading"><div className="section-heading"><h2 id="studios-heading">เลือกสตูดิโอของคุณ</h2><span className="muted small">ทุกเครื่องมือ ในพื้นที่เดียว</span></div><div className="studio-grid">{modules.map(m => <button key={m.id} className={`studio-card ${m.className}`} onClick={() => navigate(m.id)}><div className="studio-card-top"><span className="studio-icon"><m.icon size={23}/></span><span className={m.ready ? 'ready-tag' : 'planned-tag'}>{m.ready ? 'ทดลองได้' : 'เร็ว ๆ นี้'}</span></div><h3>{m.label}</h3><p>{m.description}</p><span className="studio-card-footer">{m.thai}<ChevronDown size={15}/></span></button>)}</div></section></>}
          {selectedModule && !selectedModule.ready ? <section className="planned-panel"><selectedModule.icon size={40}/><h2>กำลังเตรียมพื้นที่สำหรับไอเดียใหม่</h2><p>{selectedModule.detail}</p><span className="planned-tag">ตามแผนพัฒนา V5.0 · ระยะ 3</span><Button variant="outline" onClick={() => navigate('graphic')}>ไปที่ Graphic Studio</Button></section> : <section className="projects-section" aria-labelledby="projects-heading"><div className="section-heading"><div className="flex items-center gap-3"><h2 id="projects-heading">{view === 'home' ? 'โครงการล่าสุด' : 'ชิ้นงานของคุณ'}</h2><span className="count-pill">{filtered.length}</span></div><Button variant="ghost" size="sm" disabled={!storageReady || busy} onClick={() => importRef.current?.click()}><Upload size={16}/>นำเข้าไฟล์สำรอง</Button></div>
            <div className="project-toolbar"><div className="search-field"><Search size={18}/><input aria-label="ค้นหาโครงการ" placeholder="ค้นหาโครงการของคุณ…" value={query} onChange={e => setQuery(e.target.value)}/></div><div className="sort-field"><SlidersHorizontal size={16}/><select aria-label="เรียงลำดับโครงการ" value={sort} onChange={e => setSort(e.target.value)}><option value="recent">แก้ไขล่าสุด</option><option value="name">ชื่อโครงการ</option></select><ChevronDown size={15}/></div></div>
            {loading ? <div className="empty-state">กำลังโหลดโครงการ…</div> : filtered.length ? <div className="project-grid">{filtered.map(project => <article className="project-card" key={project.id}><button className="preview-button" onClick={() => setActive(project)} aria-label={`เปิด ${project.name}`}><ProjectPreview project={project}/></button><div className="project-info"><div><button className="project-name" onClick={() => setActive(project)}>{project.name}</button><p>{formatCm(project.width)} × {formatCm(project.height)} ซม. · {date(project.updatedAt)}</p></div><div className="project-menu"><Button aria-label={`เมนู ${project.name}`} variant="ghost" size="icon" onClick={() => setMenu(menu === project.id ? null : project.id)}><MoreHorizontal size={20}/></Button>{menu === project.id && <div className="dropdown"><button onClick={() => {setEdit(project); setMenu(null);}}><Pencil size={15}/>เปลี่ยนชื่อ</button><button disabled={busy} onClick={async () => {setMenu(null); try {const now = new Date().toISOString(); await commit(all => [{...project, id: crypto.randomUUID(), name: `${project.name.slice(0,85)} (สำเนา)`, createdAt: now, updatedAt: now}, ...all]); setNotice('สร้างสำเนาแล้ว');} catch {setError('สร้างสำเนาไม่สำเร็จ');}}}><Copy size={15}/>สร้างสำเนา</button><button onClick={() => {downloadFile(JSON.stringify({format:'printflow-project', version:2, project}, null, 2), `${safeName(project.name)}.printflow.json`); setMenu(null);}}><Download size={15}/>ไฟล์สำรอง</button><button className="danger-text" onClick={() => {setRemove(project); setMenu(null);}}><Trash2 size={15}/>ลบโครงการ</button></div>}</div></div><div className="project-bottom"><span><PenTool size={12}/> Graphic Studio</span><span>{project.status === 'draft' ? 'แบบร่าง' : project.status === 'completed' ? 'เสร็จแล้ว' : 'กำลังออกแบบ'}</span></div></article>)}</div> : <div className="empty-state"><div className="empty-icon"><FolderOpen size={28}/></div><h3>{query ? 'ไม่พบโครงการที่ค้นหา' : 'ชิ้นงานแรก เริ่มจากไอเดียของคุณ'}</h3><p>{query ? 'ลองค้นหาด้วยชื่ออื่น หรือล้างคำค้นหา' : 'สร้างโครงการใหม่ แล้วเริ่มวางข้อความ รูปทรง และสีได้เลย'}</p><Button variant="outline" disabled={!storageReady || busy} onClick={() => query ? setQuery('') : setCreate(true)}>{query ? 'ล้างคำค้นหา' : 'สร้างโครงการแรก'}{!query && <Plus size={16}/>}</Button></div>}
          </section>}
        </>}
        <footer className="main-footer"><span>สร้างสรรค์ได้ทุกวัน ด้วย PrintFlow</span><span>Local preview · ยังไม่เชื่อม Cloud</span></footer>
      </main>
    </div>
    <input hidden type="file" ref={importRef} accept=".json" onChange={e => {void importProject(e.target.files?.[0]); e.target.value = '';}}/>
    {notice && <div className="toast" role="status"><Check size={18}/>{notice}</div>}
    {(create || edit) && <ProjectForm project={edit} busy={busy} close={() => {setCreate(false); setEdit(null);}} submit={async input => {if (edit) {await commit(all => all.map(p => p.id === edit.id ? {...p, name: input.name, updatedAt: new Date().toISOString()} : p)); setNotice('เปลี่ยนชื่อแล้ว');} else {const p = newProject(input); await commit(all => [p,...all]); setActive(p);} setCreate(false); setEdit(null);}}/>}
    {remove && <Modal title="ลบโครงการนี้?" close={() => setRemove(null)}><p>“{remove.name}” จะถูกลบออกจากเบราว์เซอร์นี้ ส่งออกไฟล์สำรองก่อนหากต้องการเก็บงานไว้</p><div className="modal-actions"><Button variant="outline" onClick={() => setRemove(null)}>ยกเลิก</Button><Button variant="destructive" disabled={busy} onClick={async () => {try {await commit(all => all.filter(p => p.id !== remove.id)); setRemove(null); setNotice('ลบโครงการแล้ว');} catch {setError('ลบไม่สำเร็จ');}}}>ลบโครงการ</Button></div></Modal>}
  </div>;
}

function ProjectForm({project, busy, close, submit}: {project: LocalProject | null; busy: boolean; close: () => void; submit: (input: {name: string; module: StudioModule; width: number; height: number}) => Promise<void>}) {
  const [name, setName] = useState(project?.name || ''), [width, setWidth] = useState(project?.width || 10), [height, setHeight] = useState(project?.height || 10), [error, setError] = useState('');
  async function onSubmit(e: FormEvent) {e.preventDefault(); setError(''); const result = projectInputSchema.safeParse({name, module: 'graphic', width, height}); if (!result.success) {setError(`ระบุชื่อ และขนาดระหว่าง ${MIN_DIMENSION_CM}–${MAX_DIMENSION_CM} ซม.`); return;} try {await submit(result.data);} catch {setError('บันทึกไม่สำเร็จ กรุณาตรวจพื้นที่จัดเก็บของเบราว์เซอร์');}}
  return <Modal title={project ? 'เปลี่ยนชื่อโครงการ' : 'สร้างโครงการใหม่'} close={close}><form onSubmit={onSubmit}><label>ชื่อโครงการ<input autoFocus placeholder="เช่น โปสเตอร์โปรโมชั่นหน้าร้าน" maxLength={100} required value={name} onChange={e => setName(e.target.value)}/></label>{!project && <><label>สตูดิโอ<div className="chosen-studio"><PenTool size={19}/>Graphic Studio<span>พร้อมทดลอง</span></div></label><label>ขนาดเริ่มต้น<select aria-label="ขนาดเริ่มต้น" defaultValue="square" onChange={e => {const sizes: Record<string, [number, number]> = {square:[10,10], card:[9,5.4], a4:[21,29.7], a3:[29.7,42]}; const size = sizes[e.target.value]; if (size) {setWidth(size[0]); setHeight(size[1]);}}}><option value="square">จัตุรัส · 10 × 10 ซม.</option><option value="card">นามบัตร · 9 × 5.4 ซม.</option><option value="a4">A4 · 21 × 29.7 ซม.</option><option value="a3">A3 · 29.7 × 42 ซม.</option><option value="custom">กำหนดเอง</option></select></label><div className="dimension-fields"><label>ความกว้าง (ซม.)<input type="number" min={MIN_DIMENSION_CM} max={MAX_DIMENSION_CM} step="0.1" required value={width || ''} onChange={e => setWidth(Number(e.target.value))}/></label><span>×</span><label>ความสูง (ซม.)<input type="number" min={MIN_DIMENSION_CM} max={MAX_DIMENSION_CM} step="0.1" required value={height || ''} onChange={e => setHeight(Number(e.target.value))}/></label></div><p className="small muted">ขนาดเป็นเซนติเมตร (1–100 ซม. ต่อด้าน) บันทึกบนเครื่อง ใช้สี RGB สำหรับงานต้นแบบ</p></>}{error && <p role="alert" className="error-text">{error}</p>}<div className="modal-actions"><Button type="button" variant="outline" onClick={close}>ยกเลิก</Button><Button disabled={busy} type="submit">{busy ? 'กำลังบันทึก…' : project ? 'บันทึกชื่อ' : 'สร้างและเริ่มออกแบบ'}</Button></div></form></Modal>;
}

function SettingsPanel() {
  // สถานะ AI จริงจาก Worker (/capabilities) — ไม่มีข้อมูลลับ มีแค่ boolean และชื่อ env ที่ขาด
  type Caps = {ai: boolean; budget: {configured: boolean; dailyBudgetUsd: number | null}; providers: Record<string, {configured: boolean; contractVerified: boolean; capability: string}>};
  const [caps, setCaps] = useState<Caps | null>(null), [capsNote, setCapsNote] = useState('กำลังอ่านสถานะจาก Worker…');
  useEffect(() => {
    const base = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '');
    fetch(`${base}/capabilities`).then(response => response.ok ? response.json() as Promise<Caps> : Promise.reject(new Error(String(response.status))))
      .then(setCaps).catch(() => setCapsNote('อ่านสถานะ API ไม่ได้ ตรวจว่า Worker ทำงานอยู่'));
  }, []);

  const [email, setEmail] = useState(''), [password, setPassword] = useState(''), [userEmail, setUserEmail] = useState<string | null>(null), [message, setMessage] = useState(''), [busy, setBusy] = useState(false);
  useEffect(() => {if (!supabase) return; void supabase.auth.getSession().then(({data}) => setUserEmail(data.session?.user.email || null)); const {data} = supabase.auth.onAuthStateChange((_event, session) => setUserEmail(session?.user.email || null)); return () => data.subscription.unsubscribe();}, []);
  async function login(e: FormEvent) {e.preventDefault(); if (!supabase) return; setBusy(true); try {const {error} = await supabase.auth.signInWithPassword({email: resolveLoginEmail(email),password}); setMessage(error ? 'เข้าสู่ระบบไม่สำเร็จ ตรวจชื่อผู้ใช้/อีเมลและรหัสผ่าน' : 'เข้าสู่ระบบแล้ว โครงการในหน้านี้ยังเก็บเฉพาะบนเครื่อง'); setPassword('');} catch {setMessage('เชื่อมต่อไม่สำเร็จ กรุณาลองอีกครั้ง');} finally {setBusy(false);}}
  return <><div className="page-heading"><div><p className="eyebrow">WORKSPACE SETTINGS</p><h1>การเชื่อมต่อระบบ</h1><p>สถานะการเตรียมระบบตามแผน PrintFlow V5.0</p></div></div><div className="settings-grid"><section className="settings-card"><HardDrive size={26}/><h2>พื้นที่ทำงานบนเครื่อง</h2><span className="ready-tag">ใช้งานได้</span><p>โครงการและชิ้นงานเก็บไว้ในเบราว์เซอร์นี้ การล้างข้อมูลเว็บไซต์จะลบงานด้วย ควรส่งออกไฟล์สำรองเป็นระยะ</p><p>รองรับสร้างโครงการ ข้อความ รูปทรง สี ย้อนกลับ และส่งออก SVG / PNG</p></section><section className="settings-card"><Cloud size={26}/><h2>บัญชีและพื้นที่ Cloud</h2><span className="planned-tag">{supabase ? 'ตั้งค่า Auth แล้ว · ยังไม่ทดสอบ Cloud' : 'ยังไม่ได้ตั้งค่า'}</span><p>โครงการบนเครื่องยังไม่ซิงก์กับ Cloud การเข้าสู่ระบบด้านล่างเป็นส่วนเตรียม Auth เท่านั้น</p>{!supabase ? <p className="small muted">ผู้ดูแลตั้งค่าการเชื่อมต่อ Supabase ตาม README ของโปรเจกต์เพื่อเริ่มทดสอบบัญชีได้</p> : userEmail ? <><p>{userEmail}</p><Button variant="outline" onClick={async () => {const {error} = await supabase!.auth.signOut(); if (error) setMessage('ออกจากระบบไม่สำเร็จ กรุณาลองอีกครั้ง');}}><LogOut size={16}/>ออกจากระบบ</Button></> : <form onSubmit={login}><label>อีเมล<input type="email" required autoComplete="username" value={email} onChange={e => setEmail(e.target.value)}/></label><label>รหัสผ่าน<input type="password" required autoComplete="current-password" value={password} onChange={e => setPassword(e.target.value)}/></label><Button disabled={busy}>{busy ? 'กำลังเข้าสู่ระบบ…' : 'เข้าสู่ระบบ'}</Button></form>}{message && <p role="status">{message}</p>}</section><section className="settings-card"><Sparkles size={26}/><h2>AI & Vector Tracing</h2><span className={caps?.ai ? 'ready-tag' : 'planned-tag'}>{caps ? (caps.ai ? 'เปิดใช้งานแล้ว' : 'ปิดอยู่') : 'กำลังตรวจสอบ'}</span>{caps ? <><p className="small">TokenMe (ข้อความ): {caps.providers.tokenme?.configured ? 'มี credential' : 'ยังไม่มี key'} · VectorArt (ภาพ): {caps.providers.vectorart?.configured ? 'มี credential' : 'ยังไม่มี key'}</p><p className="small muted">เพดานรายวัน: {caps.budget.configured ? `${caps.budget.dailyBudgetUsd} USD` : 'ยังไม่กำหนด'} — ระบบจะปฏิเสธคำขอโดยไม่เรียกผู้ให้บริการจนกว่าจะครบเงื่อนไข</p></> : <p className="small muted">{capsNote}</p>}</section></div></>;
}
