import { useEffect, useRef, type ReactNode } from 'react';
import { X } from 'lucide-react';
import { Button } from './ui/button';

export function Modal({title, children, close}: {title: string; children: ReactNode; close: () => void}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { const node = ref.current!; node.showModal(); return () => node.close(); }, []);
  return <dialog ref={ref} onCancel={e => {e.preventDefault(); close();}} aria-labelledby="modal-title" className="modal">
    <header><h2 id="modal-title">{title}</h2><Button variant="ghost" size="icon" aria-label="ปิดหน้าต่าง" onClick={close}><X size={20}/></Button></header>{children}
  </dialog>;
}
