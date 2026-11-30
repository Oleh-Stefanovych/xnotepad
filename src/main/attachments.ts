import { app, BrowserWindow } from '@mobrowser/api';
import { randomUUID } from 'node:crypto';
import { readFile, stat } from 'node:fs/promises';
import { basename, extname } from 'node:path';
import { PickedFile } from './gen/feedback';

// Keep in sync with the limits in src/renderer/feedback.ts.
export const MAX_FILES = 10;
export const MAX_FILE_BYTES = 20 * 1024 * 1024;
const MAX_NAME_LENGTH = 255;

const MIME_TYPES: Record<string, string> = {
  '.txt': 'text/plain',
  '.log': 'text/plain',
  '.md': 'text/markdown',
  '.csv': 'text/csv',
  '.json': 'application/json',
  '.html': 'text/html',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.pdf': 'application/pdf',
  '.zip': 'application/zip',
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
  '.mp4': 'video/mp4',
  '.mov': 'video/quicktime',
};

/** A picked file, read and ready to upload. */
export interface Attachment {
  name: string;
  type: string;
  data: Uint8Array<ArrayBuffer>;
}

// Files the user picked, by ID. The renderer only ever sends these IDs back,
// so it cannot make the app read an arbitrary path.
const picked = new Map<string, { name: string; path: string }>();

function fileName(path: string): string {
  return basename(path).slice(0, MAX_NAME_LENGTH);
}

/** Shows the file picker and returns the chosen files; their paths stay in the app. */
export async function pickFiles(win: BrowserWindow): Promise<PickedFile[]> {
  const result = await app.showOpenDialog({
    parentWindow: win,
    title: 'Attach files',
    selectionPolicy: 'files',
    features: { allowMultiple: true },
  });
  if (result.canceled) return [];
  const files: PickedFile[] = [];
  for (const path of result.paths) {
    try {
      const { size } = await stat(path);
      const id = randomUUID();
      const name = fileName(path);
      picked.set(id, { name, path });
      files.push({ id, name, size });
    } catch {
      // Skip a file that cannot be read; the user will see it missing from the list.
    }
  }
  return files;
}

/**
 * Reads the picked files for sending. Returns the reason to refuse, in the
 * user's words, when a file is unavailable, unreadable or over the limits.
 */
export async function readAttachments(ids: readonly string[]): Promise<Attachment[] | string> {
  if (ids.length > MAX_FILES) return `You can attach up to ${MAX_FILES} files. Remove some to continue.`;
  const attachments: Attachment[] = [];
  for (const id of ids) {
    const file = picked.get(id);
    if (!file) return 'A file is no longer available. Remove it and attach it again.';
    let data: Uint8Array<ArrayBuffer>;
    try {
      // readFile allocates its own buffer, so the cast only narrows the type for fetch.
      data = (await readFile(file.path)) as Uint8Array<ArrayBuffer>;
    } catch {
      return `Couldn’t read “${file.name}”.`;
    }
    if (data.byteLength > MAX_FILE_BYTES) return `“${file.name}” is larger than 20 MB. Remove it to continue.`;
    attachments.push({ name: file.name, type: mimeType(file.name), data });
  }
  return attachments;
}

/** Forgets files once their feedback was sent. */
export function forgetAttachments(ids: readonly string[]) {
  for (const id of ids) picked.delete(id);
}

function mimeType(name: string): string {
  return MIME_TYPES[extname(name).toLowerCase()] ?? 'application/octet-stream';
}
