/* คำถามข้อมูลสุขภาพ — ใช้ร่วมกันระหว่างฟอร์มสมัคร (register.html) และแก้ไขในหน้าบัญชี (account.html)
 * รูปแบบคำตอบตรงกับ server (lib/health-answers.js healthSchema):
 *   { chemical_allergy: 'yes'|'no', chemical_details, product_allergy, product_details, service_allergies: [], conditions }
 * ฟอร์มใช้ markup ของดีไซน์: radio chemicalAllergy / productAllergy, #chemical-details, #product-name|brand|model|reaction,
 *   checkbox serviceAllergy (data-exclusive = "ไม่เคยแพ้" ฯลฯ), #health (โรคประจำตัว)
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.MY88HealthForm = api;
})(typeof window !== 'undefined' ? window : globalThis, () => {
  const PRODUCT_PARTS = [['name', 'ผลิตภัณฑ์'], ['brand', 'ยี่ห้อ'], ['model', 'รุ่น'], ['reaction', 'อาการ']];
  const SEP = ' · ';

  const yesNo = (v, detail) => (v === 'yes' ? (detail && detail.trim() ? 'เคย: ' + detail.trim() : 'เคย') : 'ไม่เคย');
  /** [[หัวข้อ, คำตอบ]] เฉพาะข้อที่ตอบ */
  function answerRows(h) {
    if (!h) return [];
    const rows = [];
    if (h.chemical_allergy) rows.push(['แพ้สารเคมี (ยืด/ดัด/ฟอก/ทำสี)', yesNo(h.chemical_allergy, h.chemical_details)]);
    if (h.product_allergy) rows.push(['แพ้ผลิตภัณฑ์', yesNo(h.product_allergy, h.product_details)]);
    if (h.service_allergies && h.service_allergies.length) rows.push(['แพ้จากบริการ', h.service_allergies.join(', ')]);
    if (h.conditions && h.conditions.trim()) rows.push(['โรคประจำตัว/ข้อควรระวัง', h.conditions.trim()]);
    return rows;
  }

  /** รวมช่องผลิตภัณฑ์ 4 ช่องเป็นข้อความเดียว (ไม่มีอะไร = null) */
  function productDetails(parts) {
    const out = PRODUCT_PARTS.map(([k, label]) => [label, String((parts && parts[k]) || '').trim()]).filter(([, v]) => v);
    return out.length ? out.map(([label, v]) => `${label}: ${v}`).join(SEP) : null;
  }
  /** แยกกลับเป็น 4 ช่อง — ข้อความที่ไม่ได้อยู่ในรูปแบบนี้ไปอยู่ที่ "อาการ" */
  function splitProductDetails(text) {
    const parts = { name: '', brand: '', model: '', reaction: '' };
    const s = String(text || '').trim();
    if (!s) return parts;
    const pieces = s.split(SEP);
    const parsed = pieces.map((p) => { const hit = PRODUCT_PARTS.find(([, label]) => p.startsWith(label + ': ')); return hit ? [hit[0], p.slice(hit[1].length + 2)] : null; });
    if (parsed.some((p) => !p)) { parts.reaction = s; return parts; }
    parsed.forEach(([k, v]) => { parts[k] = v; });
    return parts;
  }

  // ---- DOM (เบราว์เซอร์) ----
  const q = (root, sel) => root.querySelector(sel);
  const checked = (root, name) => q(root, `input[name="${name}"]:checked`)?.value || null;
  function setRadio(root, name, value) { root.querySelectorAll(`input[name="${name}"]`).forEach((i) => { i.checked = i.value === value; }); }
  /** แสดง/ซ่อนช่องรายละเอียดตามคำตอบ เคย/ไม่เคย */
  function sync(root) {
    const chem = q(root, '#chemical-details-wrap'), prod = q(root, '#product-details-wrap');
    if (chem) chem.hidden = checked(root, 'chemicalAllergy') !== 'yes';
    if (prod) prod.hidden = checked(root, 'productAllergy') !== 'yes';
  }
  /** ผูกเหตุการณ์ครั้งเดียว: เคย => เปิดช่องรายละเอียด, "ไม่เคยแพ้"/"ไม่เคยรับบริการเหล่านี้" เลือกแล้วล้างข้ออื่น */
  function wire(root) {
    root.addEventListener('change', (e) => {
      const t = e.target;
      if (t.name === 'chemicalAllergy' || t.name === 'productAllergy') sync(root);
      if (t.name === 'serviceAllergy' && t.checked) {
        const exclusive = t.hasAttribute('data-exclusive');
        root.querySelectorAll('input[name="serviceAllergy"]').forEach((i) => {
          if (i !== t && (exclusive || i.hasAttribute('data-exclusive'))) i.checked = false;
        });
      }
    });
    sync(root);
  }
  function read(root) {
    const chemical = checked(root, 'chemicalAllergy'), product = checked(root, 'productAllergy');
    const val = (sel) => (q(root, sel)?.value || '').trim();
    return {
      chemical_allergy: chemical,
      chemical_details: chemical === 'yes' ? val('#chemical-details') || null : null,
      product_allergy: product,
      product_details: product === 'yes' ? productDetails({ name: val('#product-name'), brand: val('#product-brand'), model: val('#product-model'), reaction: val('#product-reaction') }) : null,
      service_allergies: [...root.querySelectorAll('input[name="serviceAllergy"]:checked')].map((i) => i.value),
      conditions: val('#health') || null,
    };
  }
  function fill(root, h) {
    const a = h || {};
    setRadio(root, 'chemicalAllergy', a.chemical_allergy || null);
    setRadio(root, 'productAllergy', a.product_allergy || null);
    const set = (sel, v) => { const el = q(root, sel); if (el) el.value = v || ''; };
    set('#chemical-details', a.chemical_details);
    const p = splitProductDetails(a.product_details);
    set('#product-name', p.name); set('#product-brand', p.brand); set('#product-model', p.model); set('#product-reaction', p.reaction);
    const services = new Set(a.service_allergies || []);
    root.querySelectorAll('input[name="serviceAllergy"]').forEach((i) => { i.checked = services.has(i.value); });
    set('#health', a.conditions);
    sync(root);
  }

  return Object.freeze({ answerRows, productDetails, splitProductDetails, wire, read, fill });
});
