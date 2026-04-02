import type { Locator, Page } from "playwright";
import { detectField } from "../intelligence/field-detector.js";
import { classifyField } from "../intelligence/field-classifier.js";
import { resolveAnswer } from "../intelligence/answer-engine.js";
import { lookupHumanConfirmedAnswer } from "../intelligence/human-confirmed-memory.js";
import { fillLocator, normalizeText, textNear, visible } from "../browser/dom-actions.js";
import { selectDropdownValue } from "../browser/dropdown-engine.js";
import { type AdapterContext, type FieldDecision, type FillResult } from "../types/index.js";

export async function fillPageFields(page: Page, ctx: AdapterContext): Promise<FillResult> {
  const decisions: FieldDecision[] = [];
  const notes: string[] = [];
  const unresolved: string[] = [];
  let reviewRequired = false;

  notes.push(...(await fillFileInputs(page, ctx)));
  const textResult = await fillTextInputs(page, ctx, decisions);
  notes.push(...textResult.notes);
  unresolved.push(...textResult.unresolved);
  reviewRequired ||= textResult.reviewRequired;
  const selectResult = await fillSelects(page, ctx, decisions);
  notes.push(...selectResult.notes);
  unresolved.push(...selectResult.unresolved);
  reviewRequired ||= selectResult.reviewRequired;
  const choiceResult = await fillChoices(page, ctx, decisions);
  notes.push(...choiceResult.notes);
  unresolved.push(...choiceResult.unresolved);
  reviewRequired ||= choiceResult.reviewRequired;

  return { notes, decisions, unresolved, reviewRequired };
}

async function fillFileInputs(page: Page, ctx: AdapterContext): Promise<string[]> {
  const notes: string[] = [];
  const inputs = page.locator('input[type="file"]');
  const count = await inputs.count().catch(() => 0);
  for (let index = 0; index < count; index += 1) {
    const input = inputs.nth(index);
    if (!(await visible(input))) continue;
    const signature = await textNear(input, "file upload");
    const normalized = normalizeText(signature);
    if (/cover letter/.test(normalized) && ctx.selectedResumeProfile.coverLetterPath) {
      await input.setInputFiles(ctx.selectedResumeProfile.coverLetterPath).catch(() => {});
      notes.push("Uploaded cover letter");
      continue;
    }
    if (/resume|cv/.test(normalized)) {
      await input.setInputFiles(ctx.selectedResumeProfile.resumePath).catch(() => {});
      notes.push(`Uploaded resume ${ctx.selectedResumeProfile.id}`);
    }
  }
  return notes;
}

async function fillTextInputs(
  page: Page,
  ctx: AdapterContext,
  decisions: FieldDecision[]
): Promise<{ notes: string[]; unresolved: string[]; reviewRequired: boolean }> {
  const notes: string[] = [];
  const unresolved: string[] = [];
  let reviewRequired = false;
  const locator = page.locator("input:not([type='file']):not([type='checkbox']):not([type='radio']), textarea");
  const count = await locator.count().catch(() => 0);
  for (let index = 0; index < count; index += 1) {
    const input = locator.nth(index);
    if (!(await visible(input))) continue;
    const detection = await detectField(input);
    const signature = detection.labelText || (await textNear(input));
    const field = classifyField(signature, detection);
    const answer =
      (await lookupHumanConfirmedAnswer(
        ctx.config.runtimeConfig.runtime.humanMemoryPath,
        String(ctx.manifest.sourcePlatform),
        ctx.manifest.countryCode,
        field
      )) || resolveAnswer(field, ctx);
    if (!answer?.value) {
      if (field.risk !== "low") {
        unresolved.push(signature || field.normalizedSignature);
        reviewRequired = true;
      }
      continue;
    }
    const filled = await fillLocator(input, answer.value);
    if (!filled) {
      unresolved.push(signature || field.normalizedSignature);
      reviewRequired ||= field.risk !== "low";
      continue;
    }
    decisions.push({
      field: signature,
      semantic: field.semantic,
      risk: field.risk,
      valuePreview: preview(answer.value),
      answerSource: answer.source,
      confidence: answer.confidence,
      reviewRequired: answer.source === "agent_assist"
    });
    notes.push(`Filled ${signature || field.semantic}`);
  }
  return { notes, unresolved, reviewRequired };
}

