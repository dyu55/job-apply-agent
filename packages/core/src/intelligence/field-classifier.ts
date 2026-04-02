import { type ClassifiedField, type FieldDetection, type FieldSemantic, type RiskLevel } from "../types/index.js";
import { normalizeText } from "../browser/dom-actions.js";

const EXPERIENCE_KEYWORDS = [
  "java",
  "spring boot",
  "spring",
  "react",
  "typescript",
  "javascript",
  "node",
  "aws",
  "docker",
  "sql",
  "backend",
  "frontend",
  "full stack"
];

export function classifyField(
  signature: string,
  detection?: FieldDetection
): ClassifiedField {
  const normalized = normalizeText(signature);
  const base = {
    signature,
    normalizedSignature: normalized,
    detection:
      detection || {
        controlType: "unknown" as const,
        labelText: normalized,
        nearbyTextFingerprint: normalized
      }
  };

  if (/authorized to work|legally authorized|can work/.test(normalized)) {
    return withField(base, "work_authorization", "high");
  }
  if (/sponsorship|visa/.test(normalized)) {
    return withField(base, "requires_sponsorship", "high");
  }
  if (/how many years|years of experience|years experience|\d+\+?\s+years/.test(normalized)) {
    const skillKey = EXPERIENCE_KEYWORDS.find((keyword) => normalized.includes(keyword));
    const thresholdMatch = normalized.match(/(\d+)\+?\s+years?/);
    const semantic = skillKey
      ? "years_experience_skill"
      : /backend|frontend|full stack|fullstack|platform|mobile|domain/.test(normalized)
        ? "years_experience_domain"
        : /management|manager/.test(normalized)
          ? "management_years"
          : "years_experience_total";
    return {
      ...withField(base, semantic, "medium"),
      skillKey: skillKey?.replace(/\s+/g, "_"),
      domainKey: /backend/.test(normalized)
        ? "backend"
        : /frontend/.test(normalized)
          ? "frontend"
          : /full stack|fullstack/.test(normalized)
            ? "fullstack"
            : undefined,
      experienceThreshold: thresholdMatch ? Number(thresholdMatch[1]) : undefined
    };
  }
  if (/resume|cv/.test(normalized) && /upload|attach|file/.test(normalized)) {
    return withField(base, "resume_upload", "low");
  }
  if (/cover letter/.test(normalized) && /upload|attach|file/.test(normalized)) {
    return withField(base, "cover_letter_upload", "medium");
  }
  if (/salary|compensation|pay range|expected pay/.test(normalized)) {
    return withField(base, "salary_expectation", "medium");
  }
  if (/start date|available to start|earliest start/.test(normalized)) {
    return withField(base, "start_date", "medium");
  }
  if (/phone|mobile/.test(normalized)) {
    return withField(base, "phone", "low");
  }
  if (/email/.test(normalized)) {
    return withField(base, "email", "low");
  }
  if (/linkedin/.test(normalized)) {
    return withField(base, "linkedin_url", "low");
  }
  if (/github/.test(normalized)) {
    return withField(base, "github_url", "low");
  }
  if (/portfolio/.test(normalized)) {
    return withField(base, "portfolio_url", "low");
  }
  if (/website|personal site|url/.test(normalized)) {
    return withField(base, "website_url", "low");
  }
  if (/first name/.test(normalized)) {
    return withField(base, "first_name", "low");
  }
  if (/last name|surname|family name/.test(normalized)) {
    return withField(base, "last_name", "low");
  }
  if (/full name|legal name|name/.test(normalized)) {
    return withField(base, "full_name", "low");
  }
  if (/gender/.test(normalized)) {
    return withField(base, "demographic_gender", "high");
  }
  if (/veteran/.test(normalized)) {
    return withField(base, "demographic_veteran", "high");
  }
  if (/disability/.test(normalized)) {
    return withField(base, "demographic_disability", "high");
  }
  if (/ethnicity|race|self-identification/.test(normalized)) {
    return withField(base, "demographic_ethnicity", "high");
  }
  if (/relocat/.test(normalized)) {
    return withField(base, "relocation", "medium");
  }
  if (/city/.test(normalized)) {
    return withField(base, "city", "low");
  }
  if (/state|province|region/.test(normalized)) {
    return withField(base, "region", "low");
  }
  if (/country/.test(normalized)) {
    return withField(base, "country", "low");
  }
  if (/postal|zip/.test(normalized)) {
    return withField(base, "postal_code", "low");
  }
  if (/address/.test(normalized)) {
    return withField(base, "address", "low");
  }
  if (/summary|why|tell us|additional information|cover note/.test(normalized)) {
    return withField(base, "custom_text", "high");
  }

  if (detection?.controlType === "textarea") {
    return withField(base, "custom_text", "high");
  }
  if (["select", "radio", "checkbox", "combobox", "listbox_button"].includes(
    detection?.controlType || ""
  )) {
    return withField(base, "custom_choice", "medium");
  }

  return withField(base, "unknown", "medium");
}

function withField(
  base: Pick<ClassifiedField, "signature" | "normalizedSignature" | "detection">,
  semantic: FieldSemantic,
  risk: RiskLevel
): ClassifiedField {
  return {
    ...base,
    semantic,
    risk
  };
}
