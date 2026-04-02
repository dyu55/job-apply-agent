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
import { routeLinkedInListing } from "./linkedin-router.js";

export class LinkedInEasyApplyAdapter implements JobAdapter {
  id = "linkedin_easy_apply" as const;

  canHandle(input: { url: string; manifest: AdapterContext["manifest"] }): boolean {
    return /linkedin\.com/i.test(input.url) || String(input.manifest.sourcePlatform) === "linkedin";
  }

  async prepare(page: Page, ctx: AdapterContext): Promise<RouteResult> {
    const decision = await routeLinkedInListing(page, ctx.manifest.applicationPolicy);
    const nextUrl = page.url();

    if (decision.routeOutcome === "closed") {
      return {
        page,
        routeInfo: decision.routeInfo,
        routeOutcome: decision.routeOutcome,
        notes: decision.notes,
        status: "failed",
        stopReason: "linkedin_closed"
      };
    }

    if (decision.routeOutcome === "already_applied") {
      return {
        page,
        routeInfo: decision.routeInfo,
        routeOutcome: decision.routeOutcome,
        notes: decision.notes,
        status: "review_required",
        stopReason: "already_applied"
      };
    }

    if (decision.routeOutcome === "external_apply" && !ctx.manifest.applicationPolicy?.allowExternalRedirect) {
      return {
        page,
        routeInfo: decision.routeInfo,
        routeOutcome: decision.routeOutcome,
        notes: [...decision.notes, "External redirect blocked by application policy"],
        status: "review_required",
        stopReason: "external_redirect_blocked"
      };
    }

    if (
      decision.routeOutcome === "external_apply" &&
      /workdayjobs\.com|myworkdayjobs\.com/i.test(nextUrl)
    ) {
      return {
        page,
        routeInfo: "linkedin:external->workday",
        routeOutcome: "direct_workday",
        notes: [...decision.notes, "Rerouted from LinkedIn listing into Workday"],
      };
    }

    if (decision.routeOutcome !== "easy_apply") {
      return {
        page,
        routeInfo: decision.routeInfo,
        routeOutcome: decision.routeOutcome,
        notes: decision.notes,
        status: "review_required",
        stopReason: "linkedin_route_unresolved"
      };
    }

    return {
      page,
      routeInfo: decision.routeInfo,
      routeOutcome: decision.routeOutcome,
      notes: decision.notes
    };
  }

  async detectStage(page: Page): Promise<StageResult> {
    const body = await pageText(page);
    return {
      stage: detectLinkedInStage(body),
      notes: [`LinkedIn stage markers parsed from page body`],
      fingerprint: buildLinkedInFingerprint(body, page.url())
    };
  }

  async fill(page: Page, ctx: AdapterContext): Promise<FillResult> {
    const result = await fillPageFields(page, ctx);
    for (let step = 0; step < (ctx.manifest.applicationPolicy?.maxSteps || 8); step += 1) {
      const body = await pageText(page);
      if (/review your application|submit application/.test(body)) {
        break;
      }
      const advanced =
        (await clickTextLike(page, /next|continue to next step|review your application/i)) ||
        (await clickTextLike(page, /review/i));
      if (!advanced) break;
      await page.waitForTimeout(1000);
      result.notes.push("Advanced LinkedIn Easy Apply to next modal step");
    }
    const bodyAfter = await pageText(page);
    if (/work authorization|sponsorship|citizenship/.test(bodyAfter) && result.unresolved.length) {
      result.reviewRequired = true;
    }
    return result;
  }

  async submit(page: Page): Promise<SubmitResult> {
    const submitClicked = await clickTextLike(
      page,
      /submit application|submit/i
    );
    if (submitClicked) {
      await page.waitForTimeout(1500);
      return { status: "submitted", notes: ["Clicked LinkedIn submit button"] };
    }
    return {
      status: "review_required",
      notes: ["LinkedIn submit button was not confidently located"]
    };
  }

  async extractAudit(page: Page): Promise<AuditSnapshot> {
    const body = await pageText(page);
    return {
      title: await page.title().catch(() => "LinkedIn"),
      url: page.url(),
      bodyPreview: body.slice(0, 4000),
      redactedBodyPreview: redactBody(body).slice(0, 4000)
    };
  }
}

function detectLinkedInStage(body: string): StageResult["stage"] {
  if (/captcha|one-time code|verification code|sms code|check your email/.test(body)) {
    return "verification_barrier";
  }
  if (/sign in|log in|join linkedin/.test(body)) {
    return "auth_barrier";
  }
  if (/application submitted|already applied|thank you/.test(body)) {
    return "submitted";
  }
  if (/review your application|submit application/.test(body)) {
    return "review";
  }
  if (/easy apply|application questions|contact info|resume/.test(body)) {
    return "easy_apply_modal";
  }
  if (/no longer accepting applications/.test(body)) {
    return "closed";
  }
  return "listing";
}

function buildLinkedInFingerprint(body: string, url: string): AdapterFingerprint {
  return {
    confidence: Number(
      (
        Number(/linkedin\.com/.test(url)) * 0.25 +
        Number(/easy apply|application submitted|review your application|apply on company site/.test(body)) * 0.25 +
        Number(/jobs\/view/.test(url)) * 0.25 +
        Number(/submit application|next|continue/.test(body)) * 0.25
      ).toFixed(2)
    ),
    urlPatternMatched: /linkedin\.com\/jobs\//.test(url),
    selectorPatternMatched: /easy apply|apply on company site/.test(body),
    stageMarkerMatched: /application submitted|review your application|easy apply/.test(body),
    submitPatternMatched: /submit application|review your application/.test(body)
  };
}

function redactBody(body: string): string {
  return body
    .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, "[redacted-email]")
    .replace(/\b\d{3}[-.\s]?\d{3}[-.\s]?\d{4}\b/g, "[redacted-phone]");
}
