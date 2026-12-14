# 签名私钥（不在仓库里）

`ultraroge.jks` 和 `keystore.properties` 只留在本机，`.gitignore` 已忽略它们，历史里也已清除。

**为什么不能提交**：仓库是 public。私钥一旦公开，任何人都能签出被 Android 当成「官方更新」的
APK 装到用户手机上。删掉文件也没用——历史里的每个 commit 都还留着它。

## 本地打包

把这两个文件放回本目录即可。`android/app/build.gradle` 优先读环境变量，没有环境变量才读
`keystore.properties`：

```properties
storeFile=keystore/ultraroge.jks
storePassword=……
keyAlias=ultraroge
keyPassword=……
```

文件实际是 **PKCS#12** 格式（不是 JKS），扩展名 `.jks` 只是沿用历史。

## 拷回来之后先验指纹

`tools/check-keystore.ps1` 会比对本文档下面记录的官方指纹。这一步不能省：
`build.gradle` 只看文件在不在、密码对不对，**拿错钥匙也能一路顺利构建**，
产出的包却装不上现有版本。

```powershell
powershell -ExecutionPolicy Bypass -File tools\check-keystore.ps1              # 只校验
powershell -ExecutionPolicy Bypass -File tools\check-keystore.ps1 -EmitBase64  # 校验通过后输出 ANDROID_KEYSTORE_BASE64
```

CI 侧同理：`Verify signature` 步骤断言了同一个指纹，Secrets 里若残留旧钥会当场失败。

## CI 打包

私钥以 base64 放进 Actions Secrets，由 `.github/workflows/android.yml` 还原成文件。

生成 base64 并复制到剪贴板：

```powershell
[Convert]::ToBase64String([IO.File]::ReadAllBytes('android\keystore\ultraroge.jks')) | Set-Clipboard
```

然后到仓库 **Settings → Secrets and variables → Actions** 添加四个 secret：

| Secret | 值 |
| --- | --- |
| `ANDROID_KEYSTORE_BASE64` | 上一步的 base64（整段，别换行） |
| `ANDROID_KEYSTORE_PASSWORD` | `storePassword` |
| `ANDROID_KEY_ALIAS` | `keyAlias` |
| `ANDROID_KEY_PASSWORD` | `keyPassword` |

换签名时：生成新 keystore → 更新这四个 secret → 覆盖本目录同名文件。
注意换钥后旧版本 APK 无法覆盖安装（签名不同），需要卸载重装。

## 密钥轮换记录

| 日期 | 事件 |
| --- | --- |
| 2026-12-13 | 仓库转 public 前清理历史，`filter-repo` 抹掉旧 jks + properties。GitHub 仍保留强推后的不可达对象，故旧钥按 SHA 仍可匿名下载，判为泄露 |
| 2026-12-13 | 生成新 PKCS#12 密钥（RSA 2048，SHA256 `17:55:CC:6B:2A:89:6C:42:09:D4:94:28:15:5C:1C:46:AB:64:8E:58:30:11:05:2E:80:E0:92:7C:B5:41:FB:97`），旧钥作废并留档在本地 `.backup/compromised-keystore/` |
| 2026-12-13 | 版本升到 0.2.2 / code 3：装了旧签名 APK 的机器需卸载重装，网页版存档不受影响 |