async function fillSelects(
  page: Page,
  ctx: AdapterContext,
  decisions: FieldDecision[]
): Promise<{ notes: string[]; unresolved: string[]; reviewRequired: boolean }> {
  const notes: string[] = [];
  const unresolved: string[] = [];
  let reviewRequired = false;
  const locator = page.locator("select, [role='combobox'], button[aria-haspopup='listbox']");
  const count = await locator.count().catch(() => 0);
  for (let index = 0; index < count; index += 1) {
    const input = locator.nth(index);
    if (!(await visible(input))) continue;
    const detection = await detectField(input, "dropdown");
    const signature = detection.labelText || (await textNear(input, "dropdown"));
    const field = classifyField(signature, detection);
    const answer =
      (await lookupHumanConfirmedAnswer(
        ctx.config.runtimeConfig.runtime.humanMemoryPath,
        String(ctx.manifest.sourcePlatform),
        ctx.manifest.countryCode,
        field
      )) || resolveAnswer(field, ctx);
    if (!answer?.value) {
      if (field.risk !== "low") {
        unresolved.push(signature || field.normalizedSignature);
        reviewRequired = true;
      }
      continue;
    }
    const selected = await selectDropdownValue(page, input, answer.value);
    if (!selected.success) {
      unresolved.push(signature || field.normalizedSignature);
      reviewRequired ||= field.risk !== "low";
      continue;
    }
    decisions.push({
      field: signature,
      semantic: field.semantic,
      risk: field.risk,
      valuePreview: preview(answer.value),
      answerSource: answer.source,
      confidence: answer.confidence,
      reviewRequired:
        answer.source === "agent_assist" || !selected.postSelectionValidation
    });
    notes.push(
      `Selected ${signature || field.semantic} -> ${selected.matchedOptionLabel || answer.value}`
    );
  }
  return { notes, unresolved, reviewRequired };
}

async function fillChoices(
  page: Page,
  ctx: AdapterContext,
  decisions: FieldDecision[]
): Promise<{ notes: string[]; unresolved: string[]; reviewRequired: boolean }> {
  const notes: string[] = [];
  const unresolved: string[] = [];
  let reviewRequired = false;
  const groups = page.locator("fieldset");
  const count = await groups.count().catch(() => 0);
  for (let index = 0; index < count; index += 1) {
    const group = groups.nth(index);
    if (!(await visible(group))) continue;
    const signature = normalizeText((await group.innerText().catch(() => "")) || "");
    if (!signature) continue;
    const field = classifyField(signature, {
      controlType: "radio",
      labelText: signature,
      nearbyTextFingerprint: signature
    });
    const answer = resolveAnswer(field, ctx);
    if (!answer?.value) {
      if (field.risk !== "low") {
        unresolved.push(signature || field.normalizedSignature);
        reviewRequired = true;
      }
      continue;
    }
    const chosen = await chooseOptionByText(group, answer.value);
    if (!chosen) {
      unresolved.push(signature || field.normalizedSignature);
      reviewRequired ||= field.risk !== "low";
      continue;
    }
    decisions.push({
      field: signature,
      semantic: field.semantic,
      risk: field.risk,
      valuePreview: preview(answer.value),
      answerSource: answer.source,
      confidence: answer.confidence,
      reviewRequired: answer.source === "agent_assist"
    });
    notes.push(`Chose ${answer.value} for ${signature}`);
  }
  return { notes, unresolved, reviewRequired };
}

async function chooseOptionByText(root: Locator, desired: string): Promise<boolean> {
  const options = root.locator("label, button, [role='radio'], [role='option']");
  const count = await options.count().catch(() => 0);
  for (let index = 0; index < count; index += 1) {
    const option = options.nth(index);
    if (!(await visible(option))) continue;
    const text = normalizeText((await option.innerText().catch(() => "")) || "");
    if (!text) continue;
    if (text === normalizeText(desired) || text.includes(normalizeText(desired))) {
      await option.click().catch(() => {});
      return true;
    }
  }
  return false;
}

function preview(value: string): string {
  return value.length <= 30 ? value : `${value.slice(0, 27)}...`;
}
