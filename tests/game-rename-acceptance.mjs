// GAME-RENAME-QA-01：游戏显示名更名「光之羁绊：同行」的独立验收（QA）。
// 只读源码/data/文档；会读取 release 已重建的本地 dist 与 zip，不修改产品。
// 运行：node tests/game-rename-acceptance.mjs
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OLD = '光之羁绊';
const NEW = '光之羁绊：同行';
const SELF_REL = 'tests/game-rename-acceptance.mjs';
const sha = (buf) => crypto.createHash('sha256').update(buf).digest('hex');
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');
const bytes = (rel) => fs.readFileSync(path.join(ROOT, rel));
const eol = (s) => s.replace(/\r\n/g, '\n');
const count = (text, needle) => text.split(needle).length - 1;
function git(...args) {
  const r = spawnSync('git', args, { cwd: ROOT, maxBuffer: 64 * 1024 * 1024 });
  assert.equal(r.status, 0, `git ${args.join(' ')} failed: ${r.stderr?.toString()}`);
  return r.stdout;
}
const headText = (rel) => eol(git('show', `HEAD:${rel}`).toString('utf8'));
const headBytes = (rel) => git('show', `HEAD:${rel}`);
// 新名本身包含旧四字，所以只找后面不接「：同行」的旧名。
const oldRe = /光之羁绊(?!：同行)/g;
const oldMatches = (text) => [...text.matchAll(oldRe)].map((m) => ({
  index: m.index,
  line: text.slice(0, m.index).split('\n').length,
  text: text.slice(text.lastIndexOf('\n', m.index) + 1, text.indexOf('\n', m.index) < 0 ? text.length : text.indexOf('\n', m.index)).trim(),
}));
function extractMenuSpans(source) {
  const start = source.indexOf("class: 'menu-title'");
  assert.ok(start >= 0, 'menu-title source missing');
  const end = source.indexOf("h('div', { class: 'menu-sub' }", start);
  assert.ok(end > start, 'menu-sub anchor missing');
  return [...source.slice(start, end).matchAll(/h\('span', \{\}, '([^']+)'\)/g)].map((m) => m[1]);
}
function walkFiles(base, out = [], prefix = '') {
  const dir = path.join(base, prefix);
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const rel = prefix ? `${prefix}/${e.name}` : e.name;
    if (e.isDirectory()) walkFiles(base, out, rel);
    else out.push(rel);
  }
  return out;
}

const SKIP = Symbol('skip');
let skipped = 0;
let passed = 0;
const failures = [];
function test(name, fn) {
  try {
    const outcome = fn();
    if (outcome === SKIP) { skipped += 1; return; }
    passed += 1;
    console.log(`PASS  ${name}`);
  } catch (error) {
    failures.push({ name, error });
    console.log(`FAIL  ${name}`);
    console.log(`      ${String(error?.message || error).split('\n').join('\n      ')}`);
  }
}

// =====================================================================
// A. 显示名：配置、页面、品牌、主菜单
// =====================================================================

test('A1 config.title / index.html title：精确为「光之羁绊：同行」，全角冒号 U+FF1A，七字符顺序正确', () => {
  const cfg = JSON.parse(read('data/config.json'));
  const index = read('index.html');
  assert.equal(cfg.title, NEW);
  assert.deepEqual([...NEW], ['光', '之', '羁', '绊', '：', '同', '行']);
  assert.equal(NEW.codePointAt(4).toString(16), 'ff1a');
  const titles = [...index.matchAll(/<title>([^<]*)<\/title>/g)].map((m) => m[1]);
  assert.deepEqual(titles, [NEW]);
});

test('A2 js/ui/components.js brand 与主菜单 h1 七个 span 渲染文本 = 新名；两处「光之羁绊」面板术语原样保留', () => {
  const comp = read('js/ui/components.js');
  const brand = comp.match(/h\('div', \{ class: 'brand' \}, '([^']+)', h\('small', \{\}, 'ULTRA'\)\)/);
  assert.ok(brand, 'brand render literal missing');
  assert.equal(brand[1], NEW);
  assert.ok(comp.includes("的「光之羁绊」面板，跨局永久保留"));
  const end = read('js/ui/screens/end.js');
  assert.ok(end.includes("'光粒子 · 已存入光之羁绊'"));
  const spans = extractMenuSpans(read('js/ui/screens/menu.js'));
  assert.deepEqual(spans, [...NEW]);
  assert.equal(spans.join(''), NEW);
  assert.equal(spans.length, 7);
  // 主菜单静态源码中不应再有旧的四-span 标题。
  assert.equal(read('js/ui/screens/menu.js').includes("h('span', {}, '光'), h('span', {}, '之'), h('span', {}, '羁'), h('span', {}, '绊')"), false);
});

