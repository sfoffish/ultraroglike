# 发布与分享（网页版）

这个项目是**纯静态站点**：没有打包步骤，浏览器直接跑 `index.html` + `js/*.js`（ES Module）+ `css/style.css` + `data/*.json` + `assets/art`、`assets/bg`。
"发布"就等于把这些文件放到一个能通过 HTTP 访问的地方。

**目标场景**：免费、只在小圈子里传、朋友能把链接继续转给别人。所以：

- 链接必须**拿到就能玩**（不做密码/邮箱白名单，否则朋友没法转发）；
- 但**不公开上架、不进搜索引擎**（素材是奥特曼题材，保持低调）；
- 托管要**免费且稳定**，不因为人多而断供。

## 一键构建发布包

```powershell
node tools\build-web.mjs
```

（`tools\build-web.ps1` 是个薄封装，双击/`powershell -File` 效果相同。）

产物：

| 路径 | 用途 |
| --- | --- |
| `dist\` | 可直接拖到 Cloudflare Pages / Netlify / itch.io 的静态站点 |
| `ultraroglike-web-<版本>.zip` | 同一个目录的压缩包，正斜杠路径，跨平台解压安全 |

`dist/` 内容（约 8 MB，244 个文件）：

```
index.html
version.json                  # 版本号：缺了它 app.version 退化成 0.0.0，会误判「需要更新」
.nojekyll                     # GitHub Pages 用：跳过 Jekyll
robots.txt                    # 禁止搜索引擎抓取
_headers                      # Cloudflare Pages / Netlify 的 noindex 响应头 + 图片缓存
js/                           31 个模块
css/style.css
data/                         8 个 JSON
assets/art/                   194 张立绘
assets/bg/                    5 张背景
```

> 别用 Windows PowerShell 5.1 的 `Compress-Archive` 打这个包：它会写出反斜杠路径，Linux 侧平台解压可能出错。构建脚本用的是 `tools/mkzip.mjs`（纯 Node，无依赖）。

## 推荐：Cloudflare Pages（免费、链接可转发、不被收录）

1. 打开 dash.cloudflare.com，注册（免费），进 **Workers & Pages** → **Create** → **Pages** → **Upload assets**。
2. 项目名填 `ultra`（会变成 `ultra.pages.dev`），把 `dist\` 里的**所有文件**拖进去 → **Deploy**。
3. 拿到 `https://ultra.pages.dev`，这就是可以转发给朋友的链接。任何人打开就能玩，不需要账号。
4. 想更好记可以加自定义域名（有域名的话免费绑）；不想的话就用 `pages.dev` 子域。

免费额度对这类小游戏等于无限（静态资源不限流量、500 次部署/月）。

