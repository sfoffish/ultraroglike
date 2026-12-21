// 兑换码：核心规则、存档持久化/兼容、备份往返、主页入口与弹窗交互。
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { emptyMeta, normalizeMeta, loadMeta, saveMeta, META_KEY } from '../js/core/meta.js';
import { REDEEM_CODES, normalizeRedeemCode, isCodeRedeemed, redeemCode } from '../js/core/redeem.js';
import { serializeBackup, validateBackup, summarizeState } from '../js/core/backup.js';
import { openRedeem } from '../js/ui/screens/redeem.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CODE = 'fategrandorder';
const REWARD = 1000000;

// ---------- localStorage 替身 ----------

function memoryStorage(initial = {}) {
  const data = new Map(Object.entries(initial));
  return {
    getItem: (key) => (data.has(key) ? data.get(key) : null),
    setItem: (key, value) => void data.set(key, String(value)),
    removeItem: (key) => void data.delete(key),
  };
}

async function withLocalStorage(store, fn) {
  const had = Object.prototype.hasOwnProperty.call(globalThis, 'localStorage');
  const prev = globalThis.localStorage;
  globalThis.localStorage = store;
  try {
    return await fn();
  } finally {
    if (had) globalThis.localStorage = prev;
    else delete globalThis.localStorage;
  }
}

// ---------- 核心规则 ----------

test('兑换码：fategrandorder 恰好奖励 1000000 光粒子，忽略大小写与首尾空格', () => {
  assert.deepEqual(Object.keys(REDEEM_CODES), [CODE], '只有这一个码在奖励表里');
  assert.equal(REDEEM_CODES[CODE].light, REWARD);
  assert.notEqual(REWARD, 100000, '是一百万，不是十万');
  assert.equal(normalizeRedeemCode(' \tFateGrandOrder\n '), CODE);

  const meta = emptyMeta();
  meta.light = 42;
  const res = redeemCode(meta, '  FateGrandOrder  ');
  assert.equal(res.ok, true);
  assert.equal(res.light, REWARD);
  assert.equal(res.code, CODE);
  assert.equal(res.balance, 42 + REWARD);
  assert.equal(meta.light, 42 + REWARD, '在原余额上精确加 1000000，不进位舍入');
  assert.equal(Number.isSafeInteger(meta.light), true);
  assert.deepEqual(meta.redeemedCodes, [CODE]);
  assert.equal(isCodeRedeemed(meta, ' FATEGRANDORDER '), true);
});

test('兑换码：其它码、空码和原型链名字都不能获得奖励或写记录', () => {
  for (const bad of ['', '   ', 'not-a-code', 'fategrandorder1', 'fategrand order', 'fate/grandorder', 'constructor', '__proto__', 'toString']) {
    const meta = emptyMeta();
    const res = redeemCode(meta, bad);
    assert.equal(res.ok, false, `「${bad}」不应成功`);
    assert.equal(meta.light, 0, `「${bad}」不应加光粒子`);
    assert.deepEqual(meta.redeemedCodes, [], `「${bad}」不应写入已兑换记录`);
  }
  const meta = emptyMeta();
  assert.equal(redeemCode(meta, '').reason, '请输入兑换码');
  assert.equal(redeemCode(meta, 'wrong').reason, '无效的兑换码');
  assert.equal(redeemCode(null, CODE).ok, false, '没有存档时不发奖励');
});

test('兑换码：同一存档成功一次后不能重复领取（各种大小写/空格写法都算重复）', () => {
  const meta = emptyMeta();
  assert.equal(redeemCode(meta, CODE).ok, true);
  assert.equal(meta.light, REWARD);

  for (const again of [CODE, ' FATEGRANDORDER ', 'FateGrandOrder']) {
    const res = redeemCode(meta, again);
    assert.equal(res.ok, false);
    assert.match(res.reason, /已经兑换过/);
    assert.equal(meta.light, REWARD, '重复兑换不再加钱');
    assert.equal(meta.redeemedCodes.length, 1, '只记一次');
  }
  // 已兑换后换错误码依然只是无效，不能借机重复领
  assert.equal(redeemCode(meta, 'another').ok, false);
  assert.equal(meta.light, REWARD);
});

