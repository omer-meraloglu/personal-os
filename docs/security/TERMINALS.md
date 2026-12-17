# Desktop process boundary

The signed-in local user is the security principal. A shell has the user's normal access, including network access, login scripts, OS credentials and any authentication state loaded by those scripts. Workspace separation organizes sessions and launch directories. It does **not** restrict commands to those directories. Treat every command, pasted text and tool executable as trusted code before using it.

## Launch

Only the packaged main document can call the preload bridge. No HTTP shell endpoint exists. Renderer Node integration and arbitrary navigation are disabled. The main process validates kind, sizes, duplicate IDs, message lengths and initial directory. Home is the default. Additional roots come from the native folder picker and must match their canonical path on relaunch. Directory checks do not lock a filesystem object against a simultaneous replacement.

Only fixed shell paths or selected/discovered Claude and Codex programs are supported. Discovery checks executable files without invoking them. The two provider launchers require native confirmation with the executable and starting directory. The user can also type commands directly into a shell. A shell uses its own authentication and startup policy. The app does not extract credentials, parse prompts or query billing.

## Data

Personal OS stores workspace.json and access.json in its Application Support profile. Writes use temporary mode-0600 files and rename. Treat the contents as sensitive. This is plaintext storage for local state and grants, unsuitable for secrets. To revoke all saved directory and executable selections, quit and move access.json out of the profile. The next launch requires new selections.

Terminal input/output is transient. Scrollback holds 6,000 lines and is cleared on restart. Shell tools can independently record history. xterm handles ANSI data, with OSC 52 clipboard changes intercepted. PTY output pauses above 256 Ki characters pending renderer acknowledgement and resumes below 64 Ki. No external agent receives this stream. Sandboxed rendering alone cannot protect against a compromised trusted renderer because it must receive keystrokes and send input. Keep arbitrary extensions and remote documents out of this renderer.

## Stop and recovery

The terminal Stop action, unmount, renderer loss and quit send SIGHUP to the tracked process. A still-tracked process receives SIGKILL after 1.2 seconds. This does not guarantee termination of detached descendants or cancel a remote service job. Session IDs are ephemeral. Restored cards require explicit startup, with no replay of previous commands. Test the process adapter and state store using `node --test tests/runtime.cjs`. The test uses clean, non-login shells to avoid recording test input in shell history.
