/**
 * Webhook dispatcher for lead.created events.
 * Fire-and-forget: never blocks the widget response.
 * Timeout: 10 seconds. Failures are logged to console.
 */

export interface WebhookLeadPayload {
  id: string;
  businessName: string;
  timeInBusiness: string;
  monthlyRevenue: string;
  creditRange: string;
  equipmentType: string;
  equipmentCost: number;
  approvalTier: string | null;
  rateRangeLow: number | null;
  rateRangeHigh: number | null;
  status: string;
  contactEmail: string | null;
  contactPhone: string | null;
  createdAt: string;
}

export interface WebhookPayload {
  event: 'lead.created';
  tenantId: string;
  lead: WebhookLeadPayload;
}

export function dispatchWebhook(
  webhookUrl: string | null | undefined,
  tenantId: string,
  lead: WebhookLeadPayload,
): void {
  // Skip silently if no webhook URL configured
  if (!webhookUrl || webhookUrl.trim() === '') {
    return;
  }

  const payload: WebhookPayload = {
    event: 'lead.created',
    tenantId,
    lead,
  };

  // Fire and forget — do not await
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10_000);

  fetch(webhookUrl.trim(), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
    signal: controller.signal,
  })
    .then((res) => {
      clearTimeout(timeout);
      if (!res.ok) {
        console.error(
          `[webhook] Delivery failed for tenant ${tenantId}: HTTP ${res.status} ${res.statusText}`,
        );
      } else {
        console.log(
          `[webhook] Delivered lead.created for tenant ${tenantId}, lead ${lead.id}`,
        );
      }
    })
    .catch((err) => {
      clearTimeout(timeout);
      if (err.name === 'AbortError') {
        console.error(
          `[webhook] Delivery timed out (10s) for tenant ${tenantId}, lead ${lead.id}`,
        );
      } else {
        console.error(
          `[webhook] Delivery error for tenant ${tenantId}, lead ${lead.id}:`,
          err,
        );
      }
    });
}
