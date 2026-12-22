(() => {
  const VI = /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/i; const out = new Set();
  const w = document.createTreeWalker(document.getElementById('root'), NodeFilter.SHOW_TEXT);
  for (let n; (n = w.nextNode());) { const t = n.textContent.replace(/\s+/g, ' ').trim(); if (t.length > 1 && VI.test(t)) { const e = n.parentElement; if (e && e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden') out.add(t.slice(0, 90)); } }
  document.querySelectorAll('#root [placeholder],#root [title],#root [aria-label]').forEach(e => ['placeholder', 'title', 'aria-label'].forEach(a => { const t = (e.getAttribute(a) || '').trim(); if (t && VI.test(t)) out.add('[' + a + '] ' + t.slice(0, 80)); }));
  return [...out];
})()
