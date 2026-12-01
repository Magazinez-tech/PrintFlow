import { useEffect, useRef, useState } from 'react';
import { Canvas, Rect, Circle, IText, type FabricObject } from 'fabric';
import { ArrowLeft, Type, Square, Circle as CircleIcon, Trash2, Undo2, Redo2, Download, Save, MousePointer2 } from 'lucide-react';
import { cmToPx, documentSchema, formatCm, type DesignDocument, type DesignElement, type LocalProject } from '@printflow/shared';
import { Button } from './ui/button';
import { downloadFile, safeName } from '../lib/projects';

type DesignObject = FabricObject & {data?: {id: string; kind: DesignElement['kind']}};
function readCanvas(canvas: Canvas): DesignDocument {
  return documentSchema.parse({version: 1, background: canvas.backgroundColor, elements: canvas.getObjects().map((object: DesignObject) => ({
    id: object.data!.id, kind: object.data!.kind, x: object.left, y: object.top,
    width: object.width, height: object.height, scaleX: object.scaleX, scaleY: object.scaleY,
    angle: object.angle, fill: object.fill,
    ...(object instanceof IText ? {text: object.text, fontSize: object.fontSize} : {}),
  }))});
}
function renderDocument(canvas: Canvas, doc: DesignDocument) {
  canvas.discardActiveObject(); canvas.clear(); canvas.backgroundColor = doc.background;
  for (const el of doc.elements) {
    const props = {left: el.x, top: el.y, width: el.width, height: el.height, scaleX: el.scaleX, scaleY: el.scaleY, angle: el.angle, fill: el.fill, borderColor: '#7c5ce7', cornerColor: '#7c5ce7', cornerStyle: 'circle' as const, transparentCorners: false};
    const object: DesignObject = el.kind === 'text' ? new IText(el.text || '', {...props, fontSize: el.fontSize || 48, fontFamily: 'Arial', lockScalingFlip: true}) : el.kind === 'circle' ? new Circle({...props, radius: el.width / 2, lockScalingFlip: true}) : new Rect({...props, lockScalingFlip: true});
    object.data = {id: el.id, kind: el.kind}; canvas.add(object);
  }
  canvas.requestRenderAll();
}

