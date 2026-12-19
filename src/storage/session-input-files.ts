import { createHash } from "node:crypto";
import { promises as fs } from "node:fs";
import path from "node:path";
import type { InputFileReference } from "../agent/file-attachments.js";

function assertReference(ref: InputFileReference, bytes: Uint8Array): void {
  if (!ref || !/^sha256:[a-f0-9]{64}$/u.test(ref.attachmentId) || bytes.length !== ref.bytes ||
      `sha256:${createHash("sha256").update(bytes).digest("hex")}` !== ref.attachmentId) {
    throw new Error("Session file bytes do not match their reference");
  }
}

/** Binary upload bodies live beside the Session log and never in JSONL. */
export class SessionInputFiles {
  readonly #root: string;
  constructor(sessionDirectory: string) { this.#root = path.join(sessionDirectory, "input-files"); }

  #sessionDirectory(sessionId: string): string {
    if (!/^[A-Za-z0-9_-]+$/u.test(sessionId)) throw new Error("Invalid session ID");
    return path.join(this.#root, sessionId);
  }

  #fileName(ref: InputFileReference): string {
    if (!ref || !/^sha256:[a-f0-9]{64}$/u.test(ref.attachmentId) || !Number.isSafeInteger(ref.bytes) || ref.bytes < 0 || ref.bytes > 8 * 1024 * 1024) throw new Error("Invalid session file reference");
    return `${ref.attachmentId.slice(7)}.bin`;
  }

  async #directory(directory: string, create = false): Promise<boolean> {
    if (create) await fs.mkdir(directory, { recursive: true, mode: 0o700 });
    try {
      const stat = await fs.lstat(directory);
      if (!stat.isDirectory() || stat.isSymbolicLink()) throw new Error("Session file storage must be an ordinary directory");
      return true;
    } catch (error) {
      if (!create && (error as NodeJS.ErrnoException).code === "ENOENT") return false;
      throw error;
    }
  }

  async write(sessionId: string, ref: InputFileReference, bytes: Uint8Array, signal?: AbortSignal): Promise<void> {
    assertReference(ref, bytes);
    const directory = this.#sessionDirectory(sessionId);
    await this.#directory(this.#root, true);
    await this.#directory(directory, true);
    const target = path.join(directory, this.#fileName(ref));
    if (await this.#directory(this.#root) && await this.#directory(directory)) {
      try { await this.read(sessionId, ref, signal); return; }
      catch (error) { if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error; }
    }
    signal?.throwIfAborted();
    const temporary = path.join(directory, `.file-${ref.attachmentId.slice(7)}`);
    try {
      const handle = await fs.open(temporary, "wx", 0o600);
      try { await handle.writeFile(bytes); await handle.sync(); }
      finally { await handle.close(); }
      signal?.throwIfAborted();
      await fs.rename(temporary, target);
    } finally { await fs.rm(temporary, { force: true }); }
  }

  async read(sessionId: string, ref: InputFileReference, signal?: AbortSignal): Promise<Buffer> {
    signal?.throwIfAborted();
    const directory = this.#sessionDirectory(sessionId);
    await this.#directory(this.#root);
    await this.#directory(directory);
    const target = path.join(directory, this.#fileName(ref));
    const observed = await fs.lstat(target);
    if (!observed.isFile() || observed.isSymbolicLink() || observed.nlink !== 1 || observed.size !== ref.bytes) throw new Error("Session file identity is invalid");
    const handle = await fs.open(target, "r");
    try {
      const current = await handle.stat();
      if (current.dev !== observed.dev || current.ino !== observed.ino || current.nlink !== 1 || current.size !== ref.bytes) throw new Error("Session file changed before it was read");
      const bytes = Buffer.alloc(ref.bytes);
      let offset = 0;
      while (offset < bytes.length) {
        signal?.throwIfAborted();
        const { bytesRead } = await handle.read(bytes, offset, bytes.length - offset, offset);
        if (bytesRead === 0) throw new Error("Session file changed during read");
        offset += bytesRead;
      }
      assertReference(ref, bytes);
      return bytes;
    } finally { await handle.close(); }
  }

  async stageFork(sessionId: string, directory: string, refs: readonly InputFileReference[], signal?: AbortSignal): Promise<void> {
    await this.#directory(directory, true);
    for (const ref of refs) {
      const bytes = await this.read(sessionId, ref, signal);
      const file = await fs.open(path.join(directory, this.#fileName(ref)), "wx", 0o600);
      try { await file.writeFile(bytes); await file.sync(); }
      finally { await file.close(); }
    }
  }

  async publishFork(sessionId: string, directory: string): Promise<void> {
    await this.#directory(this.#root, true);
    await fs.rename(directory, this.#sessionDirectory(sessionId));
  }

  async deleteSession(sessionId: string): Promise<void> {
    const directory = this.#sessionDirectory(sessionId);
    if (await this.#directory(this.#root) && await this.#directory(directory)) await fs.rm(directory, { recursive: true, force: true });
  }
}
