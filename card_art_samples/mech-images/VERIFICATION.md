# ART-MECH-GAP-01 · 批量规格自检（VERIFICATION）

- 日期：2026-12-18（Asia/Shanghai）
- 范围：图鉴 64 台中缺 `art` 的 40 台机体；只交付 `assets/art/<id>.png`（另写 `assets/art_hd/<id>.png` 母版级图），不改 `data/config.json`。
- 目标规格：`375×200`、`RGB`、40 色、无透明、PNG 非空。

**结果：done 40 / blocked 0 / 合计 40。**

## 逐张检查（独立重新打开文件，不复用构建内存对象）

| # | id | 名称 | 文件存在 | 尺寸 | 模式 | 颜色数 | 非空(bytes) | sha256 | 判定 |
|---:|---|---|---|---|---|---|---:|---|---|
| 1 | `mat_jiro` | 杰罗号 | 是 | 375×200 | RGB | 40 | 56617 | `ed1678ac956f8ffcad888cfcd41f44e31ddd878e91310114cbe5395e227d2a72` | PASS |
| 2 | `mat_airo1` | 爱罗一号 | 是 | 375×200 | RGB | 40 | 45712 | `7a4b4c6ea15b6b8cc43b90362ddeb468351ecf8befccdc0b4122abb08351399e` | PASS |
| 3 | `mat_airo_space` | 宇宙爱罗号 | 是 | 375×200 | RGB | 40 | 52027 | `daf6f449e847083d18cd431ea10d17b46be068e829571b54eee3378647434898` | PASS |
| 4 | `mat_airo2` | 爱罗二号 | 是 | 375×200 | RGB | 40 | 55520 | `8435eb4cf9242cb4630c4c3138d61a10932778b94de809a526f2b61ed7b5b4f6` | PASS |
| 5 | `tac_fighter` | 防卫军战机 | 是 | 375×200 | RGB | 40 | 45227 | `f6aff1939e36f1f414c83c800c537a1bae542d40e83501c5bb27605944d0a40a` | PASS |
| 6 | `tac_airo` | TAC爱罗号 | 是 | 375×200 | RGB | 40 | 48274 | `22cb8090403ee38c49217c049b5edaebef38fe8fd4d8facf19dc0a780f2632bf` | PASS |
| 7 | `tac_space` | 宇宙号 | 是 | 375×200 | RGB | 40 | 54365 | `873e363248d3b98848a5cde1706c0b7a7c1857ccdb8efb28ef6518db88c114ef` | PASS |
| 8 | `tac_eagle` | 鹰号 | 是 | 375×200 | RGB | 40 | 51941 | `1310c781405226c41ccee0cfadcf1fb96a0064cf5599f91dd0956d25dbcd838e` | PASS |
| 9 | `zat_andromeda` | 安德罗米达 | 是 | 375×200 | RGB | 40 | 47408 | `5970bfc56cd4cc423a030ac3c878c18ec318aae79bed2baccb5108f05c50b050` | PASS |
| 10 | `zat_tsubame` | 燕子号 | 是 | 375×200 | RGB | 40 | 46775 | `abad9a434f9916d71b7460b83a87f5b46cc2403c0fa1077e405da0bb71fffe8b` | PASS |
| 11 | `zat_condor` | 神鹰号 | 是 | 375×200 | RGB | 40 | 53862 | `22bc854130f0cda59016d70e3dfbc0373912ab6b70aecde4fe08c5860aa21dc2` | PASS |
| 12 | `zat_whale` | 天鲸号 | 是 | 375×200 | RGB | 40 | 55971 | `71a5f65e65bccabdb36db931845f85c01c3a501b3668f500ba4ca4ad0ad279b1` | PASS |
| 13 | `mac_f106` | F-106战斗机 | 是 | 375×200 | RGB | 40 | 17413 | `e4f7a3e35fd38bdf0f1378778b0aef638327a7d01e2ff7917fe603b90bb996a9` | PASS |
| 14 | `mac_3` | 麦基三号 | 是 | 375×200 | RGB | 40 | 49229 | `859749ebe30ae36cb8cc5707e5d311df43930563cdd6fdbdf6c6f457acb83917` | PASS |
| 15 | `mac_2` | 麦基二号 | 是 | 375×200 | RGB | 40 | 53455 | `ef27ba6172bf3c7cdb17bfbe3fe3bd57aa67e3991e9f95f6a5a0396adae5ace7` | PASS |
| 16 | `mac_1` | 麦基一号 | 是 | 375×200 | RGB | 40 | 53827 | `c2236020e67920f6012ad4952d8b3e095ba8a2511f1a6dfac56deac1103c10bf` | PASS |
| 17 | `ugm_space7` | 太空七号 | 是 | 375×200 | RGB | 40 | 25687 | `3a439909e88f6f519bead6d172b03f134df9e0e6ed93285abab1fca70ddac96e` | PASS |
| 18 | `ugm_sky` | 空中战车 | 是 | 375×200 | RGB | 40 | 49497 | `b90421991db3a368e984d02b66d4b57d11fce6d4ad700b0974f78e5320ca57ac` | PASS |
| 19 | `ugm_silver_eagle` | 银色雄鹰 | 是 | 375×200 | RGB | 40 | 58000 | `2fef665ac8faf414585012e53f1745cccd2cf454cd3b32c894efefaab2a56491` | PASS |
| 20 | `ugm_mothership` | 宇宙妈咪号 | 是 | 375×200 | RGB | 40 | 31465 | `25122247b53aa4a8e8d0f1d89b080d73f4f856881d0b370fdbcd7c01aad16794` | PASS |
| 21 | `xig_swordfish` | 箭鱼7500 | 是 | 375×200 | RGB | 40 | 49247 | `a6c1a7d47b00f2e8da79004d8dbfb885cb5ebffea2b10e2f0fcf0306500ab1cd` | PASS |
| 22 | `xig_phoenix` | 凤凰喷气机 | 是 | 375×200 | RGB | 40 | 23686 | `dd9ca5fff0e5142a56f8cae4cc8470e3d8a3d67ab2f7eb407e472d2dd872a6dc` | PASS |
| 23 | `xig_adventure` | 冒险号 | 是 | 375×200 | RGB | 40 | 57676 | `73d5023a3d562687f8786df72b03a0bf9bef5557fb5b5ae6af3a7e5ad0928b20` | PASS |
| 24 | `xig_fighter_ex` | 希格战斗机EX | 是 | 375×200 | RGB | 40 | 65334 | `385a479e44fb7ff0acb30c8dd81f50a18b5490238076d1a3da5f6ca632daeaa3` | PASS |
| 25 | `chester_assault` | 突击型切斯特 | 是 | 375×200 | RGB | 40 | 59011 | `2715ff85315854b8bca9f9e7aa68c22f1cc0c1eede0656e8b143315295a25b06` | PASS |
| 26 | `chester_combine` | 突击型切斯特·合体 | 是 | 375×200 | RGB | 40 | 58949 | `3711618ee21c8678a8e12afb4f45cbc88d53709a333cf4733585f55a16c72690` | PASS |
| 27 | `chester_mega_cannon` | 百万加农炮切斯特 | 是 | 375×200 | RGB | 40 | 66125 | `e27dcf9bd4f5d4f96a3e374a4cd2559e7994e0d67ab44794200307dbcb350a9b` | PASS |
| 28 | `chester_hyper_strike` | 超高音速强击型切斯特 | 是 | 375×200 | RGB | 40 | 57385 | `c911768af102b79989ae53e53584fc51be623df28c471c547d0569d0064b9f35` | PASS |
| 29 | `dash_bird3` | DASH飞鸟3号 | 是 | 375×200 | RGB | 40 | 49403 | `c97e9b0eb54808ba2843e36e1d62743c0963b810ad631e43b881e92e05c7ae0c` | PASS |
| 30 | `dash_bird2` | DASH飞鸟2号 | 是 | 375×200 | RGB | 40 | 55595 | `1cdb479b5452811841b34a7ae32a59ae7bfe66575fa54518328f381996762d03` | PASS |
| 31 | `dash_bird1` | DASH飞鸟1号 | 是 | 375×200 | RGB | 40 | 56855 | `e04b57ff0c7d172976b80eca0daa381d4f0cf5b6b20e2b3c0c31d2deaba2f649` | PASS |
| 32 | `dash_mothership` | DASH母舰 | 是 | 375×200 | RGB | 40 | 53005 | `c6b30d279a991e75b8c11aba16b89aae8153a458d809a6e518885ed838664553` | PASS |
| 33 | `gan_wing` | 雁-飞翼号 | 是 | 375×200 | RGB | 40 | 45292 | `8e9e56c045e629d6dc515e6c9d0773f66021ce7122d5976aea83584aa10f7763` | PASS |
| 34 | `gan_loader` | 雁-装载号 | 是 | 375×200 | RGB | 40 | 58762 | `4af318141553cb5514821a6c289cee1f5bb8950f3271f45f66600c5b9f20b598` | PASS |
| 35 | `gan_booster` | 雁-推进号 | 是 | 375×200 | RGB | 40 | 53752 | `860af1ccc35fb418f78b104750e2648874bd91dc3d99500cb1ecf09221565607` | PASS |
| 36 | `gan_strike_phoenix` | 雁-强袭凤凰号 | 是 | 375×200 | RGB | 40 | 56809 | `3751fc4b412c24cfcd98ad39f8eebfa02f9ef9ae51fe654fc77707018ed9e0e8` | PASS |
| 37 | `sakomizu_cross` | 十字号 | 是 | 375×200 | RGB | 40 | 60713 | `72064302a4db8e44a5e98f8c57d5a32fd66ba5ebd3ef97d622e14f844ccb882f` | PASS |
| 38 | `sakomizu_phoenix` | 凤凰号 | 是 | 375×200 | RGB | 40 | 53761 | `82737676375416afe6e99abce2b739a2ee99989192ed703e1dbca42b7e8d6a8e` | PASS |
| 39 | `sakomizu_hyper_vtol` | 超光速喷气威托 | 是 | 375×200 | RGB | 40 | 54510 | `aa9a99d4b2b8032ec72b7a013e16c477f3d750c154aadd198693070033c25fa4` | PASS |
| 40 | `sakomizu_phoenix_nest` | 凤凰巢 | 是 | 375×200 | RGB | 40 | 53938 | `80bca654898702deca5fc1cd6c84dfc2917639d17d5985d0f37d58a6bc8523a7` | PASS |

