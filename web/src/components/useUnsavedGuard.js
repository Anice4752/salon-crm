import { useNavigate } from 'react-router';
import { useLeaveGuard, useLinkGuard } from '../lib/hooks.js';
import { useDialog } from './ui.jsx';

/** ฟอร์มที่อยู่บนหน้า (ไม่ใช่ในกล่อง): ถามก่อนออกไม่ว่าจะกดเมนู ลิงก์ ปุ่ม Back หรือ Refresh */
export function useUnsavedGuard(dirty, message) {
  const { confirm } = useDialog();
  const nav = useNavigate();
  const ask = () => confirm({ title: 'ออกโดยไม่บันทึก?', message, okText: 'ออกและทิ้งข้อมูล', cancelText: 'กลับไปบันทึก', danger: true });
  useLeaveGuard(dirty, async () => { if (await ask()) nav('/tables'); }, dirty);
  useLinkGuard(dirty, async (go) => { if (await ask()) go(); });
}
