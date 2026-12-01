# 验证报告

## 0.1.2 Windows 自动通知

桌面配置已启用前台通知。用户确认在 0.1.1 可以听到完成音，但未见自动通知，测试通知可以弹出。用本机 Windows 通知 API 验证旧版 89 字符的模拟标签被拒绝，新版 32 字符的模拟标签可以写入。11 项自动测试通过，覆盖长会话 ID、审批键、事件去重标识和标签长度。用户桌面实际弹框效果还需安装本版复验。

## 0.1.1 中文详情

10 项自动测试通过。用 DSH 0.2.2-rc.5 的详情读取器验证安装包中英文详情选择，并检查两份 GitHub README 的互链。用户确认 0.1.0 的测试通知可在 Windows 右下角显示。通知聚焦与自动触发仍按本机验收清单验证。

## 0.1.0 预览验证

验证环境为 Windows、Node v22.18.0、npm 10.9.3、Git 2.50.1 和 DSH 0.2.2-rc.5。旧插件仅用于读取与运行回归测试。DSH 命令使用独立的临时 `DSH_HOME`，其临时 pnpm store 放在测试配置目录内，解决沙箱中项目注册符号链接的权限错误。

## 自动验证

| 检查 | 结果 |
| --- | --- |
| 旧版 `test/reply-chime.test.mjs` | 8/8 通过 |
| `npm ci --offline --ignore-scripts` | 成功 |
| `npm run build` 和 `node --check` | 浏览器工厂和 Host 模块通过语法检查 |
| `npm test` | 10/10 通过，覆盖末尾事件、异常、重复和子会话过滤、设置迁移、音量、两类音色、权限、通知点击的调用路径和停用清理 |
| Edge 预览 | 使用 DSH 内置 React 与模拟设置、通知服务。通过 390px 横向布局、五种音色选项、保存冲突保留草稿、重试持久化、默认值预览与放弃、测试通知、中英文切换 |
| 截图 | 已检查 [浅色英文](docs/screenshots/settings-light.png) 和 [深色中文](docs/screenshots/settings-dark.png)。均为独立预览 |
| `npm pack --dry-run` 与 `npm run pack` | npm 白名单包含 Host、Client、patch、locale、icon、README 和 LICENSE。源码 ZIP 与 Git 提交配套。SHA-256 见 `dist/SHA256SUMS` |
| 隔离 DSH CLI 基础配置 | 最终 `.tgz` 离线安装成功，`--dump-config` 确认配置层，`--dump-config-schema` 读到插件字段，卸载后配置层撤下 |
| 隔离 DSH CLI Web 模板 | 最终 `.tgz` 安装、配置层检查及卸载通过。模板的整树 Schema 检查返回 1，报告四个内置 Loader carrier 错误，卸载插件后同样复现。已安装时输出包含插件字段 |

## 尚未验证

- Windows 10/11 的原生右下角通知、应用图标和权限拒绝行为，特别是点击后最小化窗口的恢复、置前、会话切换与审批面板显示。
- DSH 桌面内的真实设置页、保存后重启、键盘和系统高对比度，以及通过桌面 UI 安装、启用和卸载的完整流程。
- 实际声音、音色辨识与满音量的听感，及 Windows 权限、专注模式、安全软件的影响。
- macOS、Linux 和其他 DSH 版本。GitHub Actions 在实际远端上的执行。

点击通知的本地自动测试验证了调用窗口聚焦和会话导航的逻辑。完成通知打开会话，目前只定位到会话级别。真实窗口恢复是发布门槛。见 [Windows 本机验收](LOCAL-VERIFICATION.md)。