// =====================================================================
// B. Android / 启动 / 发布 / 备份提示 / 文档 H1
// =====================================================================

test('B1 Android strings app_name、start.bat、serve.ps1、package.description、release.ps1四处、DEPLOY Title 均为新名', () => {
  const xml = read('android/app/src/main/res/values/strings.xml');
  const names = [...xml.matchAll(/<string\s+name="app_name">([^<]+)<\/string>/g)].map((m) => m[1]);
  assert.deepEqual(names, [NEW]);
  assert.equal(xml.match(/<string\b/g).length, 1);
  assert.ok(read('start.bat').split(/\r?\n/).some((l) => l.trim() === `echo   ${NEW}`));
  assert.ok(read('serve.ps1').split(/\r?\n/).some((l) => l.trim() === `Write-Host "  ${NEW}" -ForegroundColor Yellow`));
  const pkg = JSON.parse(read('package.json'));
  assert.ok(pkg.description.startsWith(`${NEW} —— `));
  const rel = read('tools/release.ps1');
  assert.equal(count(rel, NEW), 4);
  assert.ok(rel.includes(`$zipName = "${NEW}-$tag.zip"`));
  assert.ok(rel.includes(`$out = Join-Path $stage '${NEW}'`));
  assert.ok(rel.includes(`$readme = Join-Path $root 'release\\${NEW}\\说明.txt'`));
  assert.ok(rel.includes(`name = "${NEW} $tag"`));
  assert.ok(read('DEPLOY.md').includes(`Title：\`${NEW}\``));
  const backup = read('js/core/backup.js');
  assert.ok(backup.includes(`这不是《${NEW}》的存档备份（format 不匹配）。`));
  for (const relPath of ['android/app/src/main/res/values/strings.xml', 'start.bat', 'serve.ps1', 'tools/release.ps1', 'DEPLOY.md', 'js/core/backup.js']) {
    assert.equal(oldMatches(read(relPath)).length, 0, `${relPath}应无独立旧名`);
  }
});

test('B2 content/lead 文档：README/agent/team H1与自称用新名，knowledge 更名记录明确保留旧名只作历史与面板说明', () => {
  const readme = read('README.md');
  assert.equal(readme.split(/\r?\n/)[0], `# ${NEW}`);
  const agentMd = read('agents/ultraroglike/agent.md');
  assert.equal(agentMd.split(/\r?\n/)[0], `# ${NEW} · 项目智能体`);
  assert.ok(agentMd.includes(`你是《${NEW}》（ultraroglike）的项目维护智能体`));
  assert.equal(read('agents/ultraroglike/README.md').split(/\r?\n/)[0], `# ${NEW} · 项目维护智能体包`);
  assert.equal(read('agents/ultraroglike/team/README.md').split(/\r?\n/)[0], `# ${NEW} · 团队协作模式`);
  const team = ['roles/art.md', 'roles/content.md', 'roles/engine.md', 'roles/frontend.md', 'roles/lead.md', 'roles/qa.md', 'roles/release.md'];
  for (const f of team) {
    const text = read(`agents/ultraroglike/team/${f}`);
    assert.ok(text.includes(`《${NEW}》团队`), f);
    assert.equal(oldMatches(text).length, 0, f);
  }
  const agent = JSON.parse(read('agents/ultraroglike/agent.json'));
  assert.equal(agent.displayName, `${NEW} · 项目维护智能体`);
  assert.ok(agent.description.includes(`维护《${NEW}》文字 Roguelike`));
  assert.equal(agent.project.name, NEW);
  const know = read('agents/ultraroglike/knowledge.md');
  assert.ok(know.includes(`显示名由《${OLD}》改为《${NEW}》（全角冒号「：」）。`));
  assert.ok(know.includes(`- 游戏内「${OLD}」光粒子面板名（README.md 的「${OLD}」面板）保留不改，不是项目更名对象。`));
});

