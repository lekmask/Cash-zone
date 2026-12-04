import { signSchedulerPayload } from "./signature.js";

export default {
  async scheduled(controller, env) {
    const endpoint = env.SCHEDULER_ENDPOINT;
    const secret = env.SCHEDULER_SHARED_SECRET;
    if (!endpoint || !secret || secret.length < 32) {
      console.error("CASH ZONE scheduler is not configured; no request was sent.");
      return;
    }

    const timestamp = String(Date.now());
    const requestId = crypto.randomUUID();
    const body = JSON.stringify({
      invocation_id: requestId,
      scheduled_at: new Date(controller.scheduledTime).toISOString(),
      cron: controller.cron
    });
    const signature = await signSchedulerPayload(secret, timestamp, requestId, body);

    try {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-CZ-Scheduler-Timestamp": timestamp,
          "X-CZ-Scheduler-Id": requestId,
          "X-CZ-Scheduler-Signature": signature
        },
        body,
        signal: AbortSignal.timeout(120000)
      });
      if (!response.ok) {
        const code = response.headers.get("x-cz-error-code") || "SCHEDULER_UPSTREAM_ERROR";
        console.error("CASH ZONE scheduled run did not complete.", { status: response.status, code, requestId });
        return;
      }
      console.log("CASH ZONE scheduled run accepted.", { status: response.status, requestId });
    } catch (error) {
      console.error("CASH ZONE scheduled request failed; the next tick can recover expired task leases.", {
        error: error instanceof Error ? error.name : "unknown",
        requestId
      });
    }
  },

  async fetch() {
    return new Response("Not found", { status: 404 });
  }
};