- 规格 PASS：40 / 40
- FAIL：无
- 说明：颜色数用 Pillow `Image.getcolors(maxcolors=100000)` 统计，均为恰好 40 色；模式为 `RGB`，无 alpha/透明通道。
- blocked：无

## 批量文件
- 成品：`assets/art/<id>.png`（40 张，均 375×200 / RGB / 40 色）
- 附带高清母版：`assets/art_hd/<id>.png`（40 张，900×480 RGB，等比 Lanczos；不与 art 字段混用）
- 2× 总览：`batch_contact_sheet.png`（4 列 × 10 行；40 张成品，无 blocked 占位）
- 逐张对比：`compare_<id>.png`（40 张成品对比）
- 机器可读 manifest：`manifest.json`

## 自检口径
- 规格：逐张重新 `Image.open` → `.load()` → 核对尺寸/模式/颜色数/非空/无 alpha。
- 造型：逐张对照官方参考（compare_<id>.png 左列）核对涂装、编号、机翼/机首/尾部/结构；具体结论见 SOURCES.md 的逐台自检。
- 背景一致性：34 张统一使用同一组 3 张 Z-Image 空机库背景（a/b/c 轮换）+ 同一套合成/调色参数；6 张剧照/正片帧基底按同一深蓝冷调/暗角处理（xig_phoenix 为正片虫洞帧，保留官方背景）。