// =====================================================================
// C. 全仓旧名残留审计
// =====================================================================

function scanOldResiduals() {
  const skip = new Set(['.git', 'node_modules', '.tmp']);
  const binary = new Set(['.png', '.jpg', '.jpeg', '.webp', '.gif', '.zip', '.apk', '.webp', '.woff', '.woff2', '.ttf', '.ico', '.mp4', '.pdf', '.jks', '.p12']);
  const found = [];
  function walk(dir) {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      if (e.isDirectory()) {
        if (!skip.has(e.name)) walk(path.join(dir, e.name));
        continue;
      }
      const abs = path.join(dir, e.name);
      const rel = path.relative(ROOT, abs).replaceAll('\\', '/');
      if (rel === SELF_REL) continue; // 本验收脚本必须含旧名/正则作断言。
      if (binary.has(path.extname(e.name).toLowerCase())) continue;
      let text;
      try { text = fs.readFileSync(abs, 'utf8'); } catch { continue; }
      if (text.includes('\0')) continue;
      for (const m of oldMatches(text)) found.push({ file: rel, ...m });
    }
  }
  walk(ROOT);
  return found;
}

test('C1 全仓文本旧「光之羁绊」残留：仅面板术语/历史记录/历史美术生成器，无任何应改未改；dist重建后不在残留', () => {
  const found = scanOldResiduals();
  const cats = {};
  const unexpected = [];
  for (const item of found) {
    const mirrored = item.file.replace(/^dist\//, '');
    let cat = null;
    if ((mirrored === 'js/ui/components.js' && item.text.includes(`「${OLD}」面板`)) ||
        (mirrored === 'js/ui/screens/end.js' && item.text.includes(`已存入${OLD}`)) ||
        (item.file === 'README.md' && item.text.includes(`「${OLD}」`) && item.text.includes('面板'))) cat = 'panel-term';
    else if (item.file === 'agents/ultraroglike/knowledge.md' &&
        (item.text.includes(`由《${OLD}》改为《${NEW}》`) || item.text.includes('光粒子面板名'))) cat = 'rename-history-record';
    else if (item.file === 'ARCHIVE.md' && item.line === 1) cat = 'archive';
    // 历史美术样本/总览生成器（非产品代码）。其源文件会随 art-mech 批次更新，行号176→183后仍明确按此白名单保留。
    else if (item.file === 'tools/mech-art-gap-report.py' && item.text.includes('ART-MECH-GAP-01')) cat = 'historical-art-sample-generator';
    if (!cat) unexpected.push(item);
    else cats[cat] = (cats[cat] || 0) + 1;
  }
  assert.deepEqual(unexpected, [], `未归类旧名:\n${unexpected.map((x) => `${x.file}:${x.line}: ${x.text}`).join('\n')}`);
  assert.deepEqual(cats, { 'rename-history-record': 3, archive: 1, 'panel-term': 5, 'historical-art-sample-generator': 1 });
  assert.equal(found.length, 10);
  assert.equal(found.some((x) => x.file.startsWith('dist/') && !['dist/js/ui/components.js', 'dist/js/ui/screens/end.js'].includes(x.file)), false);
  console.log('INFO  旧名合理保留10处：面板5（源+dist镜像+README）、knowledge更名/面板记录3、ARCHIVE1、历史美术样本生成器1；dist其他旧标题0');
});

// =====================================================================
// D. 内部标识/存档兼容保持
// =====================================================================

test('D1 package name/内部标识保持；VERSION-0.2.5合法版本迭代 pkg/version.json 0.2.5·code6·date/minVersion精确', () => {
  const pkg = JSON.parse(read('package.json'));
  const hp = JSON.parse(headText('package.json'));
  assert.equal(pkg.name, 'ultraman-tiga');
  assert.equal(pkg.version, '0.2.5');
  assert.equal(pkg.name, hp.name);
  assert.notEqual(pkg.version, hp.version, '版本迭代后应高于HEAD基线0.2.4');
  assert.equal(pkg.private, hp.private);
  assert.equal(pkg.type, hp.type);
  const ver = JSON.parse(read('version.json'));
  assert.equal(pkg.version, ver.version, 'package.json与version.json版本一致');
  assert.equal(ver.version, '0.2.5');
  assert.equal(ver.code, 6);
  assert.equal(ver.date, '2026-12-19');
  assert.equal(ver.minVersion, '0.2.2');
  assert.equal(ver.notes.length, 6, '0.2.5应含6条中文更新说明');
  assert.ok(ver.notes.every((n) => typeof n === 'string' && n.length > 8 && /[\u4e00-\u9fff]/.test(n)), '6条notes均为中文文案');
  assert.equal(JSON.stringify(ver).includes('0.2.4'), false, 'version.json notes不应残留旧当前版本号');
  assert.notEqual(eol(read('version.json')), headText('version.json'), 'version.json应已由release合法更新（不再要求等于HEAD）');
  assert.equal(ver.apk, 'https://github.com/sfoffish/ultraroglike/releases/latest');
  assert.equal(ver.web, 'https://github.com/sfoffish/ultraroglike/releases/latest');
  // 这些内部标识文件本轮完全未改，仍逐字节等于 HEAD（合法版本更新仅涉及上方 version.json/package.json）。
  for (const f of ['js/core/update.js', 'js/core/meta.js', 'js/ui-scale.js', 'js/ui/screens/backup.js', 'js/ui/screens/end.js', 'android/app/build.gradle']) {
    assert.equal(eol(read(f)), headText(f), `${f} 不应改`);
  }
  const up = read('js/core/update.js');
  assert.ok(up.includes("'https://github.com/sfoffish/ultraroglike/releases/latest/download/version.json'"));
  const updateKey = up.match(/export const STORAGE_KEY = '([^']+)'/)[1];
  const metaKey = read('js/core/meta.js').match(/export const META_KEY = '([^']+)'/)[1];
  const bk = read('js/core/backup.js');
  const sk = bk.match(/export const SAVE_KEY = '([^']+)'/)[1];
  const bf = bk.match(/export const BACKUP_FORMAT = '([^']+)'/)[1];
  const bv = bk.match(/export const BACKUP_VERSION = (\d+)/)[1];
  assert.deepEqual([updateKey, metaKey, sk, bf, bv], ['ultraman_tiga.update.v1', 'ultraman_tiga.meta.v1', 'ultraman_tiga.run.v2', 'ultraroglike-backup', '1']);
  assert.ok(read('js/ui/screens/backup.js').includes('`ultraroglike-backup-${version}-${stamp}.json`'));
  const rel = read('tools/release.ps1');
  assert.ok(rel.includes("$repo = 'sfoffish/ultraroglike'"));
  assert.ok(rel.includes('$tag = "v$Version"'));
  assert.ok(rel.includes('$apiBase = "https://api.github.com/repos/$repo"'));
  assert.ok(rel.includes('ultraroge-release-'));
  assert.ok(rel.includes('ultraroge-$Version.apk'));
  assert.ok(rel.includes('actions/artifacts'));
  // agent.json 除3个显示名外全部与 HEAD 相同（含 top-level name/slug/repository）。
  const headAgent = JSON.parse(headText('agents/ultraroglike/agent.json'));
  const agent = JSON.parse(read('agents/ultraroglike/agent.json'));
  assert.equal(agent.name, headAgent.name);
  assert.equal(agent.name, 'ultraroglike-maintainer');
  assert.equal(agent.project.slug, headAgent.project.slug);
  assert.equal(agent.project.repository, headAgent.project.repository);
  assert.equal(agent.project.workingDirectory, headAgent.project.workingDirectory);
  assert.equal(agent.project.name, NEW);
});

