/**
 * Optional SMS and WhatsApp integration through an approved provider (e.g., Twilio).
 * Gracefully reports unconfigured state if credentials are absent.
 */
export async function sendTwilioMessage(params: {
  channel: "sms" | "whatsapp";
  to: string;
  body: string;
}): Promise<{ ok: boolean; error?: string }> {
  const sid = process.env.TWILIO_ACCOUNT_SID;
  const token = process.env.TWILIO_AUTH_TOKEN;
  const from =
    params.channel === "whatsapp"
      ? process.env.TWILIO_WHATSAPP_FROM
      : process.env.TWILIO_SMS_FROM;

  if (!sid || !token || !from) {
    return {
      ok: false,
      error: `${params.channel.toUpperCase()} provider credentials are not configured.`,
    };
  }

  try {
    const toFormatted =
      params.channel === "whatsapp" && !params.to.startsWith("whatsapp:")
        ? `whatsapp:${params.to}`
        : params.to;
    const fromFormatted =
      params.channel === "whatsapp" && !from.startsWith("whatsapp:")
        ? `whatsapp:${from}`
        : from;

    const endpoint = `https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(sid)}/Messages.json`;
    const authHeader = Buffer.from(`${sid}:${token}`).toString("base64");

    const form = new URLSearchParams({
      To: toFormatted,
      From: fromFormatted,
      Body: params.body,
    });

    const response = await fetch(endpoint, {
      method: "POST",
      headers: {
        Authorization: `Basic ${authHeader}`,
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: form.toString(),
    });

    if (!response.ok) {
      const errorText = await response.text();
      return { ok: false, error: `Twilio HTTP ${response.status}: ${errorText}` };
    }

    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Messaging provider request failed",
    };
  }
}
