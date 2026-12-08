import { useEffect } from 'react';
import AuthShell from '../../components/AuthShell.jsx';
import { customerRegisterUrl } from '../../lib/customerWeb.js';

/** สมัครสมาชิกมีทางเดียวคือเว็บลูกค้า (spec redesign ส่วนที่ 5): หน้านี้ส่งต่อไปที่นั่น — QR เก่าที่พิมพ์ไว้ยังใช้ได้ */
export default function Register() {
  const url = customerRegisterUrl();
  useEffect(() => { window.location.replace(url); }, [url]);
  return (
    <AuthShell badge="สำหรับลูกค้าใหม่" title="ลงทะเบียนสมาชิก" subtitle="กำลังพาไปหน้าสมัครสมาชิกบนเว็บไซต์ร้าน">
      <a className="btn-primary block text-center" href={url}>ไปหน้าสมัครสมาชิก</a>
    </AuthShell>
  );
}
