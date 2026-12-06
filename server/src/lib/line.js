import { config } from '../config.js';

/** ส่งข้อความ LINE Messaging API (push) — ถ้าไม่ได้ตั้ง token จะข้ามเงียบๆ */
export async function linePush(userIds, text) {
  if (!config.line.token || userIds.length === 0) return { sent: false, reason: 'not-configured' };
  const results = await Promise.allSettled(userIds.map((to) =>
    fetch('https://api.line.me/v2/bot/message/push', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${config.line.token}` },
      body: JSON.stringify({ to, messages: [{ type: 'text', text }] }),
    }).then((r) => { if (!r.ok) throw new Error(`LINE ${r.status}`); })));
  const ok = results.some((r) => r.status === 'fulfilled');
  results.filter((r) => r.status === 'rejected').forEach((r) => console.warn('[line] push failed:', r.reason?.message));
  return { sent: ok };
}