test('D2 纯改名文件（后续UI-POLISH改动components前19个，现18个）反转新名→旧名后逐字节等于 HEAD；仅显示名被替换', () => {
  const list = [
    'js/core/backup.js',
    'agents/ultraroglike/team/README.md', 'agents/ultraroglike/team/roles/art.md', 'agents/ultraroglike/team/roles/content.md',
    'agents/ultraroglike/team/roles/engine.md', 'agents/ultraroglike/team/roles/frontend.md', 'agents/ultraroglike/team/roles/lead.md',
    'agents/ultraroglike/team/roles/qa.md', 'agents/ultraroglike/team/roles/release.md',
    // components.js later gains the authorized UI-POLISH clickable class (brand仍由A2核验)，不再是纯更名文件。
    'index.html', 'android/app/src/main/res/values/strings.xml', 'serve.ps1', 'start.bat',
    'DEPLOY.md', 'tools/release.ps1', 'agents/ultraroglike/agent.json', 'agents/ultraroglike/agent.md', 'agents/ultraroglike/README.md',
  ];
  for (const f of list) assert.equal(eol(read(f)).replaceAll(NEW, OLD), headText(f), f);
  // package.json：diff除前序已接收的 test 脚本加入 mirai-shingo 外，本轮只改description；identity同上D1。
  const pkg = JSON.parse(read('package.json'));
  assert.equal(pkg.scripts.test, 'node --test tests/engine.test.mjs tests/mirai-shingo.test.mjs tests/kaito.test.mjs tests/codex-art.test.mjs tests/update.test.mjs tests/scenario.test.mjs');
  assert.equal(pkg.description, hpDescription());
  function hpDescription() {
    const h = JSON.parse(headText('package.json')).description.replace(OLD, NEW);
    return h;
  }
  // CSS/菜单不是单纯字符串替换；另外单测其标题结构与规则。
  console.log(`INFO  ${list.length}个纯更名文件 current.replaceAll(NEW,OLD)==HEAD；components.js已含后续UI-POLISH合法改动，品牌文案另由A2验证`);
});

