import { chromium, type Browser, type BrowserContext } from "playwright";
import { type RuntimeConfig } from "../types/index.js";

export interface BrowserSession {
  browser: Browser;
  context: BrowserContext;
}

export async function openBrowserSession(
  runtimeConfig: RuntimeConfig
): Promise<BrowserSession> {
  if (runtimeConfig.browser.mode === "cdp" && runtimeConfig.browser.cdpUrl) {
    const browser = await chromium.connectOverCDP(runtimeConfig.browser.cdpUrl);
    const context = browser.contexts()[0] || (await browser.newContext());
    context.setDefaultNavigationTimeout(runtimeConfig.runtime.navigationTimeoutMs);
    context.setDefaultTimeout(runtimeConfig.runtime.actionTimeoutMs);
    return { browser, context };
  }

  const browser = await chromium.launch({
    headless: runtimeConfig.browser.launchOptions?.headless ?? false
  });
  const context = await browser.newContext();
  context.setDefaultNavigationTimeout(runtimeConfig.runtime.navigationTimeoutMs);
  context.setDefaultTimeout(runtimeConfig.runtime.actionTimeoutMs);
  return { browser, context };
}
