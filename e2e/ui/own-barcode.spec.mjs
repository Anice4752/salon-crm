// Making a bar code number for goods that come without one (admin): advice while typing, a number made by the system,
// and the printed bars are read back by the same reader the receive page uses.
import { test, expect, dialogSettled } from '../fixtures.mjs';
import { checkDigit } from '../../web/src/lib/barcode.js';

const run = Date.now().toString(36);
const barcodeOf = async (db, name) => (await db.query('SELECT barcode FROM products WHERE product_name=$1', [name])).rows[0]?.barcode;
async function openForm(page, name) {
  await page.goto('/admin/products');
  await page.getByRole('button', { name: '+ เพิ่มสินค้า' }).click();
  const d = page.getByRole('dialog', { name: 'เพิ่มสินค้า' });
  await d.getByLabel('ชื่อสินค้า').fill(name);
  return { d, code: d.getByLabel('บาร์โค้ด'), advice: d.locator('#barcode-advice'), save: d.getByRole('button', { name: 'บันทึก', exact: true }) };
}

test.describe('own bar code numbers @staff', () => {
  test.use({ role: 'admin' });

  test('the form warns about missing digits and a wrong last digit, offers the right one, and asks before saving a doubtful number', async ({ page, db }) => {
    const name = `ตั้งเลขเอง เตือน ${run}`;
    const body = `40${String(Date.now()).slice(-10)}`; const right = body + checkDigit(body); const wrong = body + (Number(checkDigit(body)) + 4) % 10; // new number each run
    const { d, code, advice, save } = await openForm(page, name);
    await expect(advice).toContainText('สร้างเลขให้');
    await code.fill('400638'); await expect(advice).toContainText('ขาดอีก 7 หลัก');
    await code.fill(wrong); await expect(advice).toContainText('หลักสุดท้ายไม่ตรง');
    await save.click();
    const ask = page.getByRole('dialog', { name: 'เลขบาร์โค้ดอาจไม่ถูก' });
    await ask.getByRole('button', { name: 'กลับไปแก้' }).click();
    expect(await barcodeOf(db, name)).toBeUndefined();
    await d.getByRole('button', { name: `ใช้ ${right}` }).click();
    await expect(code).toHaveValue(right); await expect(advice).toContainText('ครบ 13 หลัก');
    await save.click(); await expect(d).toBeHidden();
    expect(await barcodeOf(db, name)).toBe(right);
  });

  test('a number made by the system is saved, printed as bars, and the scanner reads the print', async ({ page, db }) => {
    const name = `ตั้งเลขเอง สร้าง ${run}`;
    const { d, code, advice, save } = await openForm(page, name);
    await d.getByRole('button', { name: 'สร้างเลขให้' }).click();
    await expect(code).toHaveValue(/^20\d{11}$/); await expect(advice).toContainText('ครบ 13 หลัก');
    const made = await code.inputValue();
    await save.click(); await expect(d).toBeHidden();
    expect(await barcodeOf(db, name)).toBe(made);
    await dialogSettled(page);

    await page.goto('/stock-qr');
    await page.getByRole('radio', { name: 'บาร์โค้ดแท่ง' }).check();
    await expect(page.getByRole('checkbox', { name })).toBeChecked(); // เลขที่ร้านสร้างเองถูกเลือกให้
    const label = page.getByRole('img', { name: `บาร์โค้ด ${name}` });
    await expect(label).toBeVisible();
    const png = (await label.screenshot()).toString('base64');

    await page.addInitScript((src) => {
      const c = document.createElement('canvas'); c.width = 1280; c.height = 720; const g = c.getContext('2d'); const i = new Image(); i.src = `data:image/png;base64,${src}`;
      setInterval(() => { g.fillStyle = '#fff'; g.fillRect(0, 0, 1280, 720); if (i.width) g.drawImage(i, 640 - i.width, 360 - i.height, i.width * 2, i.height * 2); }, 60);
      navigator.mediaDevices.getUserMedia = async () => c.captureStream(15);
    }, png);
    await page.goto('/receive'); await page.getByRole('button', { name: 'รับของไม่มีใบสั่ง' }).click();
    await page.getByRole('button', { name: 'เปิดกล้องสแกน' }).click();
    await expect(page.getByLabel(`จำนวน ${name}`)).toHaveValue('1');
  });

  test('editing something else on a product with an old doubtful number does not nag; goods without a number for bars are pointed out', async ({ page, db }) => {
    const name = `ตั้งเลขเอง เดิม ${run}`; const bad = String(Date.now()).padEnd(15, '1');
    await db.query(`INSERT INTO products (product_name, barcode, unit, pack_size, price, current_stock, min_stock_level) VALUES ($1,$2,'ชิ้น',1,10,50,1)`, [name, bad]);
    await page.goto('/admin/products');
    await page.locator('tr', { hasText: name }).getByRole('button', { name: 'แก้ไข' }).click();
    const d = page.getByRole('dialog', { name: 'แก้ไขสินค้า' });
    await d.getByLabel(/^ราคาขาย/).fill('12');
    await d.getByRole('button', { name: 'บันทึก', exact: true }).click();
    await expect(d).toBeHidden(); await dialogSettled(page);
    await page.goto('/stock-qr');
    await page.getByRole('radio', { name: 'บาร์โค้ดแท่ง' }).check();
    await page.getByRole('checkbox', { name }).check();
    await expect(page.getByRole('status').filter({ hasText: 'พิมพ์เป็นแท่งไม่ได้' })).toContainText(name);
  });

  test('typing a number by hand on the receive page: an unknown number with missing digits is questioned before it is tied to goods', async ({ page }) => {
    await page.goto('/receive'); await page.getByRole('button', { name: 'รับของไม่มีใบสั่ง' }).click();
    await page.getByLabel(/พิมพ์ชื่อ หรือเลข/).fill('88512345'); await page.keyboard.press('Enter');
    await expect(page.getByRole('dialog', { name: 'ยังไม่รู้จักเลขนี้' })).toContainText('หลักสุดท้ายไม่ตรง');
  });
});