test('兑换码：加款溢出保护——失败时不改余额也不记为已兑换', () => {
  const overflow = emptyMeta();
  overflow.light = Number.MAX_SAFE_INTEGER - REWARD + 1; // 再加就会超过安全整数
  const res = redeemCode(overflow, CODE);
  assert.equal(res.ok, false);
  assert.match(res.reason, /光粒子数量异常/);
  assert.equal(overflow.light, Number.MAX_SAFE_INTEGER - REWARD + 1);
  assert.deepEqual(overflow.redeemedCodes, []);

  const huge = emptyMeta();
  huge.light = Number.MAX_SAFE_INTEGER;
  assert.equal(redeemCode(huge, CODE).ok, false);
  assert.equal(huge.light, Number.MAX_SAFE_INTEGER);
  assert.deepEqual(huge.redeemedCodes, []);

  const negative = emptyMeta();
  negative.light = -1;
  assert.equal(redeemCode(negative, CODE).ok, false);
  assert.equal(negative.light, -1);

  const exact = emptyMeta();
  exact.light = Number.MAX_SAFE_INTEGER - REWARD; // 加完正好是 MAX_SAFE_INTEGER，仍然安全
  assert.equal(redeemCode(exact, CODE).ok, true);
  assert.equal(exact.light, Number.MAX_SAFE_INTEGER);
  assert.deepEqual(exact.redeemedCodes, [CODE]);
});

// ---------- 持久化 / 旧存档兼容 / 备份 ----------

test('兑换码：写入 localStorage 后重新读取（模拟刷新）仍记得已兑换，刷新后不能再次领取', async () => {
  const store = memoryStorage();
  await withLocalStorage(store, () => {
    const first = loadMeta();
    assert.deepEqual(first.redeemedCodes, []);
    assert.equal(redeemCode(first, CODE).ok, true);
    assert.equal(saveMeta(first), true);

    const raw = JSON.parse(store.getItem(META_KEY));
    assert.equal(raw.light, REWARD, '存档里写的是加款后的余额');
    assert.deepEqual(raw.redeemedCodes, [CODE]);

    const refreshed = loadMeta(); // 模拟刷新页面
    assert.equal(refreshed.light, REWARD);
    assert.deepEqual(refreshed.redeemedCodes, [CODE]);
    const again = redeemCode(refreshed, ' FATEGRANDORDER ');
    assert.equal(again.ok, false);
    assert.equal(again.light, undefined);
    saveMeta(refreshed);
    assert.equal(loadMeta().light, REWARD, '刷新后再存档，余额仍未被重复加款');
  });
});

test('兑换码：旧存档没有 redeemedCodes 也能读取，原进度原样保留', () => {
  const old = {
    v: 1,
    light: 777,
    protagonists: { daigo: { unlocked: true, owned: ['falcon1', 'falcon2'], passives: ['ancient_gene'] } },
    cleared: { 'glory:normal': true },
    ultraLight: { used: true, name: '大古', host: 'daigo', at: 123 },
  };
  const meta = normalizeMeta(old);
  assert.equal(meta.light, 777);
  assert.deepEqual(meta.redeemedCodes, [], '缺字段时按空记录处理');
  assert.deepEqual(meta.protagonists.daigo, old.protagonists.daigo);
  assert.equal(meta.cleared['glory:normal'], true);
  assert.equal(meta.ultraLight.host, 'daigo');
  // 旧存档仍可正常领取
  assert.equal(redeemCode(meta, CODE).ok, true);
  assert.equal(meta.light, 777 + REWARD);

  const dirty = normalizeMeta({
    light: 5,
    redeemedCodes: [' FATEGRANDORDER ', 'fategrandorder', '', 42, null, 'other', 'other'],
  });
  assert.deepEqual(dirty.redeemedCodes, ['fategrandorder', 'other'], '去重、归一化并丢弃坏数据');
  assert.equal(redeemCode(dirty, CODE).ok, false, '归一化后的记录仍能阻止重复领取');
});

test('兑换码：存档备份导出/导入保留兑换记录并且不能再领；旧备份可导入', () => {
  const meta = emptyMeta();
  meta.light = 5;
  assert.equal(redeemCode(meta, CODE).ok, true);
  const raw = JSON.parse(serializeBackup({ meta, now: 0 }));
  assert.deepEqual(raw.meta.redeemedCodes, [CODE]);

  const parsed = validateBackup(raw);
  assert.equal(parsed.ok, true, parsed.error);
  assert.equal(parsed.meta.light, 5 + REWARD);
  assert.deepEqual(parsed.meta.redeemedCodes, [CODE]);
  assert.equal(redeemCode(parsed.meta, CODE).ok, false, '导入的备份同样已用掉兑换机会');
  assert.ok(summarizeState({ meta: parsed.meta }).metaLines.includes('已兑换兑换码：1 个'));

  // 旧版本导出（没有 redeemedCodes 字段）仍然可导入
  delete raw.meta.redeemedCodes;
  const oldBackup = validateBackup(raw);
  assert.equal(oldBackup.ok, true, oldBackup.error);
  assert.deepEqual(oldBackup.meta.redeemedCodes, []);
  assert.equal(oldBackup.meta.light, 5 + REWARD);

  // 坏记录在严格备份校验时被拒绝
  const broken = JSON.parse(serializeBackup({ meta: emptyMeta(), now: 0 }));
  broken.meta.redeemedCodes = 'fategrandorder';
  assert.equal(validateBackup(broken).ok, false);
  broken.meta.redeemedCodes = [42];
  assert.equal(validateBackup(broken).ok, false);
});

