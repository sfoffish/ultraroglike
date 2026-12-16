// 极简 DOM 构造器：h('div', {class:'x', onclick:fn}, '文字', child)
export function h(tag, attrs, ...children) {
  const el = document.createElement(tag);
  const a = attrs || {};
  for (const [k, v] of Object.entries(a)) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
    else if (k === 'dataset') Object.assign(el.dataset, v);
    else if (k === 'html') el.innerHTML = v;
    else if (k.startsWith('on') && typeof v === 'function') {
      // 记下监听器：就地更新（morph）时要换成新节点上的闭包，不能留着旧的。
      const type = k.slice(2).toLowerCase();
      el.addEventListener(type, v);
      (el.__listeners || (el.__listeners = [])).push({ type, fn: v });
    }
    else if (v === true) el.setAttribute(k, '');
    else el.setAttribute(k, v);
  }
  append(el, children);
  return el;
}

// 把 newEl 原地合并进 oldEl：尽量复用已有节点（图片不重新加载、滚动/悬停不丢），
// 只改发生变化的属性、文字和事件监听器。用于同一界面内的重绘，避免整屏闪一下。
// 返回合并后仍在文档里的节点；节点类型对不上时返回替换后的新节点。
export function morph(oldEl, newEl) {
  if (oldEl === newEl) return oldEl;
  if (oldEl.nodeType !== newEl.nodeType || oldEl.nodeName !== newEl.nodeName) {
    if (oldEl.parentNode) oldEl.parentNode.replaceChild(newEl, oldEl);
    return newEl;
  }
  if (oldEl.nodeType !== 1) {
    if (oldEl.nodeValue !== newEl.nodeValue) oldEl.nodeValue = newEl.nodeValue;
    return oldEl;
  }

  // 属性：旧的多了就删，新的不同就覆盖
  for (let i = oldEl.attributes.length - 1; i >= 0; i--) {
    const name = oldEl.attributes[i].name;
    if (!newEl.hasAttribute(name)) oldEl.removeAttribute(name);
  }
  for (const attr of Array.from(newEl.attributes)) {
    if (oldEl.getAttribute(attr.name) !== attr.value) oldEl.setAttribute(attr.name, attr.value);
  }

  // 事件：去掉上一轮由 h() 绑定的监听器，换上新的闭包
  for (const l of oldEl.__listeners || []) oldEl.removeEventListener(l.type, l.fn);
  oldEl.__listeners = [];
  for (const l of newEl.__listeners || []) {
    oldEl.addEventListener(l.type, l.fn);
    oldEl.__listeners.push(l);
  }

  // 子节点：同位置同类型就地合并，多出来的删掉，缺的补上
  const oldKids = Array.from(oldEl.childNodes);
  const newKids = Array.from(newEl.childNodes);
  const count = Math.max(oldKids.length, newKids.length);
  for (let i = 0; i < count; i++) {
    const o = oldKids[i];
    const n = newKids[i];
    if (!o) oldEl.appendChild(n);
    else if (!n) oldEl.removeChild(o);
    else if (o.nodeType === n.nodeType && o.nodeName === n.nodeName) morph(o, n);
    else oldEl.replaceChild(n, o);
  }
  return oldEl;
}

function append(el, children) {
  for (const c of children || []) {
    if (c == null || c === false || c === '') continue;
    if (Array.isArray(c)) append(el, c);
    else if (c instanceof Node) el.appendChild(c);
    else el.appendChild(document.createTextNode(String(c)));
  }
}

export function frag(...children) {
  const f = document.createDocumentFragment();
  append(f, children);
  return f;
}

export function clear(el) {
  while (el.firstChild) el.removeChild(el.firstChild);
  return el;
}

export function qs(sel, root = document) {
  return root.querySelector(sel);
}

export function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

export function pct(v, max) {
  if (!max) return 0;
  return clamp(Math.round((v / max) * 100), 0, 100);
}
