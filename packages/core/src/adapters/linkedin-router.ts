import type { Page } from "playwright";
import type { ApplicationPolicy, RouteOutcome } from "../types/index.js";
import { clickTextLike, pageText } from "../browser/dom-actions.js";

export interface LinkedInRouteDecision {
  routeOutcome: RouteOutcome;
  routeInfo: string;
  notes: string[];
  shouldReroute: boolean;
}

export async function routeLinkedInListing(
  page: Page,
  policy?: ApplicationPolicy
): Promise<LinkedInRouteDecision> {
  const body = await pageText(page);
  const beforeUrl = page.url();

  if (/no longer accepting applications|job is closed|position has been filled/.test(body)) {
    return {
      routeOutcome: "closed",
      routeInfo: "linkedin:closed",
      notes: ["LinkedIn listing is closed"],
      shouldReroute: false
    };
  }

  if (/application submitted|you applied on|applied \d/.test(body)) {
    return {
      routeOutcome: "already_applied",
      routeInfo: "linkedin:already-applied",
      notes: ["LinkedIn indicates this job was already applied to"],
      shouldReroute: false
    };
  }

  if (await clickTextLike(page, /easy apply/i)) {
    await page.waitForTimeout(1200);
    return {
      routeOutcome: "easy_apply",
      routeInfo: "linkedin:easy-apply",
      notes: ["Opened LinkedIn Easy Apply modal"],
      shouldReroute: false
    };
  }

  if (
    await clickTextLike(
      page,
      /apply on company site|continue applying|continue to application|off linkedin/i
    )
  ) {
    await page.waitForTimeout(1500);
    const afterUrl = page.url();
    if (afterUrl === beforeUrl || /linkedin\.com/i.test(afterUrl)) {
      return {
        routeOutcome: "unknown",
        routeInfo: "linkedin:external-unverified",
        notes: ["External apply CTA was present but redirect could not be verified"],
        shouldReroute: false
      };
    }
    return {
      routeOutcome: "external_apply",
      routeInfo: "linkedin:external-apply",
      notes: [
        policy?.allowExternalRedirect
          ? "Followed LinkedIn external apply route"
          : "External apply route detected"
      ],
      shouldReroute: Boolean(policy?.allowExternalRedirect)
    };
  }

  return {
    routeOutcome: "unknown",
    routeInfo: "linkedin:unknown",
    notes: ["Could not classify LinkedIn listing"],
    shouldReroute: false
  };
}
