import type { Locator, Page } from "playwright";
import { normalizeText, visible } from "./dom-actions.js";
import type { DropdownSelectionResult } from "../types/index.js";

export function scoreOptionMatch(source: string, desired: string): number {
  const left = normalizeText(source);
  const right = normalizeText(desired);
  if (!left || !right) return 0;
  if (left === right) return 100;
  if (matchesSynonym(left, right)) return 90;
  if (left.includes(right) || right.includes(left)) return 75;
  const leftTokens = new Set(left.split(" "));
  const rightTokens = right.split(" ");
  const overlap = rightTokens.filter((token) => leftTokens.has(token)).length;
  return overlap * 10;
}

export async function selectDropdownValue(
  page: Page,
  locator: Locator,
  desired: string
): Promise<DropdownSelectionResult> {
  const tag = await locator.evaluate((node) => node.tagName.toLowerCase()).catch(() => "");
  if (tag === "select") {
    const options = await locator
      .locator("option")
      .evaluateAll((nodes) =>
        nodes.map((node) => ({
          label: (node.textContent || "").trim(),
          value: (node as HTMLOptionElement).value || ""
        }))
      )
      .catch(() => []);
    const matched = pickBestOption(options, desired);
    if (!matched) {
      return failedDropdown(desired);
    }
    await locator
      .selectOption(matched.value ? { value: matched.value } : { label: matched.label })
      .catch(() => {});
    const current =
      normalizeText(await locator.inputValue().catch(() => "")) ||
      normalizeText(await locator.locator("option:checked").innerText().catch(() => ""));
    return {
      success: current.includes(normalizeText(matched.label)) || current.includes(normalizeText(desired)),
      targetAnswer: desired,
      matchedOptionLabel: matched.label,
      matchedOptionValue: matched.value,
      matchMethod: matched.method,
      postSelectionValidation:
        current.includes(normalizeText(matched.label)) || current.includes(normalizeText(desired))
    };
  }

  const role = ((await locator.getAttribute("role").catch(() => "")) || "").toLowerCase();
  if (role === "combobox") {
    await locator.click().catch(() => {});
    await locator.fill(desired).catch(() => {});
    return clickBestVisibleOption(page, locator, desired);
  }

  await locator.click().catch(() => {});
  return clickBestVisibleOption(page, locator, desired);
}

async function clickBestVisibleOption(
  page: Page,
  locator: Locator,
  desired: string
): Promise<DropdownSelectionResult> {
  const options = page.locator(
    '[role="option"], [role="menuitem"], li, button, div[aria-selected], div[role="button"]'
  );
  const count = await options.count().catch(() => 0);
  let bestIndex = -1;
  let bestScore = 0;
  let bestLabel = "";
  for (let index = 0; index < Math.min(count, 200); index += 1) {
    const option = options.nth(index);
    if (!(await visible(option))) continue;
    const text = (await option.innerText().catch(() => "")) || "";
    const score = scoreOptionMatch(text, desired);
    if (score > bestScore) {
      bestScore = score;
      bestIndex = index;
      bestLabel = text.trim();
    }
  }

  if (bestIndex === -1) return failedDropdown(desired);
  await options.nth(bestIndex).click().catch(() => {});
  const matchedValue =
    (await options.nth(bestIndex).getAttribute("data-value").catch(() => "")) ||
    (await options.nth(bestIndex).getAttribute("value").catch(() => "")) ||
    undefined;
  const postSelectionValidation = await readbackMatches(locator, desired, bestLabel);
  return {
    success: postSelectionValidation,
    targetAnswer: desired,
    matchedOptionLabel: bestLabel,
    matchedOptionValue: matchedValue,
    matchMethod: detectMatchMethod(bestLabel, desired),
    postSelectionValidation
  };
}

function failedDropdown(targetAnswer: string): DropdownSelectionResult {
  return {
    success: false,
    targetAnswer,
    postSelectionValidation: false
  };
}

function detectMatchMethod(
  label: string,
  desired: string
): DropdownSelectionResult["matchMethod"] {
  const left = normalizeText(label);
  const right = normalizeText(desired);
  if (left === right) return "exact";
  if (matchesSynonym(left, right)) return "synonym";
  if (left.includes(right) || right.includes(left)) return "normalized";
  return "fuzzy";
}

function matchesSynonym(left: string, right: string): boolean {
  const pairs = [
    ["yes", "true"],
    ["no", "false"],
    ["canada", "ca"],
    ["united states", "us"]
  ];
  return pairs.some(
    ([a, b]) => (left === a && right === b) || (left === b && right === a)
  );
}

function pickBestOption(
  options: Array<{ label: string; value: string }>,
  desired: string
): { label: string; value: string; method: NonNullable<DropdownSelectionResult["matchMethod"]> } | null {
  let best:
    | { label: string; value: string; method: NonNullable<DropdownSelectionResult["matchMethod"]>; score: number }
    | null = null;
  for (const option of options) {
    const score = Math.max(scoreOptionMatch(option.label, desired), scoreOptionMatch(option.value, desired));
    if (!best || score > best.score) {
      best = {
        label: option.label,
        value: option.value,
        method: detectMatchMethod(option.label || option.value, desired) || "fuzzy",
        score
      };
    }
  }
  return best ? { label: best.label, value: best.value, method: best.method } : null;
}

async function readbackMatches(
  locator: Locator,
  desired: string,
  matchedLabel: string
): Promise<boolean> {
  const current =
    normalizeText(await locator.inputValue().catch(() => "")) ||
    normalizeText(await locator.innerText().catch(() => "")) ||
    normalizeText((await locator.getAttribute("aria-label").catch(() => "")) || "");
  const desiredNormalized = normalizeText(desired);
  const labelNormalized = normalizeText(matchedLabel);
  return Boolean(
    current &&
      (current.includes(desiredNormalized) ||
        current.includes(labelNormalized) ||
        matchesSynonym(current, desiredNormalized))
  );
}
