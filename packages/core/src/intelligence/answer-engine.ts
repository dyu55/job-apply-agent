import {
  type AdapterContext,
  type ClassifiedField,
  type ResolvedAnswer
} from "../types/index.js";

function boolToAnswer(value: boolean): string {
  return value ? "Yes" : "No";
}

export function resolveAnswer(
  field: ClassifiedField,
  ctx: AdapterContext
): ResolvedAnswer | null {
  const country = String(
    ctx.manifest.countryCode || ctx.config.profile.address.country || ""
  ).toUpperCase();
  const countryPolicy = ctx.config.authorizationPolicy.countries[country];
  const siteKey = String(ctx.manifest.applicationPlatform || ctx.manifest.sourcePlatform || "");
  const siteSpecific = ctx.config.answers.siteSpecific[siteKey] || {};
  const signature = field.normalizedSignature;

  if (field.semantic === "work_authorization" && countryPolicy) {
    return {
      value: boolToAnswer(countryPolicy.authorizedToWork),
      source: "authorization_policy",
      confidence: "high"
    };
  }
  if (field.semantic === "requires_sponsorship" && countryPolicy) {
    return {
      value: boolToAnswer(countryPolicy.requiresSponsorshipNow),
      source: "authorization_policy",
      confidence: "high"
    };
  }
  if (field.semantic === "email") {
    return {
      value: ctx.config.profile.person.email || "",
      source: "profile",
      confidence: "high"
    };
  }
  if (field.semantic === "phone") {
    return {
      value: ctx.config.profile.person.phone || "",
      source: "profile",
      confidence: "high"
    };
  }
  if (field.semantic === "first_name") {
      return { value: ctx.config.profile.person.firstName || "", source: "profile", confidence: "high" };
  }
  if (field.semantic === "last_name") {
      return { value: ctx.config.profile.person.lastName || "", source: "profile", confidence: "high" };
  }
  if (field.semantic === "full_name") {
    return {
      value:
        ctx.config.profile.person.fullName ||
        `${ctx.config.profile.person.firstName || ""} ${ctx.config.profile.person.lastName || ""}`.trim(),
      source: "profile",
      confidence: "high"
    };
  }
  if (field.semantic === "city") {
      return { value: ctx.config.profile.address.city || "", source: "profile", confidence: "high" };
  }
  if (field.semantic === "region") {
      return { value: ctx.config.profile.address.state || "", source: "profile", confidence: "high" };
  }
  if (field.semantic === "country") {
      return { value: ctx.config.profile.address.country || ctx.manifest.countryCode || "", source: "profile", confidence: "high" };
  }
  if (field.semantic === "postal_code") {
      return { value: ctx.config.profile.address.postalCode || "", source: "profile", confidence: "high" };
  }
  if (field.semantic === "address") {
    return {
      value: ctx.config.profile.address.line1 || "",
      source: "profile",
      confidence: "high"
    };
  }
  if (field.semantic === "salary_expectation") {
    return {
      value:
        ctx.config.answers.shortTextAnswers.desired_salary ||
        ctx.config.answers.shortTextAnswers.current_salary ||
        "",
      source: "answers",
      confidence: "medium"
    };
  }
  if (field.semantic === "start_date") {
    return {
      value: ctx.config.answers.shortTextAnswers.expected_start_date || "",
      source: "answers",
      confidence: "medium"
    };
  }
  if (field.semantic === "linkedin_url") {
    return {
      value: ctx.config.profile.links.linkedin || ctx.config.answers.shortTextAnswers.linkedin_url || "",
      source: "profile",
      confidence: "high"
    };
  }
  if (field.semantic === "github_url") {
    return {
      value: ctx.config.profile.links.github || ctx.config.answers.shortTextAnswers.github_url || "",
      source: "profile",
      confidence: "high"
    };
  }
  if (field.semantic === "portfolio_url" || field.semantic === "website_url") {
    return {
      value:
        ctx.config.profile.links.portfolio ||
        ctx.config.profile.links.website ||
        ctx.config.answers.shortTextAnswers.portfolio_url ||
        "",
      source: "profile",
      confidence: "medium"
    };
  }
  if (field.semantic === "relocation") {
    return {
      value: ctx.config.answers.booleanAnswers.open_to_relocation || "",
      source: "answers",
      confidence: "medium"
    };
  }
  if (field.semantic === "custom_text") {
    if (/why this company|why .*company/.test(signature)) {
      return {
        value:
          ctx.config.answers.longTextAnswers.why_this_company_long ||
          ctx.config.answers.shortTextAnswers.why_this_company_short ||
          "",
        source: "answers",
        confidence: "medium"
      };
    }
    if (/why this role|why .*role/.test(signature)) {
      return {
        value:
          ctx.config.answers.longTextAnswers.why_this_role_long ||
          ctx.config.answers.shortTextAnswers.why_this_role_short ||
          "",
        source: "answers",
        confidence: "medium"
      };
    }
    return {
      value:
        ctx.config.answers.longTextAnswers.additional_information ||
        ctx.config.answers.longTextAnswers.career_summary ||
        "",
      source: "answers",
      confidence: "low"
    };
  }
  if (field.semantic === "management_years") {
    return {
      value: String(ctx.config.experienceMatrix.management_years ?? 0),
      source: "experience_matrix",
      confidence: "high"
    };
  }
  if (
    field.semantic === "years_experience_skill" ||
    field.semantic === "years_experience_domain" ||
    field.semantic === "years_experience_total"
  ) {
    const numeric =
      field.semantic === "years_experience_skill"
        ? ctx.config.experienceMatrix.years_by_skill[field.skillKey || ""] ??
          ctx.config.experienceMatrix.years_total_professional
        : field.semantic === "years_experience_domain"
          ? ctx.config.experienceMatrix.years_by_domain[field.domainKey || ""] ??
            ctx.config.experienceMatrix.years_total_professional
          : ctx.config.experienceMatrix.years_total_professional;
    return {
      value: String(numeric ?? 0),
      source: "experience_matrix",
      confidence: field.semantic === "years_experience_total" ? "medium" : "high"
    };
  }
  if (field.semantic === "last_used_skill" && field.skillKey) {
    return {
      value: ctx.config.experienceMatrix.last_used_by_skill[field.skillKey] || "",
      source: "experience_matrix",
      confidence: "medium"
    };
  }
  if (
    field.semantic === "demographic_gender" ||
    field.semantic === "demographic_ethnicity" ||
    field.semantic === "demographic_veteran" ||
    field.semantic === "demographic_disability"
  ) {
    return null;
  }

  for (const [key, value] of Object.entries(siteSpecific)) {
    if (signature.includes(key.replace(/_/g, " ")) && value) {
      return { value, source: "site_specific", confidence: "medium" };
    }
  }

  return null;
}