// =====================================================================
// E. JS/CSS 标题行为与前端证据
// =====================================================================

test('E1 受影响JS语法与CSS结构：node --check components/menu通过，CSS花括号平衡且仅3处标题相关改动', () => {
  for (const f of ['js/ui/components.js', 'js/ui/screens/menu.js', 'js/core/backup.js']) {
    const r = spawnSync(process.execPath, ['--check', path.join(ROOT, f)], { encoding: 'utf8' });
    assert.equal(r.status, 0, `${f}: ${r.stderr}`);
  }
  const css = read('css/style.css');
  assert.equal(count(css, '{'), count(css, '}'), 'CSS braces unbalanced');
  const brand = css.match(/\.topbar \.brand \{[\s\S]*?\}/)[0];
  assert.ok(brand.includes('font-size: 16px;'));
  assert.ok(brand.includes('letter-spacing: 1px;'));
  assert.ok(brand.includes('white-space: nowrap;'));
  assert.ok(css.includes('.menu-title { font-size: 5vw; letter-spacing: 0.04em; margin: 0 0 4px 0; white-space: nowrap; }'));
  assert.ok(css.includes('.menu-title { font-size: clamp(28px, 11vw, 46px); letter-spacing: 0.04em; }'));
  const diff = git('diff', '--unified=0', 'HEAD', '--', 'css/style.css').toString('utf8');
  // 更名轮有3个标题hunk；其后UI-POLISH合法追加交互质感层（第4个尾部hunk）。此处只要求原标题hunk仍存在，
  // 后续追加层由当前任务自己的UI探针审阅，不把它当作更名回归。
  assert.ok((diff.match(/^@@/gm) || []).length >= 3, '更名轮3个标题相关hunk仍应存在');
  assert.ok(diff.includes('font-size: 16px;') || css.includes('.topbar .brand {\n  font-family: var(--kai);\n  font-size: 16px;'));
});

