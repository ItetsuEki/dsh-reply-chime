# Decisions

- The workspace became the repository root because it contained only the task brief. The local brief is excluded from release archives. The old mounted plugin was read from its existing location. The old trail of settings was empty because that version used fixed waveforms.
- The initial compatibility range is pinned to DSH `0.2.2-rc.5`, the installed release checked during development. The bundle entry uses a new ID to avoid overriding the legacy row. Remove the old row before installing.
- The package uses prebuilt dependency-free browser code, DSH’s shared React, and the host’s declared Schemastery peer. The repository manifest currently points to the checkout. Set a real repository URL before publishing.
- Completion is restricted to the main conversation. Attention follows the old plugin’s background behavior for other top-level conversations. Subagent rows are filtered. The same accepted event gates sound and notification. Test notifications deliberately ignore focus state.
- The single package invokes the browser notification API for the preview. Verify the click path with Windows minimized and hidden. A failure to restore through the current notification path blocks release and requires a desktop companion or a supported desktop bridge.
- A failed or read-only settings form still permits preview. The volume commits on slider release, keyboard completion, or blur. Other edits are staged and lost on page exit, in line with the Plugins configuration page.
- The ZIP comes from the committed source tree and the TGZ comes from the npm allowlist. Preview filenames use `0.1.0`. The release workflow creates a draft only after a version tag is pushed.
