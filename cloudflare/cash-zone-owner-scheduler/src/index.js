import { signSchedulerPayload } from "./signature.js";
const SCHEDULER_PATH = "/functions/v1/owner-agent-scheduler";
const SCHEDULER_HOST = "gsybqmxspsuvtypmhtwr.supabase.co";
export default {
  async scheduled(controller, env) {
    const endpoint = env.SCHEDULER_ENDPOINT;
    const secret = env.SCHEDULER_SHARED_SECRET;
    if (!endpoint || !secret || new TextEncoder().encode(secret).length < 32) {
      console.error("CASH ZONE scheduler is not configured; no request was sent.");
      return;
    }
    let endpointUrl;
    try {
      endpointUrl = new URL(endpoint);
      if (endpointUrl.protocol !== "https:" || endpointUrl.hostname !== SCHEDULER_HOST || endpointUrl.port || endpointUrl.pathname !== SCHEDULER_PATH || endpointUrl.search || endpointUrl.hash || endpointUrl.username || endpointUrl.password) throw new Error("SCHEDULER_ENDPOINT_INVALID");
    } catch {
      console.error("CASH ZONE scheduler endpoint is invalid; no request was sent.");
      return;
    }
    const timestamp = String(Date.now());
    const requestId = crypto.randomUUID();
    const body = JSON.stringify({ invocation_id: requestId, scheduled_at: new Date(controller.scheduledTime).toISOString(), cron: controller.cron });
    const signature = await signSchedulerPayload(secret, timestamp, requestId, body);
    try {
      const response = await fetch(endpointUrl.toString(), {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-CZ-Scheduler-Timestamp": timestamp, "X-CZ-Scheduler-Id": requestId, "X-CZ-Scheduler-Signature": signature },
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
      console.error("CASH ZONE scheduled request failed; the next tick can recover expired task leases.", { error: error instanceof Error ? error.name : "unknown", requestId });
    }
  },
  async fetch() { return new Response("Not found", { status: 404 }); }
};
