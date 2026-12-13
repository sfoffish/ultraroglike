// 网页端界面缩放。
//
// 需求：桌面浏览器在 100% 下就要有「浏览器 150% 缩放」的观感，不用手动放大。
//
// 做法：不改变 CSS 视口，而是把 style.css 里的所有 px 尺寸与断点按比例放大后再注入。
// 这样等价于浏览器 150% 缩放：尺寸、断点、留白同比放大，而 vw / vh / % 保持不变。
// 好处是弹字、Tooltip（js/ui/components.js、js/ui/tooltip.js 用真实坐标算位置）
// 完全不用改——页面没有 zoom，坐标系仍然是真实 CSS 像素。
//
// 调法：
//   ?scale=1      回到 100%
//   ?scale=1.25   自定义（1 ~ 2 之间，会记住）
//   ?scale=auto   清掉记忆，恢复默认（宽屏 150%，窄屏 100%）
(function () {
  var KEY = 'ultra.uiScale';
  var DEFAULT_SCALE = 1.5;
  var MIN_WIDTH = 1350; // 900（移动端断点）× 1.5
  var html = document.documentElement;

  function decideScale() {
    try {
      var param = new URLSearchParams(location.search).get('scale');
      if (param && param !== 'auto') {
        var n = parseFloat(param);
        if (n >= 1 && n <= 2) {
          localStorage.setItem(KEY, String(n));
          return n;
        }
      } else if (param === 'auto') {
        localStorage.removeItem(KEY);
      }
      var saved = parseFloat(localStorage.getItem(KEY) || '');
      if (saved >= 1 && saved <= 2) return saved;
      if (
        window.matchMedia('(min-width: ' + MIN_WIDTH + 'px)').matches &&
        window.matchMedia('(hover: hover)').matches
      ) {
        return DEFAULT_SCALE;
      }
    } catch (e) {}
    return 1;
  }

  var scale = decideScale();

  // 样式是异步注入的，先压住首帧，免得闪一下小号 UI。
  html.style.visibility = 'hidden';
  html.style.background = '#06080e';
  var shown = false;
  var settled = false;
  function show() {
    if (shown) return;
    shown = true;
    html.style.visibility = '';
  }

  function applyPlainCss() {
    if (settled) return;
    settled = true;
    var link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = 'css/style.css';
    link.onload = show;
    link.onerror = show;
    document.head.appendChild(link);
    setTimeout(show, 800);
  }

  var timer = setTimeout(applyPlainCss, 4000);

  if (!(scale > 1.001)) {
    clearTimeout(timer);
    applyPlainCss();
    return;
  }

  function scaled(css) {
    // 样式表里的相对路径（url(../assets/...)）原本相对 css/style.css；
    // 注入成 <style> 后基准变成页面地址，这里补回 css/ 前缀。
    var text = css.replace(/url\((['"]?)\.\.\//g, 'url($1css/../');
    return text.replace(/(-?\d*\.?\d+)px\b/g, function (m, num) {
      var v = Math.round(parseFloat(num) * scale * 100) / 100;
      return v + 'px';
    });
  }

  fetch('css/style.css', { cache: 'no-store' })
    .then(function (res) {
      if (!res.ok) throw new Error('style.css ' + res.status);
      return res.text();
    })
    .then(function (css) {
      if (settled) return; // 已经退回原版样式了，就不要再插一份
      settled = true;
      clearTimeout(timer);
      var style = document.createElement('style');
      style.textContent = scaled(css);
      document.head.appendChild(style);
      show();
    })
    .catch(function () {
      clearTimeout(timer);
      applyPlainCss();
    });
})();
