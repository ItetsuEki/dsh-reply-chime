# DSH Reply Chime

**English** · [简体中文](README.zh.md)

Reply Chime plays short sounds and can send system notifications when the main conversation finishes or a conversation needs your input. Version 0.1.1 is a Windows desktop preview for DSH 0.2.2-rc.5.

[中文版与功能说明](docs/DETAIL.md) · [安装验收清单](LOCAL-VERIFICATION.md) · [验证报告](VERIFICATION-REPORT.md)

| Light · English | Dark · 中文 |
| --- | --- |
| ![Light settings preview](docs/screenshots/settings-light.png) | ![Dark settings preview](docs/screenshots/settings-dark.png) |

The screenshots render the plugin with DSH’s React runtime and a simulated settings service.

## Install

1. If you installed the temporary plugin, open `%USERPROFILE%\.dsh\profiles\<profile>\cordis.patch.yml`. Remove the old `reply-chime` entry whose `name` points to a local `index.js`. Remove the enclosing `insert` item only if it contains that entry alone. Save and restart DSH, or wait for the entry to unload.
2. Download `dsh-reply-chime-0.1.1.tgz` from the release page when available. For the local preview, use the file in `dist/`. If you want to verify the download, compare `Get-FileHash <path-to-tgz> -Algorithm SHA256` with its entry in `SHA256SUMS`.
3. In DSH, open **Plugins → Add plugin**, select the tarball or paste its absolute path, and select **Install → Enable now**.
4. Open **Plugins → Installed plugins → Reply chime → Configure**. Try the two preview buttons and the five presets. Select **Save changes** and verify after restarting. The volume slider saves when you release it or leave it.

For a local checkout, use the directory path in **Add plugin**. The release source archive and repository include the built `lib/client.js`. Run `npm run build` after source edits. With DSH CLI installed, you can also use:

```powershell
dsh plugin --profile <profile> add .\dsh-reply-chime-0.1.1.tgz
```

The portable installation format is `.tgz`. The `.zip` contains source. Registry installation is an optional future distribution channel. The preview uses the unscoped npm package name `dsh-reply-chime`. A publisher needs ownership of that name or a scope they control before publishing. Changing the package name also changes the DSH bundle identity.

## Behavior

| Event | Default |
| --- | --- |
| Main conversation reply completes or reaches its output limit | One completion sound and, when in the background with permission, one notification |
| An approval, question, or plan review arrives | One attention sound and, when in the background with permission, one notification |
| Streaming chunks, Stop, errors, interruptions, forks, and blocked turns | Silent |
| Background conversation completes or a subagent has an event | Silent |

You can adjust the two sounds and the two notification types separately. Volume 0 is silent. The total switch stops automatic alerts. **Restore defaults** stages the original settings so you can save or discard them. The temporary plugin had fixed sounds and no persisted preferences. Its waveforms are retained as **Classic**. The new preferences use versioned storage and can import legacy field aliases from a host form.

## Notifications and troubleshooting

- Initial permission can be granted through **Test notification**. This test deliberately bypasses the background-only condition so you can run it from the settings page. For auto alerts, minimize or switch away from DSH. Check Windows **Settings → System → Notifications** and your browser’s site settings if an alert is missing.
- Click a notification to request window focus and open the conversation. The DSH composer presents any still-pending approval or question. Completion alerts open the conversation. Check the Windows restoration behavior using the local verification checklist.
- Web Audio may require one click or key press in the document. If you hear two sounds, check whether the old absolute-path plugin is still mounted.
- Check your DSH version and whether the bundle and its component row are enabled if **Configure** is missing. If your profile is read-only, you can still preview sounds.
- Notifications use the conversation title when it passes a basic privacy check. The plugin substitutes a generic title for common path, command, and token patterns. Avoid putting sensitive information into conversation titles. The plugin does not read reply text or approval arguments for notifications. Audio, settings, and notifications add no external network requests or telemetry.

## Compatibility

| Environment | Status |
| --- | --- |
| DSH 0.2.2-rc.5 | Installed package schema and patch verified in an isolated CLI profile |
| Windows Desktop | Supported preview target. Real audio, toast display, window restore, and composer behavior require local verification |
| DSH Web | React rendering exercised in Edge with simulated DSH services. Browser notification and focus behavior require integration verification |
| macOS / Linux | Feature detection and graceful fallback are implemented. Platform behavior is unverified |

Disable the bundle to mute it immediately. To uninstall, open the bundle detail page and choose **Uninstall**. For a new local tarball, follow DSH’s uninstall/reinstall update flow and record any custom settings before uninstalling. Check the new version’s compatibility notes before updating.

MIT license. See [LICENSE](LICENSE).
