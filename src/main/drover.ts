// The main process build inlines package.json, so release builds carry the "drover" object.
import pkg from '../../package.json';

export const settings = (pkg as { drover?: DroverSettings }).drover;

type DroverSettings = { ingestUrl: string; key: string; version: string; os: string; arch: string };

/** Sends one feedback message to Drover. */
export async function sendFeedback(
  settings: DroverSettings | undefined,
  text: string,
): Promise<'sent' | 'not-enabled' | 'failed'> {
  // Development builds have no settings: only release builds made by Drover do.
  if (!settings) return 'failed';
  try {
    const response = await fetch(`${settings.ingestUrl}/v1`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        type: 'feedback',
        key: settings.key,
        version: settings.version,
        os: settings.os,
        arch: settings.arch,
        data: { text },
      }),
    });
    if (response.status === 202) return 'sent';
    // Feedback is off for this app, or its plan doesn't include it.
    if (response.status === 403 || response.status === 404) return 'not-enabled';
    return 'failed';
  } catch {
    return 'failed';
  }
}