// ---------- 主页入口（静态）与弹窗交互 ----------

test('主页：menu.js 在工具按钮区提供可见的「兑换码」按钮，接入 openRedeem(app)', () => {
  const src = fs.readFileSync(path.join(root, 'js/ui/screens/menu.js'), 'utf8');
  assert.ok(src.includes("import { openRedeem } from './redeem.js';"));
  const toolsAt = src.indexOf("class: 'menu-tools'");
  const buttonAt = src.indexOf("class: 'btn gold menu-redeem'");
  assert.ok(toolsAt >= 0 && buttonAt > toolsAt, '按钮在主页的 menu-tools 区域里');
  assert.ok(src.includes("onclick: () => openRedeem(app) }, '兑换码')"));
  const css = fs.readFileSync(path.join(root, 'css/style.css'), 'utf8');
  assert.match(css, /\.menu-redeem\s*\{[^}]*grid-column:\s*1 \/ -1/, '按钮占满一行，清晰可见且不改动其它按钮的排布');
});

// 极简 DOM 替身：只实现 h()/toast()/openRedeem() 用到的那部分。
class FakeNode {
  constructor(nodeType) {
    this.nodeType = nodeType;
    this.parentNode = null;
    this.childNodes = [];
    this._listeners = new Map();
  }
  get firstChild() {
    return this.childNodes[0] || null;
  }
  get textContent() {
    return this.nodeType === 3 ? this.nodeValue : this.childNodes.map((c) => c.textContent).join('');
  }
  set textContent(value) {
    if (this.nodeType === 3) {
      this.nodeValue = String(value);
      return;
    }
    for (const c of this.childNodes) c.parentNode = null;
    this.childNodes = [];
    if (String(value) !== '') this.appendChild(new FakeText(String(value)));
  }
  appendChild(child) {
    if (child.parentNode) child.parentNode.removeChild(child);
    child.parentNode = this;
    this.childNodes.push(child);
    return child;
  }
  removeChild(child) {
    const i = this.childNodes.indexOf(child);
    if (i >= 0) this.childNodes.splice(i, 1);
    child.parentNode = null;
    return child;
  }
  addEventListener(type, fn) {
    if (!this._listeners.has(type)) this._listeners.set(type, []);
    this._listeners.get(type).push(fn);
  }
  removeEventListener(type, fn) {
    const list = this._listeners.get(type) || [];
    const i = list.indexOf(fn);
    if (i >= 0) list.splice(i, 1);
  }
  dispatch(type, event = {}) {
    for (const fn of [...(this._listeners.get(type) || [])]) fn({ target: this, currentTarget: this, ...event });
  }
  remove() {
    if (this.parentNode) this.parentNode.removeChild(this);
  }
}

class FakeText extends FakeNode {
  constructor(text) {
    super(3);
    this.nodeName = '#text';
    this.nodeValue = text;
  }
}

class FakeElement extends FakeNode {
  constructor(tag) {
    super(1);
    this.nodeName = String(tag).toUpperCase();
    this.tagName = this.nodeName;
    this.className = '';
    this.style = {};
    this.dataset = {};
    this.attributes = [];
    this.value = '';
    this.focused = false;
  }
  setAttribute(name, value) {
    const found = this.attributes.find((a) => a.name === name);
    if (found) found.value = String(value);
    else this.attributes.push({ name, value: String(value) });
  }
  getAttribute(name) {
    return this.attributes.find((a) => a.name === name)?.value ?? null;
  }
  hasAttribute(name) {
    return this.attributes.some((a) => a.name === name);
  }
  focus() {
    this.focused = true;
  }
  get classList() {
    const list = () => this.className.split(/\s+/).filter(Boolean);
    return {
      add: (...names) => { this.className = [...new Set([...list(), ...names])].join(' '); },
      remove: (...names) => { this.className = list().filter((n) => !names.includes(n)).join(' '); },
      contains: (name) => list().includes(name),
    };
  }
}

