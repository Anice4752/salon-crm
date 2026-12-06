import generatePayload from 'promptpay-qr';
import QRCode from 'qrcode';
import { config } from '../config.js';

/** สร้าง QR PromptPay ตามยอดบิล คืนค่าเป็น data URL (PNG) */
export async function promptpayQr(amount) {
  const payload = generatePayload(config.promptpayId, { amount: Number(amount) });
  const dataUrl = await QRCode.toDataURL(payload, { margin: 1, width: 320 });
  return { payload, dataUrl, promptpayId: config.promptpayId };
}
