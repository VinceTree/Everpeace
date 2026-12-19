import { execFile } from "node:child_process";
import { homedir } from "node:os";
import { isAbsolute, join } from "node:path";
import { promisify } from "node:util";
import type { UiLanguage } from "../localization/language.js";
import { uiText } from "../localization/messages.js";
import { windowsFolderPicker } from "./windows-folder-picker.js";

export type DirectoryPicker = (title: string, signal: AbortSignal, language?: UiLanguage) => Promise<string | null>;

const run = promisify(execFile);
const windowsPickerLoader = '[Console]::InputEncoding=[Text.UTF8Encoding]::new($false); & ([ScriptBlock]::Create([Console]::In.ReadToEnd()))';
const pickerLabels = [
  "heading", "locations", "open", "cancel", "back", "forward", "up", "search", "address", "go", "name", "modified", "type", "size",
  "folder", "file", "empty", "limited", "unavailable", "folderOnly", "home", "desktop", "documents", "pictures",
] as const;

export const pickNativeWorkspace: DirectoryPicker = async (title, signal, language) => {
  const config = { cwd: homedir(), signal, maxBuffer: 16_384, windowsHide: true };
  if (process.platform === "win32") {
    const systemRoot = process.env.SystemRoot;
    if (!systemRoot || !isAbsolute(systemRoot)) throw new Error("Windows directory picker is unavailable");
    const executable = join(systemRoot, "System32", "WindowsPowerShell", "v1.0", "powershell.exe");
    const labels = Object.fromEntries(pickerLabels.map(key => [key, uiText(`web.folderPicker.${key}`, {}, language)]));
    const picker = run(executable, [
      "-NoLogo", "-NoProfile", "-NonInteractive", "-STA", "-EncodedCommand",
      Buffer.from(windowsPickerLoader, "utf16le").toString("base64"),
    ], { ...config, env: { ...process.env, EVERPEACE_FOLDER_PICKER_LABELS: JSON.stringify({ ...labels, title }) } });
    picker.child.stdin?.on("error", () => {});
    picker.child.stdin?.end(windowsFolderPicker, "utf8");
    const { stdout } = await picker;
    return stdout.replace(/[\r\n]+$/u, "") || null;
  }
  if (process.platform === "darwin") {
    const { stdout } = await run("/usr/bin/osascript", [
      "-e", "on run argv",
      "-e", "try",
      "-e", "return POSIX path of (choose folder with prompt (item 1 of argv))",
      "-e", "on error number -128",
      "-e", 'return ""',
      "-e", "end try",
      "-e", "end run", title,
    ], config);
    return stdout.replace(/[\r\n]+$/u, "") || null;
  }
  if (process.platform === "linux") {
    for (const [command, args] of [
      ["/usr/bin/zenity", ["--file-selection", "--directory", "--title", title]],
      ["/usr/bin/kdialog", ["--getexistingdirectory", homedir(), "--title", title]],
    ] as const) {
      try {
        const { stdout } = await run(command, [...args], config);
        return stdout.replace(/[\r\n]+$/u, "") || null;
      } catch (error) {
        const code = (error as { code?: string | number }).code;
        if (code === 1 && !signal.aborted) return null;
        if (code !== "ENOENT") throw error;
      }
    }
  }
  throw new Error("Native directory picker is unavailable");
};
