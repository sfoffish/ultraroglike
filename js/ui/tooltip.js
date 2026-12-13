import { h } from './dom.js';

let tipEl = null;
let current = null;

function ensure() {
  if (tipEl) return tipEl;
  tipEl = h('div', { class: 'status-tip', role: 'tooltip' });
  document.body.appendChild(tipEl);
  return tipEl;
}

function place(x, y) {
  if (!tipEl || !tipEl.classList.contains('show')) return;
  const pad = 16;
  const r = tipEl.getBoundingClientRect();
  let left = x + pad;
  let top = y + pad;
  if (left + r.width > innerWidth - 8) left = x - r.width - pad;
  if (top + r.height > innerHeight - 8) top = y - r.height - pad;
  tipEl.style.left = Math.max(8, left) + 'px';
  tipEl.style.top = Math.max(8, top) + 'px';
}

function show(el, x, y) {
  const raw = el.getAttribute('data-tip') || '';
  if (!raw) return;
  const [title, ...rest] = raw.split('\n');
  const tip = ensure();
  tip.innerHTML = '';
  tip.appendChild(h('b', {}, title));
  if (rest.length) tip.appendChild(h('span', {}, rest.join('\n')));
  tip.classList.add('show');
  current = el;
  place(x, y);
}

function hide() {
  if (tipEl) tipEl.classList.remove('show');
  current = null;
}

export function initTooltip() {
  document.addEventListener('mouseover', (e) => {
    const el = e.target.closest && e.target.closest('[data-tip]');
    if (!el || el === current) return;
    if (e.relatedTarget && el.contains(e.relatedTarget)) return;
    // 带 data-tip 的元素如果同时还有 title，浏览器会在延迟后弹出原生白色气泡，
    // 把自定义气泡盖住。悬停时直接摘掉 title，只留自定义气泡（文案仍然在 data-tip 里）。
    if (el.hasAttribute('title')) el.removeAttribute('title');
    show(el, e.clientX, e.clientY);
  });
  document.addEventListener('mouseout', (e) => {
    const el = e.target.closest && e.target.closest('[data-tip]');
    if (!el) return;
    if (e.relatedTarget && el.contains(e.relatedTarget)) return;
    hide();
  });
  document.addEventListener('mousemove', (e) => place(e.clientX, e.clientY));
  window.addEventListener('scroll', hide, true);
}
