import { app, session, systemSettings } from '@mobrowser/api';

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
}

/** Sends one feedback message to Drover; true when it was accepted. */
export async function sendFeedback({ text, category, email, data }: Feedback): Promise<boolean> {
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
      }),
    });
    return response.status === 202;
  } catch {
    return false;
  }
}
