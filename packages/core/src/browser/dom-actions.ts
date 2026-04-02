import type { Locator, Page } from "playwright";

export function normalizeText(value: string): string {
  return value.toLowerCase().replace(/\s+/g, " ").trim();
}

export async function pageText(page: Page): Promise<string> {
  return normalizeText(await page.locator("body").innerText().catch(() => ""));
}

export async function visible(locator: Locator): Promise<boolean> {
  return locator.isVisible().catch(() => false);
}

export async function fillLocator(locator: Locator, value: string): Promise<boolean> {
  try {
    await locator.scrollIntoViewIfNeeded().catch(() => {});
    await locator.fill(value);
    return true;
  } catch {
    return false;
  }
}

export async function clickTextLike(
  page: Page,
  matcher: RegExp,
  selectors = "button, a, [role='button']"
): Promise<boolean> {
  const locator = page.locator(selectors);
  const count = await locator.count().catch(() => 0);
  for (let index = 0; index < count; index += 1) {
    const candidate = locator.nth(index);
    if (!(await visible(candidate))) continue;
    const text = normalizeText(
      ((await candidate.innerText().catch(() => "")) ||
        (await candidate.getAttribute("aria-label").catch(() => "")) ||
        "")
    );
    if (matcher.test(text)) {
      await candidate.click().catch(() => {});
      return true;
    }
  }
  return false;
}

export async function textNear(
  locator: Locator,
  fallback = ""
): Promise<string> {
  const aria = (await locator.getAttribute("aria-label").catch(() => "")) || "";
  const placeholder = (await locator.getAttribute("placeholder").catch(() => "")) || "";
  const name = (await locator.getAttribute("name").catch(() => "")) || "";
  const id = (await locator.getAttribute("id").catch(() => "")) || "";
  const text = (await locator.evaluate((node) => {
    const label =
      node instanceof HTMLElement && node.id
        ? document.querySelector(`label[for="${node.id}"]`)
        : null;
    const wrapper = node.closest("label, fieldset, form, [data-automation-id]");
    return [label?.textContent || "", wrapper?.textContent || ""].join(" ");
  }).catch(() => "")) as string;
  return normalizeText([aria, placeholder, name, id, text, fallback].join(" "));
}
