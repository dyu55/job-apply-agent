import { type AdapterContext, type StageResult, type SubmitDecisionSummary } from "../types/index.js";

export function buildSubmitDecision(
  ctx: AdapterContext,
  stage: StageResult,
  hasVerificationWall: boolean,
  unresolvedFailures: string[]
): SubmitDecisionSummary {
  const checks = [
    `stage=${stage.stage}`,
    `verificationWall=${hasVerificationWall}`,
    `unresolvedFailures=${unresolvedFailures.length}`,
    `fingerprintConfidence=${stage.fingerprint.confidence.toFixed(2)}`
  ];
  const adapterVerified = stage.fingerprint.confidence >= 0.6;
  const stageVerified =
    stage.stage === "review" ||
    (stage.stage === "form" && stage.fingerprint.submitPatternMatched) ||
    stage.stage === "easy_apply_modal";

  if (hasVerificationWall) {
    return {
      allowed: false,
      reason: "Verification wall detected",
      checks,
      adapterVerified,
      stageVerified: false
    };
  }

  if (!adapterVerified || !stageVerified) {
    return {
      allowed: false,
      reason: "Adapter could not verify a final review/submit surface",
      checks,
      adapterVerified,
      stageVerified
    };
  }

  if (unresolvedFailures.length) {
    return {
      allowed: false,
      reason: `Unresolved fill failures: ${unresolvedFailures.join(", ")}`,
      checks,
      adapterVerified,
      stageVerified
    };
  }

  if (ctx.config.runtimeConfig.runtime.submitMode !== "auto-submit") {
    return {
      allowed: false,
      reason: "Runtime is configured for review mode",
      checks,
      adapterVerified,
      stageVerified
    };
  }

  return {
    allowed: true,
    reason: "All submit guard checks passed",
    checks,
    adapterVerified,
    stageVerified
  };
}
