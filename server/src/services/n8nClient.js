import { env } from '../config/env.js';
import { logger } from '../config/logger.js';

/**
 * Send a signed JSON POST request to an n8n webhook with a short timeout so the API never stalls.
 * @param {string} url
 * @param {Record<string, any>} payload
 * @returns {Promise<{ ok: boolean, skipped?: boolean, status?: number, data?: any, error?: string }>}
 */
export async function postToN8nWebhook(url, payload) {
  if (!url) {
    return { ok: false, skipped: true, error: 'Webhook URL not configured' };
  }

  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-n8n-secret': env.N8N_WEBHOOK_SECRET,
      },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(env.N8N_TIMEOUT_MS),
    });

    if (!response.ok) {
      const text = await response.text().catch(() => '');
      logger.warn(
        { url, status: response.status, body: text.slice(0, 200) },
        'n8n webhook returned non-2xx response'
      );
      return {
        ok: false,
        status: response.status,
        error: `n8n responded with HTTP ${response.status}`,
      };
    }

    const data = await response.json().catch(() => null);
    return { ok: true, status: response.status, data };
  } catch (err) {
    logger.warn(
      { url, err: err?.message || String(err) },
      'n8n webhook unreachable; continuing with local fallback'
    );
    return {
      ok: false,
      error: err?.name === 'TimeoutError' ? 'n8n webhook timed out' : err?.message || 'Network error',
    };
  }
}

/**
 * Trigger n8n WF-1 lesson plan generation webhook and validate returned bilingual days.
 * @param {Record<string, any>} payload
 */
export async function triggerLessonGenerationWebhook(payload) {
  const result = await postToN8nWebhook(env.N8N_LESSON_WEBHOOK_URL, payload);
  if (!result.ok || !result.data || !Array.isArray(result.data.days) || result.data.days.length === 0) {
    return { ok: false, reason: result.error || 'Invalid n8n lesson payload' };
  }
  return { ok: true, data: result.data };
}

/**
 * Notify n8n WF-2 attendance pipeline asynchronously/safely without blocking API response.
 * @param {Record<string, any>} payload
 */
export async function triggerAttendanceWebhook(payload) {
  return postToN8nWebhook(env.N8N_ATTENDANCE_WEBHOOK_URL, payload);
}
