/* ez-ui.js — micro interactions กลางของ ประกันย่อยง่าย
   เปิดใช้ตาม attribute ในหน้า ไม่แตะลอจิกเดิมของควิซ */
(function () {
  'use strict';
  if (window.EZUI) return;
  var doc = document;
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  function $(s, r) { return (r || doc).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || doc).querySelectorAll(s)); }
  function vib(ms) { try { if (navigator.vibrate) navigator.vibrate(ms); } catch (e) {} }

  // iOS Safari: ให้ :active ทำงาน (press feedback)
  doc.addEventListener('touchstart', function () {}, { passive: true });

  /* ---------------- Toast (+ swipe to dismiss, + undo action) ---------------- */
  var wrap;
  function toast(msg, opt) {
    opt = opt || {};
    if (!wrap) { wrap = doc.createElement('div'); wrap.className = 'ez-toasts'; wrap.setAttribute('aria-live', 'polite'); doc.body.appendChild(wrap); }
    var t = doc.createElement('div'); t.className = 'ez-toast'; t.setAttribute('role', 'status');
    var m = doc.createElement('span'); m.className = 'm'; m.textContent = msg; t.appendChild(m);
    var timer, gone = false;
    function close() { if (gone) return; gone = true; clearTimeout(timer); t.classList.add('out'); setTimeout(function () { t.remove(); }, 220); }
    if (opt.action) {
      var a = doc.createElement('button'); a.type = 'button'; a.className = 'act'; a.textContent = opt.action;
      a.addEventListener('click', function () { close(); if (opt.onAction) opt.onAction(); });
      t.appendChild(a);
    }
    var x = doc.createElement('button'); x.type = 'button'; x.className = 'x'; x.setAttribute('aria-label', 'ปิด'); x.textContent = '×';
    x.addEventListener('click', close); t.appendChild(x);
    // swipe ซ้าย/ขวา เพื่อปิด
    var sx = null, dx = 0;
    t.addEventListener('pointerdown', function (e) { if (e.target.closest('button')) return; sx = e.clientX; dx = 0; t.style.transition = 'none'; try { t.setPointerCapture(e.pointerId); } catch (er) {} });
    t.addEventListener('pointermove', function (e) { if (sx === null) return; dx = e.clientX - sx; t.style.transform = 'translateX(' + dx + 'px)'; t.style.opacity = String(Math.max(0, 1 - Math.abs(dx) / 220)); });
    function end() { if (sx === null) return; sx = null; t.style.transition = 'transform .2s ease, opacity .2s ease';
      if (Math.abs(dx) > 80) { t.style.transform = 'translateX(' + (dx > 0 ? 400 : -400) + 'px)'; t.style.opacity = '0'; gone = true; clearTimeout(timer); setTimeout(function () { t.remove(); }, 200); }
      else { t.style.transform = ''; t.style.opacity = ''; } }
    t.addEventListener('pointerup', end); t.addEventListener('pointercancel', end);
    wrap.appendChild(t);
    timer = setTimeout(close, opt.ms || 2600);
    return { close: close };
  }

  /* ---------------- Loading button → Optimistic "ส่งแล้ว" ---------------- */
  function sent(btn, then, ms) {
    if (!btn) { if (then) then(); return; }
    btn.classList.add('ez-loading');
    setTimeout(function () {
      btn.classList.remove('ez-loading'); btn.classList.add('ez-done'); vib(12);
      if (then) then();
    }, reduce ? 50 : (ms || 520));
  }

  /* ---------------- In-line validation (ชื่อ / เบอร์มือถือ) ---------------- */
  function normPhone(v) {
    var d = String(v || '').replace(/[^\d+]/g, '');
    if (d.indexOf('+66') === 0) d = '0' + d.slice(3); else if (d.indexOf('66') === 0 && d.length === 11) d = '0' + d.slice(2);
    return d.replace(/\D/g, '');
  }
  function phoneMsg(v) {
    var d = normPhone(v);
    if (!d) return null;
    if (d.length < 10) return 'เบอร์ขาดไปค่ะ ต้องมี 10 หลัก เช่น 081-234-5678';
    if (d.length > 10) return 'เบอร์เกิน 10 หลักค่ะ กรุณาตรวจอีกครั้ง';
    if (!/^0[689]\d{8}$/.test(d)) return 'เบอร์มือถือต้องขึ้นต้นด้วย 06, 08 หรือ 09 ค่ะ';
    return '';
  }
  function nameMsg(v) { var s = String(v || '').trim(); if (!s) return null; return s.length < 2 ? 'ใส่ชื่ออย่างน้อย 2 ตัวอักษรค่ะ' : ''; }
  function live(input, kind) {
    if (!input || input._ez) return; input._ez = 1;
    var hint = doc.createElement('span'); hint.className = 'ez-hint'; hint.setAttribute('aria-live', 'polite');
    input.insertAdjacentElement('afterend', hint);
    var touched = false;
    function run(force) {
      var msg = kind === 'phone' ? phoneMsg(input.value) : nameMsg(input.value);
      input.classList.remove('ez-ok', 'ez-bad'); hint.className = 'ez-hint'; hint.textContent = '';
      if (msg === null) { input.removeAttribute('aria-invalid'); return; }
      if (msg === '') { input.classList.add('ez-ok'); hint.classList.add('ok'); hint.textContent = kind === 'phone' ? 'เบอร์ถูกต้อง' : ''; input.setAttribute('aria-invalid', 'false'); return; }
      // ยังพิมพ์ไม่ครบ: ไม่ดุจนกว่าจะออกจากช่อง
      if (!touched && !force) return;
      input.classList.add('ez-bad'); hint.classList.add('bad'); hint.textContent = msg; input.setAttribute('aria-invalid', 'true');
    }
    input.addEventListener('input', function () { run(false); });
    input.addEventListener('blur', function () { if (input.value.trim()) touched = true; run(false); });
  }
  function bindLive(root) {
    $$('#ezPhone, #rvPhone, #leadPhone, #inputPhone', root).forEach(function (el) { live(el, 'phone'); });
    $$('#ezName, #rvName, #leadName, #inputName', root).forEach(function (el) { live(el, 'name'); });
  }

  /* ---------------- Quantity stepper (input type=number) ---------------- */
  function stepper(input) {
    if (!input || input._ezStep || input.closest('[data-ez-nostep]')) return; input._ezStep = 1;
    var box = doc.createElement('div'); box.className = 'ez-step';
    input.parentNode.insertBefore(box, input);
    function mk(sym, lbl, d) {
      var b = doc.createElement('button'); b.type = 'button'; b.textContent = sym; b.setAttribute('aria-label', lbl);
      b.addEventListener('click', function () { bump(d); });
      return b;
    }
    var minus = mk('−', 'ลดลง', -1), plus = mk('+', 'เพิ่มขึ้น', 1);
    box.appendChild(minus); box.appendChild(input); box.appendChild(plus);
    var min = input.min !== '' ? Number(input.min) : -Infinity, max = input.max !== '' ? Number(input.max) : Infinity, st = Number(input.step) || 1;
    function bump(d) {
      var v = input.value === '' ? NaN : Number(input.value);
      if (isNaN(v)) { var ph = (input.placeholder || '').match(/\d+/); v = ph ? Number(ph[0]) : (isFinite(min) ? min : 0); if (d < 0) v += st; else v -= st; }
      v = Math.min(max, Math.max(min, v + d * st));
      input.value = String(v);
      input.dispatchEvent(new Event('input', { bubbles: true }));
      input.dispatchEvent(new Event('change', { bubbles: true }));
      sync();
    }
    function sync() { var v = Number(input.value); minus.disabled = input.value !== '' && v <= min; plus.disabled = input.value !== '' && v >= max; }
    input.addEventListener('input', sync); sync();
  }

  /* ---------------- Badge bump ---------------- */
  function bumpEl(el) { if (reduce) return; el.classList.remove('ez-bump'); void el.offsetWidth; el.classList.add('ez-bump'); }
  function watchBump() {
    $$('[data-ez-bump]').forEach(function (el) {
      new MutationObserver(function () { bumpEl(el); }).observe(el, { childList: true, characterData: true, subtree: true });
    });
    $$('[data-ez-bump-kids]').forEach(function (el) {
      new MutationObserver(function (ms) {
        ms.forEach(function (m) { if (m.type === 'attributes' && m.target.parentNode === el && m.target.className && m.target.className !== m.oldValue && String(m.target.className).indexOf('ez-bump') < 0) bumpEl(m.target); });
      }).observe(el, { attributes: true, attributeFilter: ['class'], subtree: true, attributeOldValue: true });
    });
  }

  /* ---------------- Skeleton loading (ตอนผลลัพธ์ปรากฏ) ---------------- */
  function visible(el) { return !el.hidden && el.offsetParent !== null; }
  function skeleton(label) {
    var o = doc.createElement('div'); o.className = 'ez-skel'; o.setAttribute('aria-busy', 'true'); o.setAttribute('role', 'status');
    o.innerHTML = '<div class="box"><p class="lbl"></p>' +
      '<div class="b" style="height:22px;width:42%"></div><div class="b" style="height:58px;width:70%"></div>' +
      '<div class="b" style="height:16px;width:88%"></div><div class="b" style="height:16px;width:76%"></div>' +
      '<div class="b" style="height:120px;width:100%;margin-top:18px"></div><div class="b" style="height:16px;width:64%"></div></div>';
    o.querySelector('.lbl').textContent = label || 'กำลังวิเคราะห์ผลของคุณ…';
    doc.body.appendChild(o);
    setTimeout(function () { o.classList.add('out'); setTimeout(function () { o.remove(); }, 260); }, reduce ? 250 : 720);
  }
  function watchSkeleton() {
    $$('[data-ez-skeleton]').forEach(function (el) {
      var was = visible(el);
      new MutationObserver(function () {
        var now = visible(el);
        if (now && !was) skeleton(el.getAttribute('data-ez-skeleton'));
        was = now;
      }).observe(el, { attributes: true, attributeFilter: ['hidden', 'class', 'style'] });
    });
  }

  /* ---------------- Hold to confirm ---------------- */
  var holdArmed = null, holdQuiet = 0;
  doc.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-ez-hold]');
    if (!b) return;
    if (holdArmed === b) { holdArmed = null; return; } // คลิกที่ปล่อยหลังกดค้างครบ
    e.preventDefault(); e.stopPropagation(); e.stopImmediatePropagation();
    if (Date.now() > holdQuiet) toast(b.getAttribute('data-ez-hold') || 'กดค้างไว้ 1 วินาทีเพื่อยืนยัน');
  }, true);
  function bindHold(b) {
    if (b._ezHold) return; b._ezHold = 1;
    var tm = null;
    if (!b.querySelector('.ez-hold-hint')) { var h = doc.createElement('small'); h.className = 'ez-hold-hint'; h.textContent = 'กดค้างไว้'; b.appendChild(h); }
    function start(e) {
      if (e && e.type === 'keydown') { if ((e.key !== 'Enter' && e.key !== ' ') || e.repeat) return; e.preventDefault(); }
      if (tm) return;
      b.classList.add('ez-holding');
      tm = setTimeout(function () {
        tm = null; b.classList.remove('ez-holding'); vib(18);
        holdArmed = b; holdQuiet = Date.now() + 700; b.click();
      }, 900);
    }
    function stop() { if (tm) { clearTimeout(tm); tm = null; } b.classList.remove('ez-holding'); }
    b.addEventListener('pointerdown', start);
    ['pointerup', 'pointerleave', 'pointercancel'].forEach(function (ev) { b.addEventListener(ev, stop); });
    b.addEventListener('keydown', start); b.addEventListener('keyup', stop);
    b.addEventListener('contextmenu', function (e) { e.preventDefault(); });
  }

  /* ---------------- Copy feedback ---------------- */
  function copyText(text, btn) {
    function ok() {
      if (btn) {
        var old = btn.getAttribute('data-ez-label') || btn.innerHTML;
        btn.setAttribute('data-ez-label', old);
        btn.classList.add('ez-copied'); btn.textContent = '✓ คัดลอกแล้ว';
        clearTimeout(btn._ezT); btn._ezT = setTimeout(function () { btn.classList.remove('ez-copied'); btn.innerHTML = old; }, 1800);
      }
      vib(10); toast('คัดลอกแล้ว วางในแชทได้เลย');
    }
    function fallback() {
      var ta = doc.createElement('textarea'); ta.value = text; ta.setAttribute('readonly', ''); ta.style.cssText = 'position:fixed;opacity:0;top:0';
      doc.body.appendChild(ta); ta.select(); var done = false; try { done = doc.execCommand('copy'); } catch (e) {} ta.remove();
      if (done) ok(); else toast('คัดลอกไม่ได้ กดค้างที่ข้อความเพื่อคัดลอกเองนะคะ');
    }
    try { navigator.clipboard.writeText(text).then(ok, fallback); } catch (e) { fallback(); }
  }
  doc.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-ez-copy],[data-ez-copy-from]');
    if (!b) return;
    e.preventDefault();
    var t = b.getAttribute('data-ez-copy');
    if (t == null) { var src = $(b.getAttribute('data-ez-copy-from')); t = src ? (src.value != null ? src.value : src.textContent) : ''; }
    if (t) copyText(t, b);
  });

  /* ---------------- Toggle: เปิด/ปิด details ทั้งหมด ---------------- */
  doc.addEventListener('change', function (e) {
    var sw = e.target;
    if (!sw.matches || !sw.matches('[data-ez-open-all]')) return;
    $$(sw.getAttribute('data-ez-open-all')).forEach(function (d) { if (!d.hidden) d.open = sw.checked; });
  });

  /* ---------------- init ---------------- */
  function init() {
    bindLive();
    $$('input[type="number"]').forEach(stepper);
    $$('[data-ez-hold]').forEach(bindHold);
    watchBump(); watchSkeleton();
    // ช่องที่สร้างทีหลัง (เช่น อายุลูก ที่สร้างตามจำนวนลูก)
    new MutationObserver(function (ms) {
      ms.forEach(function (m) { m.addedNodes && Array.prototype.forEach.call(m.addedNodes, function (n) {
        if (n.nodeType !== 1) return;
        if (n.matches && n.matches('input[type="number"]')) stepper(n);
        if (n.querySelectorAll) { $$('input[type="number"]', n).forEach(stepper); bindLive(n); $$('[data-ez-hold]', n).forEach(bindHold); }
      }); });
    }).observe(doc.body, { childList: true, subtree: true });
  }
  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', init); else init();

  window.EZUI = { toast: toast, sent: sent, copy: copyText, skeleton: skeleton, bump: bumpEl };
})();