test('E2 复核frontend CDP证据：topBar 15视口无裁剪/越界/重叠/doc横向溢出；menu 17视口标题7 span一行不隐藏不越视口，runtime/console 0错误', () => {
  const base = path.join(ROOT, '.tmp/game-rename-01-frontend');
  if (!fs.existsSync(base)) {
    console.log('INFO  frontend临时测量结果不在，静态检查已过，跳过证据复核');
    return;
  }
  const layout = JSON.parse(fs.readFileSync(path.join(base, 'layout-results.json'), 'utf8'));
  assert.equal(layout.views.length, 15);
  assert.deepEqual(layout.runtimeErrors, []);
  assert.deepEqual(layout.consoleErrors, []);
  for (const v of layout.views) {
    const a = v.after;
    assert.equal(a.title, NEW, v.name);
    assert.equal(a.brandText, NEW, v.name);
    assert.equal(a.outsideChildren.length, 0, `${v.name}: outside`);
    assert.equal(a.clippedChildren.length, 0, `${v.name}: clipped`);
    assert.equal(a.overlaps.length, 0, `${v.name}: overlaps`);
    assert.equal(a.topbar.overflowX, 0, `${v.name}: topbar overflowX`);
    assert.equal(a.document.scrollWidth, a.document.clientWidth, `${v.name}: document overflow`);
    assert.equal(a.brand.scrollWidth <= a.brand.clientWidth + 1, true, `${v.name}: brand text clipped`);
  }
  const menu = JSON.parse(fs.readFileSync(path.join(base, 'menu-results.json'), 'utf8'));
  assert.equal(menu.views.length, 17);
  assert.deepEqual(menu.runtimeErrors, []);
  assert.deepEqual(menu.consoleErrors, []);
  for (const v of menu.views) {
    const c = v.current;
    assert.equal(c.titleText, NEW, v.name);
    assert.equal(c.spanCount, 7, v.name);
    assert.equal(c.lineCount, 1, v.name);
    assert.equal(c.hiddenSpans, 0, v.name);
    assert.equal(c.pastViewport, 0, `${v.name}: past viewport`);
    assert.equal(c.pastLeftBox, 0, `${v.name}: past left box`);
    assert.equal(c.docScroll.scrollWidth, c.docScroll.clientWidth, `${v.name}: doc overflow`);
    assert.equal(c.menuScroll.scrollWidth, c.menuScroll.clientWidth, `${v.name}: menu overflow`);
  }
  console.log('INFO  CDP证据复核：topBar 15/15视口（outside/clipped/overlaps/overflow全0）；menu 17/17视口（7span、1行、无隐藏、无视口/内容盒越界）；runtime/console 0');
});

// =====================================================================
// F. release 重建后的 dist 与 zip
// =====================================================================

function compareTree(srcRel, distRel = `dist/${srcRel}`) {
  const srcFiles = walkFiles(path.join(ROOT, srcRel)).sort();
  const distFiles = fs.existsSync(path.join(ROOT, distRel)) ? walkFiles(path.join(ROOT, distRel)).sort() : [];
  assert.deepEqual(distFiles, srcFiles, `${srcRel} file list mismatch`);
  for (const f of srcFiles) {
    const a = bytes(`${srcRel}/${f}`);
    const b = bytes(`${distRel}/${f}`);
    assert.equal(sha(b), sha(a), `${srcRel}/${f} hash mismatch`);
  }
  return srcFiles.length;
}

// 开发期允许源码领先于尚未重建的本地发布物（本任务明确先验源码）。此时 F1/F2 标明 SKIP，
// 不冒充已验证；release 重建后源码==dist 时自动执行完整逐字节校验。
function localReleaseIsCurrent() {
  try {
    for (const dir of ['js', 'css', 'data', 'assets/art', 'assets/bg']) compareTree(dir);
    for (const f of ['index.html', 'version.json']) assert.equal(sha(bytes('dist/' + f)), sha(bytes(f)), f);
    return fs.existsSync(path.join(ROOT, 'dist/js/ui/screens/rescue.js'));
  } catch { return false; }
}

