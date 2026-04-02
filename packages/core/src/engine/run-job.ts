import path from "node:path";
import {
  type FieldDecision,
  type JobManifest,
  type RunResult
} from "../types/index.js";
import { loadLocalConfigBundle } from "../config/load-config.js";
import { openBrowserSession } from "../browser/browser-session.js";
import { selectResumeProfile } from "../intelligence/resume-selector.js";
import { buildSubmitDecision } from "../intelligence/submit-guard.js";
import { resolveAdapter } from "../adapters/registry.js";
import { writeAuditArtifacts } from "./audit.js";
import { appendRunResult, updateQueueState } from "../io/run-state.js";

export interface RunJobOptions {
  configDir?: string;
  keepBrowserOpen?: boolean;
}

export async function runJob(
  manifest: JobManifest,
  options: RunJobOptions = {}
): Promise<RunResult> {
  const startedAt = new Date().toISOString();
  const config = await loadLocalConfigBundle(options.configDir);
  const { browser, context } = await openBrowserSession(config.runtimeConfig);
  const page = await context.newPage();
  const url = manifest.applyUrl || manifest.jobUrl;
  const selectedResumeProfile = selectResumeProfile(manifest, config.resumeProfiles);
  const runId = buildRunId(manifest.id);
  const notes: string[] = [];
  let finalUrl = url;
  let failureReason: string | undefined;
  let stopReason: string | undefined;
  let fieldDecisions: FieldDecision[] = [];
  let routeOutcome: RunResult["routeOutcome"] = "unknown";
  let adapter = resolveAdapter(
    manifest.applyUrl || manifest.jobUrl,
    String(manifest.applicationPlatform || manifest.sourcePlatform)
  );

  try {
    await page.goto(url, { waitUntil: "domcontentloaded" });
    const ctx = {
      manifest,
      config,
      selectedResumeProfile,
      fieldDecisions,
      notes
    };

    const prepared = await adapter.prepare(page, ctx);
    notes.push(...prepared.notes);
    finalUrl = prepared.page.url();
    routeOutcome = prepared.routeOutcome;
    stopReason = prepared.stopReason;
    if (prepared.status) {
      return await finalize(prepared.status, prepared.routeInfo, [], undefined, prepared.routeOutcome);
    }

    if (prepared.routeOutcome === "direct_workday" && adapter.id !== "workday") {
      adapter = resolveAdapter(prepared.page.url(), "workday");
      notes.push(`Rerouted into adapter ${adapter.id}`);
    }

    const stage = await adapter.detectStage(prepared.page, ctx);
    notes.push(...stage.notes);
    const hasVerificationWall = stage.stage === "verification_barrier";
    if (hasVerificationWall) {
      failureReason = "Verification wall detected";
      stopReason = "verification_wall";
      return await finalize("human_required", prepared.routeInfo, [], undefined, routeOutcome);
    }
    if (stage.stage === "auth_barrier") {
      failureReason = "Authentication barrier detected";
      stopReason = "auth_barrier";
      return await finalize("human_required", prepared.routeInfo, [], undefined, routeOutcome);
    }

    const fillResult = await adapter.fill(prepared.page, ctx);
    notes.push(...fillResult.notes);
    fieldDecisions = fillResult.decisions;
    ctx.fieldDecisions = fieldDecisions;

    const stageAfterFill = await adapter.detectStage(prepared.page, ctx);
    notes.push(...stageAfterFill.notes);

    const submitDecision = buildSubmitDecision(
      ctx,
      stageAfterFill,
      false,
      fillResult.unresolved
    );
    if (!submitDecision.allowed) {
      failureReason = submitDecision.reason;
      stopReason = fillResult.reviewRequired ? "review_required_after_fill" : "submit_guard_blocked";
      return await finalize("review_required", prepared.routeInfo, submitDecision.checks, submitDecision, routeOutcome);
    }

    const submitResult = await adapter.submit(prepared.page, ctx);
    notes.push(...submitResult.notes);
    const postStage = await adapter.detectStage(prepared.page, ctx);
    notes.push(...postStage.notes);

    if (submitResult.status !== "submitted" && postStage.stage !== "submitted") {
      failureReason = "Submit action did not reach a confirmed submitted state";
      stopReason = "submit_unverified";
      return await finalize(
        submitResult.status === "human_required" ? "human_required" : "review_required",
        prepared.routeInfo,
        submitDecision.checks,
        submitDecision,
        routeOutcome
      );
    }

    return await finalize("submitted", prepared.routeInfo, submitDecision.checks, submitDecision, routeOutcome);
  } catch (error) {
    failureReason = String((error as Error).message || error);
    stopReason = "exception";
    return await finalize("failed", adapter.id, [], {
      allowed: false,
      reason: failureReason,
      checks: ["exception"],
      adapterVerified: false,
      stageVerified: false
    }, routeOutcome);
  } finally {
    if (!options.keepBrowserOpen) {
      await page.close().catch(() => {});
      await browser.close().catch(() => {});
    }
  }

  async function finalize(
    status: RunResult["status"],
    routeInfo: string,
    checks: string[],
    submitDecision = {
      allowed: status === "submitted",
      reason: status === "submitted" ? "Submitted" : failureReason || "Review required",
      checks,
      adapterVerified: status === "submitted",
      stageVerified: status === "submitted"
    },
    resolvedRouteOutcome = routeOutcome
  ): Promise<RunResult> {
    finalUrl = page.url();
    const audit = await adapter.extractAudit(page, {
      manifest,
      config,
      selectedResumeProfile,
      fieldDecisions,
      notes
    });
    const artifacts = await writeAuditArtifacts(
      config.runtimeConfig.runtime.artifactsDir,
      runId,
      page,
      audit,
      {
        status,
        adapter: adapter.id,
        routeInfo,
        fieldDecisions
      } as Partial<RunResult>
    );
    const result: RunResult = {
      runId,
      jobId: manifest.id,
      url,
      finalUrl,
      status,
      adapter: adapter.id,
      routeInfo,
      routeOutcome: resolvedRouteOutcome,
      selectedResumeProfileId: selectedResumeProfile.id,
      artifactPaths: artifacts.map((item) => item.path),
      fieldDecisions,
      submitDecision,
      failureReason,
      stopReason,
      notes,
      startedAt,
      finishedAt: new Date().toISOString()
    };
    await appendRunResult(config.runtimeConfig.runtime.runsDir, result);
    await updateQueueState(config.runtimeConfig.runtime.runsDir, manifest, result);
    return result;
  }
}

function buildRunId(jobId: string): string {
  const slug = jobId.replace(/[^a-zA-Z0-9_-]+/g, "-");
  return `${slug}-${Date.now()}`;
}
