import type { Page } from "playwright";
import { clickTextLike, pageText } from "../browser/dom-actions.js";
import { fillPageFields } from "../engine/form-fill.js";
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

export class WorkdayAdapter implements JobAdapter {
  id = "workday" as const;

  canHandle(input: { url: string; manifest: AdapterContext["manifest"] }): boolean {
    return (
      /workdayjobs\.com|myworkdayjobs\.com/i.test(input.url) ||
      String(input.manifest.applicationPlatform) === "workday" ||
      String(input.manifest.sourcePlatform) === "workday"
    );
  }

  async prepare(page: Page): Promise<RouteResult> {
    return {
      page,
      routeInfo: "workday:entry",
      routeOutcome: "direct_workday",
      notes: ["Entered Workday application flow"]
    };
  }

  async detectStage(page: Page): Promise<StageResult> {
    const body = await pageText(page);
    return {
      stage: detectWorkdayStage(body),
      notes: ["Workday stage markers parsed from page body"],
      fingerprint: buildWorkdayFingerprint(body, page.url())
    };
  }

  async fill(page: Page, ctx: AdapterContext): Promise<FillResult> {
    const result = await fillPageFields(page, ctx);
    for (let step = 0; step < (ctx.manifest.applicationPolicy?.maxSteps || 10); step += 1) {
      const stage = detectWorkdayStage(await pageText(page));
      if (stage === "review" || stage === "submitted" || stage === "auth_barrier") {
        break;
      }
      const advanced =
        (await clickTextLike(page, /continue|next|save and continue|review/i)) ||
        (await clickTextLike(page, /save/i));
      if (!advanced) break;
      await page.waitForTimeout(1000);
      result.notes.push("Advanced Workday to next step");
    }
    if (result.unresolved.length) {
      result.reviewRequired = true;
    }
    return result;
  }

  async submit(page: Page): Promise<SubmitResult> {
    const clicked = await clickTextLike(
      page,
      /submit|submit application|review and submit/i
    );
    if (clicked) {
      await page.waitForTimeout(1800);
      return { status: "submitted", notes: ["Clicked Workday submit control"] };
    }
    return {
      status: "review_required",
      notes: ["Workday submit control was not confidently located"]
    };
  }

  async extractAudit(page: Page): Promise<AuditSnapshot> {
    const body = await pageText(page);
    return {
      title: await page.title().catch(() => "Workday"),
      url: page.url(),
      bodyPreview: body.slice(0, 4000),
      redactedBodyPreview: redactBody(body).slice(0, 4000)
    };
  }
}

function detectWorkdayStage(body: string): StageResult["stage"] {
  if (/captcha|verification code|check your email|sms code/.test(body)) {
    return "verification_barrier";
  }
  if (/sign in|create account|password|forgot password/.test(body)) {
    return "auth_barrier";
  }
  if (/application submitted|thank you for applying|your application has been submitted/.test(body)) {
    return "submitted";
  }
  if (/review and submit|review your application|submit application/.test(body)) {
    return "review";
  }
  if (/my information|experience|education|voluntary disclosures|application questions|resume\/cv/.test(body)) {
    return "form";
  }
  return "unknown";
}

function buildWorkdayFingerprint(body: string, url: string): AdapterFingerprint {
  return {
    confidence: Number(
      (
        Number(/workdayjobs\.com|myworkdayjobs\.com/.test(url)) * 0.25 +
        Number(/my information|experience|education|review and submit/.test(body)) * 0.25 +
        Number(/candidate\/job/.test(url) || /apply/.test(url)) * 0.25 +
        Number(/submit application|save and continue|review/.test(body)) * 0.25
      ).toFixed(2)
    ),
    urlPatternMatched: /workdayjobs\.com|myworkdayjobs\.com/.test(url),
    selectorPatternMatched: /save and continue|review and submit|submit application/.test(body),
    stageMarkerMatched: /my information|experience|education|review and submit/.test(body),
    submitPatternMatched: /submit application|review and submit/.test(body)
  };
}

function redactBody(body: string): string {
  return body
    .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, "[redacted-email]")
    .replace(/\b\d{3}[-.\s]?\d{3}[-.\s]?\d{4}\b/g, "[redacted-phone]");
}
