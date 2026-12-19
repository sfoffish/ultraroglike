// 开局立绘选择：默认迪迦，可以换成任意一位已画好的奥特曼，也可以上传自己的图片。
// 立绘右下角的英文标题跟图绑定：选谁显示谁，自己上传的就自己填。
import { h } from '../dom.js';
import { toast, setModal } from '../components.js';
import { menuHeroOptions } from '../../core/data.js';
import {
  loadMeta,
  saveMeta,
  resolveMenuHero,
  setMenuHeroPreset,
  setMenuHeroCustom,
  resetMenuHero,
  MENU_HERO_ART_MAX,
} from '../../core/meta.js';

// 依次试几档尺寸，直到压进 localStorage 允许的体积
const SHRINK_STEPS = [
  { side: 900, quality: 0.84 },
  { side: 640, quality: 0.8 },
  { side: 460, quality: 0.74 },
];

function encode(file, side, quality) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('这张图读不出来'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('这张图读不出来'));
      img.onload = () => {
        const scale = Math.min(1, side / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext('2d');
        // 透明 PNG 压成黑底，和主菜单的暗场衔接
        ctx.fillStyle = '#0b0c0f';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

async function shrink(file) {
  for (const { side, quality } of SHRINK_STEPS) {
    const art = await encode(file, side, quality);
    if (art.length < MENU_HERO_ART_MAX - 2000) return art;
  }
  throw new Error('图片还是太大，换一张小一点的吧');
}

function currentCaption(app) {
  const hero = resolveMenuHero(app.meta, app.db);
  return h(
    'div',
    { class: 'menu-hero-now' },
    h('span', {}, '当前立绘'),
    h('b', {}, hero.title),
    hero.sub ? h('em', {}, hero.sub) : null,
    h('span', { class: 'menu-hero-now-name' }, hero.isCustom ? '自己上传的图片' : hero.label || hero.name)
  );
}

function choosePreset(app, option) {
  app.meta = app.meta || loadMeta();
  setMenuHeroPreset(app.meta, option);
  saveMeta(app.meta);
  app.menuHeroDraft = null;
  app.modal = null;
  app.render();
  toast(`开局立绘 · ${option.name}`);
  return true;
}

function applyCustom(app) {
  const draft = app.menuHeroDraft;
  if (!draft || !draft.art) {
    toast('先选一张图片');
    return false;
  }
  app.meta = app.meta || loadMeta();
  if (!setMenuHeroCustom(app.meta, draft.art, draft.title, draft.sub)) {
    toast('这张图存不下，换一张小一点的吧');
    return false;
  }
  saveMeta(app.meta);
  app.menuHeroDraft = null;
  app.modal = null;
  app.render();
  toast('开局立绘已换成你的图片');
  return true;
}

function restoreDefault(app) {
  app.meta = app.meta || loadMeta();
  resetMenuHero(app.meta);
  saveMeta(app.meta);
  app.menuHeroDraft = null;
  app.modal = null;
  app.render();
  toast('开局立绘 · 迪迦奥特曼');
  return true;
}

function presetGrid(app) {
  const current = resolveMenuHero(app.meta, app.db);
  const list = menuHeroOptions(app.db);
  const grid = h('div', { class: 'menu-hero-grid' });
  for (const option of list) {
    const on = !current.isCustom && current.id === option.id;
    grid.appendChild(
      h(
        'button',
        {
          class: `menu-hero-cell${on ? ' on' : ''}`,
          'aria-pressed': on ? 'true' : 'false',
          title: `${option.name}　${option.title}${option.sub ? ' · ' + option.sub : ''}`,
          onclick: () => choosePreset(app, option),
        },
        h('img', { src: option.art, alt: '' }),
        // 两位奥特曼同框的立绘（盖亚SV&阿古茹、罗索&布鲁……）标一下，免得以为是单人
        option.duo ? h('i', { class: 'menu-hero-duo', title: '两位奥特曼同框' }, '×2') : null,
        h('b', {}, option.title),
        h('span', {}, option.label || option.name)
      )
    );
  }
  return grid;
}

function customSection(app) {
  const draft = app.menuHeroDraft || null;
  const fileInput = h('input', {
    type: 'file',
    accept: 'image/*',
    style: { display: 'none' },
    onchange: (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      shrink(file)
        .then((art) => {
          app.menuHeroDraft = {
            art,
            title: (app.menuHeroDraft && app.menuHeroDraft.title) || 'ULTRAMAN',
            sub: (app.menuHeroDraft && app.menuHeroDraft.sub) || 'CUSTOM HERO',
          };
          openMenuHeroPicker(app);
        })
        .catch((err) => toast(err.message || '这张图读不出来'));
    },
  });

  const titleInput = h('input', {
    class: 'custom-name-input',
    type: 'text',
    maxlength: '40',
    placeholder: 'ULTRAMAN',
    value: draft ? draft.title : '',
    oninput: (e) => {
      if (app.menuHeroDraft) app.menuHeroDraft.title = e.target.value;
    },
  });
  const subInput = h('input', {
    class: 'custom-name-input',
    type: 'text',
    maxlength: '40',
    placeholder: 'CUSTOM HERO',
    value: draft ? draft.sub : '',
    oninput: (e) => {
      if (app.menuHeroDraft) app.menuHeroDraft.sub = e.target.value;
    },
  });

  return h(
    'div',
    { class: 'menu-hero-custom' },
    h(
      'div',
      { class: 'menu-hero-custom-row' },
      h('button', { class: 'btn small', onclick: () => fileInput.click() }, draft ? '换一张图片' : '用自己的图片'),
      h('button', { class: 'btn small ghost', onclick: () => restoreDefault(app) }, '恢复默认（迪迦）'),
      h('span', { class: 'menu-hero-custom-note' }, '上传的图会被裁切铺满右侧，底部的英文标题由你自己写'),
      fileInput
    ),
    draft
      ? h(
          'div',
          { class: 'menu-hero-custom-edit' },
          h(
            'div',
            { class: 'menu-hero-custom-preview' },
            h('img', { src: draft.art, alt: '' }),
            h('div', { class: 'menu-hero-caption-sample' }, h('b', {}, draft.title || 'ULTRAMAN'), h('span', {}, draft.sub || 'CUSTOM HERO'))
          ),
          h(
            'div',
            { class: 'menu-hero-fields' },
            h('div', {}, h('div', { class: 'custom-label' }, '英文标题'), titleInput),
            h('div', {}, h('div', { class: 'custom-label' }, '英文副标题'), subInput)
          ),
          h(
            'div',
            { class: 'menu-hero-custom-row' },
            h('button', { class: 'btn small primary', onclick: () => applyCustom(app) }, '用这张图')
          )
        )
      : null
  );
}

export function openMenuHeroPicker(app) {
  app.meta = app.meta || loadMeta();
  // 现在用的就是自己上传的图：把它的图与英文带回编辑器，方便只改字
  if (!app.menuHeroDraft) {
    const hero = resolveMenuHero(app.meta, app.db);
    if (hero.isCustom) app.menuHeroDraft = { art: hero.art, title: hero.title, sub: hero.sub };
  }
  setModal(app, {
    title: '开局立绘',
    build: () =>
      h(
        'div',
        {},
        currentCaption(app),
        customSection(app),
        h('div', { class: 'menu-hero-grid-label' }, '换成模板里的奥特曼'),
        presetGrid(app)
      ),
  });
}