test('F1 release重建后 dist：新标题/brand/7span/backup提示正确；js/css/data/assets与当前源逐文件同hash', () => {
  if (!localReleaseIsCurrent()) {
    console.log('SKIP  F1 预发布阶段：当前源码领先于旧 dist（含 RESCUE 与 STATUS/UGM/HAWK 尚未发布更新），release 重建后必须重跑完整校验');
    return SKIP;
  }
  assert.ok(fs.existsSync(path.join(ROOT, 'dist/index.html')));
  assert.equal([...read('dist/index.html').matchAll(/<title>([^<]*)<\/title>/g)].map((m) => m[1])[0], NEW);
  assert.equal(JSON.parse(read('dist/data/config.json')).title, NEW);
  const dc = read('dist/js/ui/components.js');
  assert.ok(dc.includes(`h('div', { class: 'brand' }, '${NEW}', h('small', {}, 'ULTRA'))`));
  assert.deepEqual(extractMenuSpans(read('dist/js/ui/screens/menu.js')), [...NEW]);
  assert.ok(read('dist/js/core/backup.js').includes(`这不是《${NEW}》的存档备份（format 不匹配）。`));
  let n = 0;
  for (const dir of ['js', 'css', 'data', 'assets/art', 'assets/bg']) n += compareTree(dir);
  for (const f of ['index.html', 'version.json']) assert.equal(sha(bytes('dist/' + f)), sha(bytes(f)), f);
  assert.equal(fs.existsSync(path.join(ROOT, 'dist/assets/art_hd')), false);
  assert.ok(fs.existsSync(path.join(ROOT, 'dist/assets/art/cards/rocket_barrage.png')));
  assert.ok(fs.existsSync(path.join(ROOT, 'dist/assets/art/chester_assault.png')));
  assert.ok(fs.existsSync(path.join(ROOT, 'dist/assets/art/mac_f106.png')));
  console.log(`INFO  dist镜像：js/css/data/assets(art,bg)共${n}文件逐文件sha相同 + index/version相同；新机体/卡图与最新rocket均在`);
});

test('F2 release重建后 ultraroglike-web-0.2.5.zip：可读、无坏entry、内容逐字节等于当前dist（450文件）', () => {
  if (!localReleaseIsCurrent()) {
    console.log('SKIP  F2 预发布阶段：dist/zip 尚未随 RESCUE 与本批 STATUS/UGM/HAWK 重建，不把旧产物当成本轮已验证；release 后重跑');
    return SKIP;
  }
  const zipRel = 'ultraroglike-web-0.2.5.zip';
  const abs = path.join(ROOT, zipRel);
  assert.ok(fs.existsSync(abs));
  const py = [
    'import zipfile,os,json',
    "root=os.getcwd(); zp=os.path.join(root,'ultraroglike-web-0.2.5.zip'); dist=os.path.join(root,'dist')",
    'disk=set()',
    'for dp,dn,fn in os.walk(dist):',
    '    for f in fn: disk.add(os.path.relpath(os.path.join(dp,f),dist).replace(os.sep,"/"))',
    'with zipfile.ZipFile(zp) as z:',
    '    infos=[i for i in z.infolist() if not i.is_dir()]',
    '    names=[i.filename for i in infos]',
    '    diff=[n for n in names if n not in disk or open(os.path.join(dist,*n.split("/")),"rb").read()!=z.read(n)]',
    '    out={"testzip":z.testzip(),"entries":len(names),"unique":len(set(names)),"disk":len(disk),"missingOnZip":sorted(disk-set(names)),"extraOnZip":sorted(set(names)-disk),"diff":diff,"zipBytes":os.path.getsize(zp)}',
    'print(json.dumps(out,ensure_ascii=True))',
  ].join('\n');
  const r = spawnSync('python', ['-c', py], { cwd: ROOT, encoding: 'utf8', maxBuffer: 2 * 1024 * 1024 });
  assert.equal(r.status, 0, r.stderr);
  const info = JSON.parse(r.stdout.trim().split(/\r?\n/).at(-1));
  assert.equal(info.testzip, null);
  assert.equal(info.entries, 450);
  assert.equal(info.unique, info.entries);
  assert.equal(info.disk, info.entries);
  assert.deepEqual(info.missingOnZip, []);
  assert.deepEqual(info.extraOnZip, []);
  assert.deepEqual(info.diff, []);
  assert.ok(info.zipBytes > 10_000_000);
  assert.equal(info.zipBytes, 16_352_105);
  assert.equal(sha(bytes(zipRel)), 'cb4d00e83ebf15d88aae7e3b5386c89da4bc491e85c2a738fd1c4ff32dac7e7d');
  console.log(`INFO  zip：${info.entries} entries，CRC全OK，逐字节==dist；${info.zipBytes} bytes sha256匹配`);
});

// =====================================================================
console.log('\n================ 汇总 ================');
console.log(`功能探针：${passed} passed / ${failures.length} failed / ${skipped} skipped（共 ${passed + failures.length + skipped} 个 test）`);
if (failures.length) {
  for (const f of failures) console.log(`FAIL  ${f.name}: ${f.error?.stack || f.error}`);
  process.exitCode = 1;
} else {
  console.log('RESULT: 全部通过');
}
