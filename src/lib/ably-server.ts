import { createHttpClient, type PubSubHttpClient } from "@ably/pubsub-server";

let _httpClient: PubSubHttpClient | null = null;

function getAblyHttp(): PubSubHttpClient | null {
  const apiKey = process.env.ABLY_API_KEY;
  if (!apiKey) return null;
  if (!_httpClient) {
    _httpClient = createHttpClient({ key: apiKey });
  }
  return _httpClient;
}

/**
 * Publishes a realtime broadcast event from server routes via Ably HTTP client.
 * No-ops gracefully if ABLY_API_KEY is not configured yet.
 */
export async function publishAblyEvent(
  channelName: string,
  eventName: string,
  data: Record<string, unknown> = {}
): Promise<void> {
  try {
    const client = getAblyHttp();
    if (!client) return;
    await client.channels.get(channelName).publish(eventName, data);
  } catch (err) {
    console.error(`Ably publish error [${channelName}/${eventName}]:`, err);
  }
}