**更新版本**：改完代码 → `node tools\build-web.mjs` → 在 Pages 项目里 **Create new deployment** 再拖一次 `dist\`。链接不变，存档不丢。

## 绑自有域名（腾讯云 / DNSPod 注册 → Cloudflare 托管）

前提：服务器在境外（Cloudflare / 香港），**不需要 ICP 备案**；域名只需在注册商侧完成实名认证。

1. **确认域名状态**：腾讯云 → 域名注册 → 我的域名，确认实名认证已通过（`.cn` 未实名会被 `serverHold` 停止解析）。
2. **Cloudflare 添加站点**：dash.cloudflare.com → Add a site → 填域名 → Free 计划 → CF 自动扫一遍现有解析记录；记下它给的**两条 NS**（形如 `ada.ns.cloudflare.com`、`bob.ns.cloudflare.com`）。
3. **DNSPod 改 NS**：腾讯云 → 我的域名 → 点域名进详情 → **DNS 服务器** → 选「自定义 / 使用其他 DNS」→ 填那两条 CF NS → 提交。
   - 切走后 DNSPod 里的解析记录**不再生效**，DNS 由 Cloudflare 接管；原记录 CF 在添加站点时已自动导入，切完核对一下 MX / TXT（邮箱、验证）有没有漏。
4. **等生效**：`nslookup -type=ns 你的域名 223.5.5.5` 能查到 CF 的 NS 就说明注册商侧已改；Cloudflare 后台状态从 `Pending` 变 **Active**（几分钟到 24h）。
5. **绑到 Worker**：CF → Workers & Pages → 你的 Worker → Settings → **Domains & Routes** → Add → **Custom domain** → 填 `game.你的域名`（或根域名）。证书由 CF 自动签发，几十秒后可访问。
   - Pages 项目同理：Pages → Custom domains → Set up a custom domain。
6. **验证**：

```powershell
node tools\check-deploy.mjs https://game.你的域名
```

应报 `线上正常: 244 个，异常: 0 个`。

**注意**

- 换域名 = 换 `localStorage` 源，旧地址的存档不会跟过来；**定好最终地址再让朋友开始玩**。
- `*.workers.dev` 在国内常被干扰，自有域名通常更稳，但免费版仍是境外节点（国内 100–300ms）。
- 想再快：页面留 CF，把 `assets/art` 放到香港对象存储 + CDN，改 `data/*.json` 的图片前缀即可。
- Cloudflare 免费版的**自定义域名要求域名在本账号的 CF 区里**，所以必须走 NS 切换；CNAME 接入（partial setup）是付费功能。

## 备选：itch.io（像"游戏"一样分享，可 Unlisted）

1. 注册 itch.io → **Upload new project**（右上角头像菜单或 <https://itch.io/game/new>）。
2. Title：`光之羁绊：同行`；Project URL 自己起（`xxx.itch.io/ultra-bond`）。
3. **Kind of project** 选 `HTML`；上传 `ultraroglike-web-<版本>.zip`，勾选 **"This file will be played in the browser"**。
4. Embed 尺寸建议 **1280×720**（想更接近设计观感用 **1440×900**，因为界面在宽度 ≥1350 且非触屏时会自动放大到 150%）；勾选 Fullscreen button、Mobile friendly。
5. **Visibility 选 `Unlisted`**——链接谁拿到都能玩，但不出现在 itch 的浏览/搜索里。
   - 不要选 `Restricted`：那需要密码或邮箱白名单，朋友转给别人就打不开了。
6. 定价选 **No payments**（免费）。
7. 保存后拿到 `https://xxx.itch.io/xxx`，转发即可。

itch 的好处是玩家能留言、你能发更新日志；代价是页面上有 itch 的推荐位，可能带来陌生流量。

## 当面：同一 Wi-Fi（不发布也能玩）

```powershell
# 在项目根目录
python -m http.server 8060 --bind 0.0.0.0 --directory dist

# 查本机内网 IP
ipconfig | Select-String 'IPv4'
```

把 `http://<你的内网IP>:8060` 发给同一路由器下的朋友；第一次可能弹 Windows 防火墙，选"允许专用网络"。
注意自带的 `serve.py` / `serve-node.mjs` 只绑 `127.0.0.1`，别的机器访问不到，局域网分享必须带 `--bind 0.0.0.0`。

## GitHub Pages（可选，仓库现已 public）

仓库已是 public，Pages 免费可用（Settings → Pages → Source: GitHub Actions），加 `.github/workflows/pages.yml`：

```yaml
name: Deploy web build
on:
  push:
    branches: [main]
  workflow_dispatch:
permissions:
  contents: read
  pages: write
  id-token: write
concurrency:
  group: pages
  cancel-in-progress: true
jobs:
  deploy:
    runs-on: ubuntu-latest
    environment:
      name: github-pages
      url: ${{ steps.deployment.outputs.page_url }}
    steps:
      - uses: actions/checkout@v4
      - name: Build static bundle
        run: node tools/build-web.mjs
      - uses: actions/upload-pages-artifact@v3
        with:
          path: dist
      - id: deployment
        uses: actions/deploy-pages@v4
```

## 部署体检（上传完先跑这个）

```powershell
node tools\check-deploy.mjs https://你的站点.pages.dev
```

它把 `dist/` 里 244 个文件逐个探一遍，直接告诉你问题在哪：

| 输出 | 含义 | 修法 |
| --- | --- | --- |
| `线上正常: 244 个，异常: 0 个` | 部署完整 | 打不开就按 F12 看控制台 |
| `缺失（HTTP 404）242 个`，按目录列 `assets/ 199 / js/ 31 / data/ 8` | 只传了 index.html，子目录没上去 | 重新上传，确认四个目录都在根目录下 |
| `类型不符 239 个`，`.png → text/html` | 开了 SPA 回退，所有路径都返回 index.html | 把 Not found handling 改成 404 |
| `一个都连不上` | 域名抄错 / 平台还在发布 / 本机网络 | 先浏览器直接打开试试 |

## 排查：线上只显示"请用本地服务器启动"

**实测案例（2026-12-13）**：部署到 `*.workers.dev` 后打开，页面显示"请用本地服务器启动"，控制台三条红字：

```
GET /version.json                                       404
GET cdn.jsdelivr.net/gh/**/main/version.json            404
GET github.com/**/releases/latest/download/version.json CORS blocked
```

实际原因是**三个独立问题叠加**，一个都不是"需要本地服务器"：

| 现象 | 根因 | 修法 |
| --- | --- | --- |
| 页面被"请用本地服务器启动"盖住 | `index.html` 里 1.2 秒兜底太短，慢网络下数据还没读完就弹了，而且弹了就再也没人撤 | 已改为 4 秒 + 启动成功后 `__bootClear()` 自动清除 |
| `/version.json` 404 | 构建脚本漏收 `version.json`，`app.version` 退化成 0.0.0；一旦远端能取到版本，会被判成"必须更新"直接弹窗挡住游戏 | 构建脚本已包含 `version.json` |
| jsDelivr 404 / GitHub CORS | 当时仓库是 private，jsDelivr 和 Release 资产都取不到；网页版本来也不需要自己检查更新 | 网页版不再请求远端，只在打包 APK（`appassets.local`）里检查；`?update` 可强制 |

判读顺序：

1. 先跑 `node tools\check-deploy.mjs <站点地址>`：`异常: 0 个` 说明文件都在，问题在运行时而非部署。
2. 浏览器打开 `<站点地址>/js/main.js`：404 → 文件没传；返回 HTML → SPA 回退；返回 JS 源码 → 看控制台。
3. 控制台里 **网络类红字（404/CORS）不等于游戏坏了**：先看有没有 `正在与光之国建立通讯…` 之外的白屏，以及 `window.__booted` 是否为 `true`。

> 旧包（`index.html` 里还是 1.2 秒兜底、没有 `version.json`）会稳定复现这个症状，重新 `node tools\build-web.mjs` 再上传即可。

## 几个必须知道的点

- **存档按域名隔离**：进度、光粒子、解锁都存在 `localStorage`。`ultra.pages.dev`、`127.0.0.1`、itch 的嵌入页是三个独立的档，互不互通；同一个链接 + 同一个浏览器才连续。
- **换托管平台 = 换域名 = 存档归零**。想稳住就别频繁换地址；也可以在将来的版本里加"导出/导入存档"。
- **别用 `file://` 双击 index.html**：ES Module 会被浏览器拦截，必须走 HTTP。
- **"不被收录"是相对的**：`robots.txt` + `X-Robots-Tag: noindex` 能挡住正经爬虫和搜索引擎，但挡不住有人把链接贴到公开论坛。真要严格控制就得用密码访问，代价是朋友无法转发——所以这里选了前者。
- **版权**：素材是奥特曼（圆谷）题材，只在小圈子试玩没问题，但别公开投流、别做商业发布、别上架到会被推荐的商店位。
- **性能**：代码 + 数据 + 样式约 800 KB（gzip 后 200 KB 左右），立绘按需加载；Cloudflare/Netlify 自动开 brotli。
- **更新后朋友看到旧版**：`assets/` 缓存 1 天，代码和 JSON 每次会重新校验；让对方 `Ctrl+F5` 强制刷新即可。
