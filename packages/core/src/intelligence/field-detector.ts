import type { Locator } from "playwright";
import type { FieldDetection } from "../types/index.js";
import { normalizeText, textNear } from "../browser/dom-actions.js";

export async function detectField(
  locator: Locator,
  fallback = ""
): Promise<FieldDetection> {
  const controlType = await detectControlType(locator);
  const labelText = await textNear(locator, fallback);
  const nearbyTextFingerprint = normalizeText(
    [labelText, await locator.innerText().catch(() => "")].join(" ")
  );
  const optionSetFingerprint = await detectOptionSetFingerprint(locator, controlType);
  const selectorHint = await locator
    .evaluate((node) => {
      const el = node as HTMLElement;
      return [el.tagName.toLowerCase(), el.id ? `#${el.id}` : "", el.getAttribute("name") || ""]
        .filter(Boolean)
        .join(":");
    })
    .catch(() => undefined);

  return {
    controlType,
    labelText,
    nearbyTextFingerprint,
    optionSetFingerprint,
    selectorHint
  };
}

async function detectControlType(locator: Locator): Promise<FieldDetection["controlType"]> {
  return locator
    .evaluate((node) => {
      const el = node as HTMLElement;
      const tag = el.tagName.toLowerCase();
      const type = (el.getAttribute("type") || "").toLowerCase();
      const role = (el.getAttribute("role") || "").toLowerCase();
      if (tag === "textarea") return "textarea";
      if (tag === "select") return "select";
      if (type === "checkbox" || role === "checkbox") return "checkbox";
      if (type === "radio" || role === "radio") return "radio";
      if (type === "file") return "file";
      if (role === "combobox") return "combobox";
      if (role === "listbox" || el.getAttribute("aria-haspopup") === "listbox") {
        return "listbox_button";
      }
      if (tag === "input") return "text";
      return "unknown";
    })
    .catch(() => "unknown");
}

async function detectOptionSetFingerprint(
  locator: Locator,
  controlType: FieldDetection["controlType"]
): Promise<string | undefined> {
  if (controlType === "select") {
    const options = await locator
      .locator("option")
      .evaluateAll((nodes) => nodes.map((node) => (node.textContent || "").trim()))
      .catch(() => []);
    return normalizeText(options.join("|")) || undefined;
  }
  return undefined;
}
