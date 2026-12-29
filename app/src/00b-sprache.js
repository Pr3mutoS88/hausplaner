/* ---------- Sprache der Oberfläche ---------- */
// Deutsch ist die Grundsprache. Für Englisch übersetzt ein Beobachter alle Texte der Oberfläche beim Anzeigen.
// Pläne, Leistungsverzeichnis, Nachweise und andere Ausgaben bleiben deutsch (deutsche Normen und Ämter).
const LANG = (() => { try { return localStorage.getItem('hp_lang') === 'en' ? 'en' : 'de'; } catch (e) { return 'de'; } })();
const I18N_NUM = /[-+−]?\d+(?:[.,]\d+)*/g, I18N_Q = /„([^“]*)“/g;
const numEn = m => /^[-+−]?\d{1,3}(\.\d{3})*,\d+$|^[-+−]?\d+,\d+$/.test(m) ? m.replace(/\./g, '').replace(',', '.') : /^\d{1,3}(\.\d{3})+$/.test(m) ? m.replace(/\./g, ',') : m;
function trSeg(s) {
  if (EN[s] !== undefined) return EN[s];
  const names = [], nums = []; const k = s.replace(I18N_Q, (m, n) => { names.push(EN[n] ?? n); return '„*“'; }).replace(I18N_NUM, m => { nums.push(m); return '#'; });
  const t = EN[k]; if (t === undefined) return null;
  let i = 0, j = 0; return t.replace(/„\*“/g, () => '“' + (names[j++] ?? '') + '”').replace(/#/g, () => numEn(nums[i++] ?? '#'));
}
function trText(s) {
  const t = s.trim().replace(/\s+/g, ' '); if (!t || !/[A-Za-zÄÖÜäöüß]/.test(t)) return null;
  let r = trSeg(t);
  if (r === null && t.includes(' · ')) { const parts = t.split(' · '), out = parts.map(p => trSeg(p.trim()) ?? p); if (out.some((p, i) => p !== parts[i])) r = out.join(' · '); }
  if (r === null && /^· /.test(t)) { const x = trSeg(t.slice(2)); if (x !== null) r = '· ' + x; }
  return r === null ? null : (s.match(/^\s*/)[0] + r + s.match(/\s*$/)[0]);
}
const TR_ATTR = ['title', 'placeholder', 'aria-label'];
function trNode(root) {
  const one = n => {
    if (n.nodeType === 3) { const p = n.parentElement; if (!p || p.closest('script,style,textarea,[data-notr]')) return; const v = trText(n.nodeValue); if (v !== null && v !== n.nodeValue) n.nodeValue = v; return; }
    if (n.nodeType !== 1) return; for (const a of TR_ATTR) { const v0 = n.getAttribute(a); if (v0) { const v = trText(v0); if (v !== null && v !== v0) n.setAttribute(a, v); } }
  };
  if (root.nodeType === 3) return one(root); if (root.nodeType !== 1) return; one(root);
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT); let n; while ((n = w.nextNode())) one(n);
}
if (LANG === 'en') {
  document.documentElement.lang = 'en';
  const run = () => { trNode(document.body); new MutationObserver(recs => { for (const r of recs) { if (r.type === 'childList') r.addedNodes.forEach(trNode); else trNode(r.target); } })
    .observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: TR_ATTR }); };
  if (document.body) run(); else document.addEventListener('DOMContentLoaded', run);
}
// Umschalten: Stand sichern, Menü des Programms anpassen, neu laden
function setLang(l) {
  try { localStorage.setItem('hp_lang', l); } catch (e) { /* egal */ }
  try { persist(true); } catch (e) { /* egal */ }
  Promise.resolve(NATIVE?.setLang?.(l)).finally(() => location.reload());
}
