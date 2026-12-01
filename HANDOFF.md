# DSH 回复提示音 0.1.1 预览交接

包名 `dsh-reply-chime`。当前目录是源码根目录。`dist/dsh-reply-chime-0.1.1.tgz` 用于安装，`dist/dsh-reply-chime-0.1.1.zip` 是源码归档。两项 SHA-256 见同目录的 `SHA256SUMS`。测试与验证结果见 [VERIFICATION-REPORT.md](VERIFICATION-REPORT.md)。

## 你现在要做的

1. **先移除旧临时插件。** 打开 `%USERPROFILE%\.dsh\profiles\<profile>\cordis.patch.yml`，找到 `id: reply-chime`、`name` 指向旧版绝对路径的条目。删除该条目。如果对应的 `insert` 只有这一项，删除整个块。保存后等热重载，或重启 DSH。旧挂载仍在时会双响。
2. **安装。** DSH → Plugins → Add plugin，选择 `dist/dsh-reply-chime-0.1.1.tgz`，安装并启用。若已安装 0.1.0，先记下设置并从插件详情页卸载 0.1.0。
3. **配置。** 打开已安装的 Reply chime → Configure，试听音色，调音量，保存。发送测试通知并确认 Windows 权限。
4. **本机验收。** 按 [LOCAL-VERIFICATION.md](LOCAL-VERIFICATION.md) 逐项检查。尤其检查最小化后点击通知能否把 DSH 置前并打开会话。
5. **反馈结果。** 全部通过时回复「本机验收通过」。失败时附上编号和环境。先修复并重新打包，复验失败项和受影响的回归项。

```text
插件版本：
失败项（编号）：
实际表现：
截图/日志路径：
DSH 版本：
Windows 版本：
```

## 尚待本机验证

真实 Windows 通知、通知点击恢复和审批面板定位，实际听感和破音，真实 DSH 设置页的权限、保存重启和卸载，干净桌面配置的 UI 安装，以及 macOS 和 Linux 表现。自动验证的范围见验证报告。

## 验收通过后发布

在 GitHub 创建空仓库并设置 `package.json` 的仓库 URL。这个预览已有本地仓库。仅在新的无 Git 源码目录中运行 `git init -b main`。按 [RELEASING.md](RELEASING.md) 更新版本并测试、提交、打包。配置远端后再推送，使用你自己的仓库地址：

```powershell
git remote add origin https://github.com/<you>/dsh-reply-chime.git
git push -u origin main
git tag -a v1.0.0 -m "v1.0.0"
git push origin v1.0.0
```

检查 GitHub Actions 创建的 Release 草稿及其 `.tgz`、`.zip`、`SHA256SUMS`。也可以新建 Release 手动上传。发布后让另一台机器或干净配置从 Release 下载并检查一次。

## 发布后别人怎么装

- **Release 文件。** 下载对应版本的 `dsh-reply-chime-<version>.tgz`，打开 DSH → Plugins → Add plugin，选择文件并启用。
- **本地目录。** 下载或克隆源码，在同一个添加面板选择包含 `package.json` 和已构建 `lib/client.js` 的目录。
- **命令行。** 使用 `dsh plugin --profile <profile> add .\dsh-reply-chime-<version>.tgz`。将占位符换成实际配置名和版本。