function fakeDocument() {
  const body = new FakeElement('body');
  return {
    body,
    createElement: (tag) => new FakeElement(tag),
    createTextNode: (text) => new FakeText(String(text)),
    querySelector: () => null,
    getElementById: () => null,
  };
}

function allNodes(node, out = []) {
  out.push(node);
  for (const c of node.childNodes || []) allNodes(c, out);
  return out;
}

const nodesWithClass = (tree, cls) =>
  allNodes(tree).filter((n) => n.nodeType === 1 && String(n.className || '').split(/\s+/).includes(cls));
const oneWithClass = (tree, cls) => {
  const found = nodesWithClass(tree, cls);
  assert.equal(found.length, 1, `应恰有一个 .${cls}`);
  return found[0];
};
const buttonWithText = (tree, text) => {
  const found = allNodes(tree).filter((n) => n.nodeType === 1 && n.nodeName === 'BUTTON' && n.textContent === text);
  assert.ok(found.length >= 1, `找不到按钮「${text}」`);
  return found[0];
};

test('弹窗：输入正确码 → 成功反馈与余额刷新；重复 / 无效码 → 明确报错且不加款；取消关闭', async () => {
  const store = memoryStorage();
  const prevDocument = globalThis.document;
  const prevNode = globalThis.Node;
  globalThis.document = fakeDocument();
  globalThis.Node = FakeNode;
  try {
    await withLocalStorage(store, () => {
      const app = {
        meta: loadMeta(),
        modal: null,
        renderCount: 0,
        render() { this.renderCount++; },
      };

      // 打开弹窗：标题、输入框、确认/取消按钮
      openRedeem(app);
      assert.equal(app.modal.title, '兑换码');
      let tree = app.modal.build();
      const inputEl = oneWithClass(tree, 'redeem-input');
      assert.equal(inputEl.tagName, 'INPUT');
      assert.equal(buttonWithText(tree, '确认兑换').nodeName, 'BUTTON');
      assert.equal(buttonWithText(tree, '取消').nodeName, 'BUTTON');
      assert.ok(app.renderCount > 0, 'setModal 会重绘主页');

      // 空输入 → 请输入兑换码
      buttonWithText(tree, '确认兑换').dispatch('click');
      assert.equal(oneWithClass(app.modal.build(), 'redeem-error').textContent, '请输入兑换码');
      assert.equal(app.meta.light, 0);

      // 无效码 → 无效的兑换码，不加款、不写记录
      inputEl.value = 'not-a-real-code';
      buttonWithText(tree, '确认兑换').dispatch('click');
      assert.equal(oneWithClass(app.modal.build(), 'redeem-error').textContent, '无效的兑换码');
      assert.equal(app.meta.light, 0);
      assert.deepEqual(loadMeta().redeemedCodes, []);

      // 正确码，带大小写和首尾空格 → 成功弹窗 + 1000000，主页与存档同步
      inputEl.value = '  FateGrandOrder  ';
      buttonWithText(tree, '确认兑换').dispatch('click');
      assert.equal(app.meta.light, REWARD);
      tree = app.modal.build();
      assert.match(tree.textContent, /\+1000000 光粒子/);
      assert.match(tree.textContent, /当前余额 1000000/);
      assert.equal(loadMeta().light, REWARD, 'localStorage 已写入');
      assert.deepEqual(loadMeta().redeemedCodes, [CODE]);
      assert.equal(oneWithClass(tree, 'redeem-done').textContent, '收下了');
      oneWithClass(tree, 'redeem-done').dispatch('click');
      assert.equal(app.modal, null, '收下了会关闭弹窗');

      // 再开一次输入同一个码 → 重复提示，余额不变
      openRedeem(app);
      tree = app.modal.build();
      const againInput = oneWithClass(tree, 'redeem-input');
      againInput.value = ' FATEGRANDORDER ';
      buttonWithText(tree, '确认兑换').dispatch('click');
      assert.equal(app.meta.light, REWARD);
      assert.equal(loadMeta().light, REWARD);
      assert.match(oneWithClass(app.modal.build(), 'redeem-error').textContent, /已经兑换过/);

      // 取消按钮关闭弹窗，不改任何状态
      const before = app.meta.light;
      buttonWithText(app.modal.build(), '取消').dispatch('click');
      assert.equal(app.modal, null);
      assert.equal(app.meta.light, before);
    });
  } finally {
    if (prevDocument === undefined) delete globalThis.document;
    else globalThis.document = prevDocument;
    if (prevNode === undefined) delete globalThis.Node;
    else globalThis.Node = prevNode;
  }
});
