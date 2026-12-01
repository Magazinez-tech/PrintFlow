import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import './styles.css';

class ErrorBoundary extends React.Component<React.PropsWithChildren, {failed: boolean}> {
  state = {failed: false};
  static getDerivedStateFromError() { return {failed: true}; }
  render() { return this.state.failed ? <main className="fatal"><h1>เปิดพื้นที่ทำงานไม่สำเร็จ</h1><p>ลองโหลดหน้าใหม่ ข้อมูลโครงการที่บันทึกแล้วยังอยู่ในเบราว์เซอร์นี้</p><button onClick={() => location.reload()}>โหลดใหม่</button></main> : this.props.children; }
}
createRoot(document.getElementById('root')!).render(<React.StrictMode><ErrorBoundary><App/></ErrorBoundary></React.StrictMode>);