export default function Editor({project, onSave, onClose}: {project: LocalProject; onSave: (p: LocalProject) => Promise<void>; onClose: () => void}) {
  // ขนาดโปรเจกต์เป็น cm ส่วนผืนผ้าใบ Fabric ใช้ px ที่ 96 DPI (1 ซม. = 37.795 px)
  const widthPx = cmToPx(project.width), heightPx = cmToPx(project.height);
  const canvasElement = useRef<HTMLCanvasElement>(null), host = useRef<HTMLDivElement>(null), canvasRef = useRef<Canvas | null>(null);
  const history = useRef<DesignDocument[]>([project.document]), cursor = useRef(0), restoring = useRef(false);
  const [selected, setSelected] = useState(false), [fill, setFill] = useState('#7756dc'), [background, setBackground] = useState(project.document.background);
  const [dirty, setDirty] = useState(false), [saving, setSaving] = useState(false), [error, setError] = useState(''), [revision, setRevision] = useState(0), [count, setCount] = useState(project.document.elements.length);
  const [text, setText] = useState(''), [isText, setIsText] = useState(false), [fontSize, setFontSize] = useState(48);

  const record = () => {
    const canvas = canvasRef.current; if (!canvas || restoring.current) return;
    setDirty(true);
    try {
      const doc = readCanvas(canvas);
      if (JSON.stringify(doc) === JSON.stringify(history.current[cursor.current])) return;
      history.current = [...history.current.slice(0, cursor.current + 1), doc].slice(-50);
      cursor.current = history.current.length - 1; setDirty(true); setRevision(v => v+1); setCount(doc.elements.length); setError('');
    } catch { setError('องค์ประกอบเกินขอบเขตที่รองรับ กรุณาลดขนาดหรือจำนวนก่อนบันทึก'); }
  };

  useEffect(() => {
    const canvas = new Canvas(canvasElement.current!, {width: widthPx, height: heightPx, backgroundColor: project.document.background, preserveObjectStacking: true, selection: false});
    canvasRef.current = canvas;
    renderDocument(canvas, project.document);
    const updateSelection = () => {
      const object = canvas.getActiveObject(); setSelected(!!object); setIsText(object instanceof IText);
      if (object) setFill(String(object.fill));
      if (object instanceof IText) {setText(object.text); setFontSize(object.fontSize);}
    };
    const fit = () => {
      const width = host.current?.clientWidth || 600;
      const ratio = Math.min((width - 64) / widthPx, 580 / heightPx, 1);
      canvas.setDimensions({width: widthPx * Math.max(.05, ratio), height: heightPx * Math.max(.05, ratio)}, {cssOnly: true});
    };
    const observer = new ResizeObserver(fit); observer.observe(host.current!); fit();
    canvas.on('selection:created', updateSelection); canvas.on('selection:updated', updateSelection); canvas.on('selection:cleared', updateSelection);
    canvas.on('object:modified', record); canvas.on('text:changed', () => {record(); updateSelection();});
    return () => {observer.disconnect(); canvasRef.current = null; void canvas.dispose();};
  }, []);
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => {e.preventDefault(); e.returnValue = '';};
    window.addEventListener('beforeunload', warn); return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  function add(kind: DesignElement['kind']) {
    const canvas = canvasRef.current!; if (canvas.getObjects().length >= 200) {setError('รองรับสูงสุด 200 องค์ประกอบต่อชิ้นงาน'); return;}
    const size = Math.min(widthPx, heightPx) * .25;
    const props = {left: widthPx * .2, top: heightPx * .2, fill, lockScalingFlip: true, cornerColor: '#7756dc', borderColor: '#7756dc', transparentCorners: false};
    const object: DesignObject = kind === 'text' ? new IText('ข้อความของคุณ', {...props, fontFamily: 'Arial', fontSize: Math.min(64, Math.max(8, size/3))}) : kind === 'circle' ? new Circle({...props, radius: size / 2}) : new Rect({...props, width: size, height: size});
    object.data = {id: crypto.randomUUID(), kind}; canvas.add(object); canvas.setActiveObject(object); canvas.requestRenderAll(); record();
  }
  function undo(delta: number) {
    const next = cursor.current + delta; if (next < 0 || next >= history.current.length) return;
    restoring.current = true; cursor.current = next; renderDocument(canvasRef.current!, history.current[next]); restoring.current = false;
    setBackground(history.current[next].background); setCount(history.current[next].elements.length); setDirty(true); setRevision(v => v+1); setError('');
  }
  async function save() {
    if (saving) return;
    setSaving(true); setError('');
    try {
      const snapshot = readCanvas(canvasRef.current!);
      await onSave({...project, document: snapshot, status: 'in_progress', updatedAt: new Date().toISOString()});
      setDirty(JSON.stringify(snapshot) !== JSON.stringify(readCanvas(canvasRef.current!)));
    }
    catch {setError('บันทึกไม่สำเร็จ พื้นที่จัดเก็บอาจไม่พร้อมหรืองานเปลี่ยนจากแท็บอื่น กรุณาส่งออกไฟล์สำรองก่อนโหลดใหม่');} finally {setSaving(false);}
  }
  function exportFile(format: 'svg' | 'png' | 'json') {
    try {
      const canvas = canvasRef.current!;
      const doc = readCanvas(canvas); canvas.discardActiveObject(); canvas.requestRenderAll();
      if (format === 'svg') downloadFile(canvas.toSVG(), `${safeName(project.name)}.svg`, 'image/svg+xml');
      else if (format === 'json') downloadFile(JSON.stringify({format: 'printflow-project', version: 2, project: {...project, document: doc, updatedAt: new Date().toISOString()}}, null, 2), `${safeName(project.name)}.printflow.json`);
      else {const url = canvas.toDataURL({format: 'png', multiplier: 1}); const a = document.createElement('a'); a.href = url; a.download = `${safeName(project.name)}.png`; a.click();}
      setError('');
    } catch {setError('ส่งออกไม่สำเร็จ กรุณาตรวจขนาดและจำนวนองค์ประกอบ');}
  }
  return <div className="editor">
    <header className="editor-top"><div className="flex items-center gap-3"><Button variant="ghost" size="icon" aria-label="กลับไปโครงการ" onClick={() => {if (!dirty || window.confirm('มีการแก้ไขที่ยังไม่บันทึก ต้องการออกจากชิ้นงานหรือไม่?')) onClose();}}><ArrowLeft size={20}/></Button><div><h1>{project.name}</h1><span className="muted">{formatCm(project.width)} × {formatCm(project.height)} ซม. · RGB</span></div></div><div className="flex items-center gap-3"><span className="save-label">{dirty ? 'ยังไม่บันทึก' : 'บันทึกบนเครื่องแล้ว'}</span><Button onClick={save} disabled={saving}><Save size={17}/>{saving ? 'กำลังบันทึก…' : 'บันทึกงาน'}</Button></div></header>
    {error && <p role="alert" className="error-banner">{error}</p>}
    <div className="editor-body"><aside className="editor-tools"><p className="eyebrow">องค์ประกอบ</p><Button variant="ghost" onClick={() => add('text')}><Type size={20}/>ข้อความ</Button><Button variant="ghost" onClick={() => add('rect')}><Square size={20}/>สี่เหลี่ยม</Button><Button variant="ghost" onClick={() => add('circle')}><CircleIcon size={20}/>วงกลม</Button><div className="tools-note"><MousePointer2 size={18}/><p>คลิกเพื่อเลือก ลากเพื่อย้าย<br/>ปรับขนาดจากมุมของวัตถุ</p></div><div className="history-controls"><Button variant="outline" size="icon" aria-label="ย้อนกลับ" disabled={cursor.current === 0} onClick={() => undo(-1)}><Undo2 size={18}/></Button><Button variant="outline" size="icon" aria-label="ทำซ้ำ" disabled={cursor.current === history.current.length - 1} onClick={() => undo(1)}><Redo2 size={18}/></Button></div></aside>
    <div className="canvas-workspace" ref={host}><div className="canvas-label">ARTBOARD {formatCm(project.width)} × {formatCm(project.height)} ซม. <span>{count} องค์ประกอบ</span></div><div className="canvas-paper"><canvas ref={canvasElement} aria-label="พื้นที่ออกแบบกราฟิก"/></div><p className="canvas-footnote">Graphic Studio · งานต้นแบบสำหรับแก้ไขต่อ</p></div>
    <aside className="editor-properties"><p className="eyebrow">คุณสมบัติ</p><label className="color-row">สีพื้นหลัง<input aria-label="สีพื้นหลัง" type="color" value={background} onChange={e => {setBackground(e.target.value); canvasRef.current!.backgroundColor = e.target.value; canvasRef.current!.requestRenderAll(); record();}}/></label><hr/><label className="color-row">{selected ? 'สีองค์ประกอบ' : 'สีวัตถุใหม่'}<input type="color" aria-label="สีองค์ประกอบ" value={fill} onChange={e => {setFill(e.target.value); canvasRef.current!.getActiveObject()?.set('fill', e.target.value); canvasRef.current!.requestRenderAll(); record();}}/></label>
    {isText && <><label>ข้อความ<textarea aria-label="แก้ไขข้อความ" maxLength={2000} value={text} onChange={e => {setText(e.target.value); (canvasRef.current!.getActiveObject() as IText).set('text', e.target.value); canvasRef.current!.requestRenderAll(); record();}}/></label><label>ขนาดตัวอักษร<input type="number" min="8" max="1000" value={fontSize} onChange={e => {const n = Number(e.target.value); if (n >= 8 && n <= 1000) {setFontSize(n); canvasRef.current!.getActiveObject()!.set('fontSize', n); canvasRef.current!.requestRenderAll(); record();}}}/></label></>}
    <Button variant="outline" disabled={!selected} onClick={() => {const canvas = canvasRef.current!; const object = canvas.getActiveObject(); if (object) {canvas.remove(object); canvas.discardActiveObject(); canvas.requestRenderAll(); record();}}}><Trash2 size={16}/>ลบองค์ประกอบ</Button><hr/><p className="eyebrow">ส่งออกชิ้นงาน</p><Button variant="outline" onClick={() => exportFile('svg')}><Download size={16}/>Vector SVG</Button><Button variant="outline" onClick={() => exportFile('png')}><Download size={16}/>รูปภาพ PNG</Button><Button variant="ghost" onClick={() => exportFile('json')}>ไฟล์สำรองโครงการ</Button><p className="small muted">SVG คงข้อความไว้เพื่อแก้ไขต่อ ต้องมีฟอนต์ตรงกัน และตรวจงานใน Illustrator ก่อนผลิต</p></aside></div>
    <span className="sr-only" aria-live="polite">การแก้ไขครั้งที่ {revision}</span>
  </div>;
}
