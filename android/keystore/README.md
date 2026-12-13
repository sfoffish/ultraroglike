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
