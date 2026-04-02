import type { Page } from "playwright";
import {
  type AdapterContext,
  type AdapterFingerprint,
  type AuditSnapshot,
  type FillResult,
  type JobAdapter,
  type RouteResult,
  type StageResult,
  type SubmitResult
} from "../types/index.js";
import { pageText } from "../browser/dom-actions.js";
import { fillPageFields } from "../engine/form-fill.js";

export class GenericFallbackAdapter implements JobAdapter {
  id = "generic_fallback" as const;

  canHandle(): boolean {
    return true;
  }

  async prepare(page: Page): Promise<RouteResult> {
    return {
      page,
      routeInfo: "generic:fallback",
      routeOutcome: "generic_review",
      notes: ["Unsupported site routed to generic fallback"]
    };
  }

  async detectStage(page: Page): Promise<StageResult> {
    const body = await pageText(page);
    return {
      stage: /captcha|verification code|sms code|check your email/.test(body)
        ? "verification_barrier"
        : /sign in|create account|log in/.test(body)
          ? "auth_barrier"
          : /review|submit application|apply now/.test(body)
            ? "review"
            : /application|resume|experience|education/.test(body)
              ? "form"
              : "unknown",
      notes: ["Generic fallback stage estimate"],
      fingerprint: buildGenericFingerprint(body, page.url())
    };
  }

  async fill(page: Page, ctx: AdapterContext): Promise<FillResult> {
    const result = await fillPageFields(page, ctx);
    result.reviewRequired = true;
    result.notes.push("Generic fallback never auto-submits; review handoff required");
    return result;
  }

  async submit(): Promise<SubmitResult> {
    return {
      status: "review_required",
      notes: ["Generic fallback does not auto-submit"]
    };
  }

  async extractAudit(page: Page): Promise<AuditSnapshot> {
    const body = await pageText(page);
    return {
      title: await page.title().catch(() => "Generic application"),
      url: page.url(),
      bodyPreview: body.slice(0, 4000),
      redactedBodyPreview: body.slice(0, 4000)
    };
  }
}

function buildGenericFingerprint(body: string, url: string): AdapterFingerprint {
  return {
    confidence: Number(
      (
        Number(Boolean(url)) * 0.25 +
        Number(/apply|application|resume|cv/.test(body)) * 0.25 +
        Number(/submit|review/.test(body)) * 0.25 +
        Number(/experience|education/.test(body)) * 0.25
      ).toFixed(2)
    ),
    urlPatternMatched: Boolean(url),
    selectorPatternMatched: /apply|submit|review/.test(body),
    stageMarkerMatched: /application|experience|education|resume/.test(body),
    submitPatternMatched: /submit|review/.test(body)
  };
}
