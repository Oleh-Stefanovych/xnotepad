import { app, session, systemSettings } from '@mobrowser/api';
import type { Attachment } from './attachments';

const OS = { darwin: 'macos', win32: 'windows', linux: 'linux' } as const;
const ARCH = { x64: 'x64', arm64: 'arm64' } as const;

/** The app version, system and runtime sent with every message. */
function systemInfo() {
  return {
    version: app.version,
    system: {
      os: OS[process.platform as keyof typeof OS],
      arch: ARCH[process.arch as keyof typeof ARCH],
      locale: systemSettings.languageCode,
    },
    runtime: { chromium: /Chrome\/([\d.]+)/.exec(session.userAgent)?.[1] },
  };
}

// Where this app's feedback goes. The key identifies the app and is not a secret.
const FEEDBACK_URL = 'https://ingest.stage.appdrover.com/v1';
const FEEDBACK_KEY = 'c8bd41c4b3878d9e4a9231d1f2ccf4f3';

export type FeedbackCategory = 'bug' | 'feature' | 'question' | 'other';

export interface Feedback {
  /** Up to 5,000 characters. */
  text: string;
  category?: FeedbackCategory;
  /** Only what the user typed in the optional email field. */
  email?: string;
  /** The app's own fields as text values, up to 20. */
  data?: Record<string, string>;
  /** Files to attach, in the order they are uploaded. */
  attachments?: Attachment[];
}

export interface FeedbackOutcome {
  /** True when the text was saved. */
  accepted: boolean;
  /** True when the text was saved but some files could not be attached. */
  filesFailed: boolean;
}

/** One upload target from Drover. */
interface UploadTarget {
  uploadUrl: string;
  headers: Record<string, string>;
}

// Attempts per file: the first try plus two retries.
const UPLOAD_ATTEMPTS = 3;
const UPLOAD_TIMEOUT_MS = 2 * 60 * 1000;

/** Sends one feedback message to Drover, then uploads its files. */
export async function sendFeedback({ text, category, email, data, attachments = [] }: Feedback): Promise<FeedbackOutcome> {
  const notSent = { accepted: false, filesFailed: false };
  try {
    const response = await fetch(FEEDBACK_URL, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        type: 'feedback',
        key: FEEDBACK_KEY,
        ...(await systemInfo()),
        text,
        category,
        email: email || undefined,
        data,
        // Omitted when there are no files.
        ...(attachments.length > 0 && {
          attachments: attachments.map(({ name, type, data }) => ({ name, size: data.byteLength, type })),
        }),
      }),
    });
    if (response.status !== 202) return notSent;
    if (attachments.length === 0) return { accepted: true, filesFailed: false };

    // Drover answers with one upload target per file, in the same order,
    // or "rejected" when it cannot store the files. The text is saved either way.
    const body = await response.json().catch(() => undefined);
    const targets: unknown = body?.attachments;
    if (!Array.isArray(targets) || targets.length !== attachments.length) {
      return { accepted: true, filesFailed: true };
    }
    let allUploaded = true;
    for (const [index, attachment] of attachments.entries()) {
      allUploaded = (await upload(targets[index] as UploadTarget, attachment.data)) && allUploaded;
    }
    return { accepted: true, filesFailed: !allUploaded };
  } catch {
    return notSent;
  }
}

/** Uploads one file, retrying a failure a few times; true when it was stored. */
async function upload(target: UploadTarget | undefined, data: Uint8Array<ArrayBuffer>): Promise<boolean> {
  if (!target?.uploadUrl) return false;
  for (let attempt = 0; attempt < UPLOAD_ATTEMPTS; attempt++) {
    try {
      // The headers are part of the signature, so they are sent exactly as given.
      const response = await fetch(target.uploadUrl, {
        method: 'PUT',
        headers: target.headers,
        body: data,
        signal: AbortSignal.timeout(UPLOAD_TIMEOUT_MS),
      });
      if (response.ok) return true;
    } catch {
      // Network error or timeout: try again below.
    }
  }
  return false;
}
