import { type JobAdapter } from "../types/index.js";
import { LinkedInEasyApplyAdapter } from "./linkedin-easy-apply.js";
import { WorkdayAdapter } from "./workday.js";
import { GenericFallbackAdapter } from "./generic-fallback.js";

export function createAdapterRegistry(): JobAdapter[] {
  return [
    new LinkedInEasyApplyAdapter(),
    new WorkdayAdapter(),
    new GenericFallbackAdapter()
  ];
}

export function resolveAdapter(url: string, sourcePlatform: string): JobAdapter {
  const registry = createAdapterRegistry();
  return (
    registry.find((adapter) =>
      adapter.canHandle({
        url,
        manifest: { id: "", sourcePlatform, jobUrl: url }
      })
    ) || registry[registry.length - 1]
  );
}
