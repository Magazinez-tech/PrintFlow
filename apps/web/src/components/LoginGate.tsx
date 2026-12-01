import { useEffect, useState, type FormEvent } from 'react';
import { supabase, resolveLoginEmail, AUTH_EMAIL_DOMAIN } from '../lib/supabase';
import { Button } from './ui/button';

/**
 * หน้าล็อกอินสำหรับ deployment ที่ตั้ง Supabase แล้ว
 * ระบบภายในใช้บัญชีที่ผู้ดูแลสร้างเท่านั้น (ปิด public signup) จึงไม่มีลิงก์สมัครสมาชิก
 */
export function LoginGate() {
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => {document.title = 'PrintFlow — เข้าสู่ระบบ';}, []);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!supabase) return;
    setBusy(true); setMessage('');
    try {
      const {error} = await supabase.auth.signInWithPassword({email: resolveLoginEmail(identifier), password});
      if (error) setMessage(error.message.toLowerCase().includes('invalid') ? 'ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง' : 'เข้าสู่ระบบไม่สำเร็จ กรุณาลองอีกครั้ง');
      setPassword('');
    } catch {
      setMessage('เชื่อมต่อระบบยืนยันตัวตนไม่สำเร็จ กรุณาลองอีกครั้ง');
    } finally {
      setBusy(false);
    }
  }

  return <main className="login-screen">
    <section className="login-card">
      <p className="eyebrow">PRINTFLOW INTERNAL</p>
      <h1>เข้าสู่ระบบ</h1>
      <p className="muted small">พื้นที่ทำงานนี้เปิดให้ผู้ดูแลระบบที่สร้างบัญชีไว้แล้วเท่านั้น</p>
      <form onSubmit={submit}>
        <label>ชื่อผู้ใช้หรืออีเมล
          <input required autoComplete="username" autoFocus value={identifier} onChange={e => setIdentifier(e.target.value)} placeholder="admin"/>
        </label>
        <label>รหัสผ่าน
          <input type="password" required autoComplete="current-password" value={password} onChange={e => setPassword(e.target.value)}/>
        </label>
        <Button type="submit" disabled={busy || !identifier || !password}>{busy ? 'กำลังเข้าสู่ระบบ…' : 'เข้าสู่ระบบ'}</Button>
      </form>
      {message && <p role="alert" className="login-error">{message}</p>}
      <p className="muted small login-hint">บัญชีถูกสร้างโดยผู้ดูแล — พิมพ์ชื่อผู้ใช้จะถือเป็นอีเมลบนโดเมน {AUTH_EMAIL_DOMAIN}</p>
    </section>
  </main>;
}
