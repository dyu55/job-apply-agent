import type { Page } from "playwright";

export type SourcePlatform = "linkedin" | "workday" | "generic";
export type SupportedAdapterId =
  | "linkedin_easy_apply"
  | "workday"
  | "generic_fallback";
export type RouteComponentId = "linkedin_router" | "page_router";

export type RunStatus =
  | "submitted"
  | "review_required"
  | "human_required"
  | "failed";

export type RouteOutcome =
  | "easy_apply"
  | "external_apply"
  | "closed"
  | "already_applied"
  | "direct_workday"
  | "generic_review"
  | "unknown";

export type StageName =
  | "listing"
  | "easy_apply_modal"
  | "form"
  | "review"
  | "submitted"
  | "auth_barrier"
  | "verification_barrier"
  | "closed"
  | "already_applied"
  | "unknown";

export type FieldSemantic =
  | "first_name"
  | "last_name"
  | "full_name"
  | "email"
  | "phone"
  | "address"
  | "city"
  | "region"
  | "postal_code"
  | "country"
  | "linkedin_url"
  | "portfolio_url"
  | "github_url"
  | "website_url"
  | "resume_upload"
  | "cover_letter_upload"
  | "work_authorization"
  | "requires_sponsorship"
  | "years_experience_total"
  | "years_experience_skill"
  | "years_experience_domain"
  | "management_years"
  | "last_used_skill"
  | "salary_expectation"
  | "start_date"
  | "relocation"
  | "education_history"
  | "employment_history"
  | "demographic_gender"
  | "demographic_ethnicity"
  | "demographic_veteran"
  | "demographic_disability"
  | "custom_text"
  | "custom_choice"
  | "unknown";

export type RiskLevel = "low" | "medium" | "high";

export interface ApplicationPolicy {
  submitMode: "auto" | "review_required";
  allowExternalRedirect: boolean;
  maxSteps: number;
}

export interface ResumeHint {
  preferredProfileId?: string;
  keywords?: string[];
}

export interface JobManifest {
  id: string;
  sourcePlatform: SourcePlatform | string;
  applicationPlatform?: string;
  sourceUrl?: string;
  jobUrl: string;
  applyUrl?: string;
  title?: string;
  company?: string;
  location?: string;
  countryCode?: string;
  employmentType?: string;
  workMode?: string;
  descriptionText?: string;
  externalJobId?: string;
  discoveredAt?: string;
  applicationPolicy?: ApplicationPolicy;
  resumeHint?: ResumeHint;
  metadata?: Record<string, unknown>;
}

export interface ProfileConfig {
  person: Record<string, string>;
  address: Record<string, string>;
  links: Record<string, string>;
  education: Array<Record<string, string>>;
  employment: Array<Record<string, string>>;
  workAuth?: Record<string, string>;
  compliance?: Record<string, string>;
}

export interface AnswersConfig {
  booleanAnswers: Record<string, string>;
  shortTextAnswers: Record<string, string>;
  longTextAnswers: Record<string, string>;
  siteSpecific: Record<string, Record<string, string>>;
  byCountry?: Record<string, unknown>;
  multipleChoiceDefaults?: Record<string, string>;
}

export interface ExperienceMatrix {
  years_by_skill: Record<string, number>;
  years_by_domain: Record<string, number>;
  years_total_professional: number;
  management_years: number;
  last_used_by_skill: Record<string, string>;
  capability_flags: Record<string, boolean>;
  confidence_by_key?: Record<string, "high" | "medium" | "low">;
}

export interface CountryAuthorizationPolicy {
  authorizedToWork: boolean;
  requiresSponsorshipNow: boolean;
  requiresSponsorshipFuture: boolean;
  citizenshipStatus: string;
  permanentResident: boolean;
}

export interface AuthorizationPolicy {
  countries: Record<string, CountryAuthorizationPolicy>;
}

export interface ResumeMatchRules {
  titleIncludes: string[];
  companyIncludes: string[];
  locationIncludes: string[];
  countryCodes: string[];
  urlIncludes: string[];
  sourcePlatforms: string[];
}

export interface ResumeProfile {
  id: string;
  label: string;
  resumePath: string;
  coverLetterPath?: string;
  matchRules: ResumeMatchRules;
}

export interface ResumeProfilesConfig {
  defaultResumeProfileId: string;
  profiles: ResumeProfile[];
}

export interface RuntimeConfig {
  browser: {
    mode: "cdp" | "launch";
    cdpUrl?: string;
    launchOptions?: {
      headless?: boolean;
    };
  };
  runtime: {
    submitMode: "auto-submit" | "review";
    navigationTimeoutMs: number;
    actionTimeoutMs: number;
    postSubmitDelayMs: number;
    maxRecoveryAttempts: number;
    artifactPolicy: "always" | "on-error-or-submit" | "errors-only";
    runsDir: string;
    artifactsDir: string;
    humanMemoryPath: string;
    debugArtifacts?: boolean;
  };
  optionalAgentAssist: {
    enabled: boolean;
    gatewayUrl?: string;
    authToken?: string;
    model?: string;
  };
}

export interface LocalConfigBundle {
  configDir: string;
  profile: ProfileConfig;
  answers: AnswersConfig;
  experienceMatrix: ExperienceMatrix;
  authorizationPolicy: AuthorizationPolicy;
  resumeProfiles: ResumeProfilesConfig;
  runtimeConfig: RuntimeConfig;
}

export interface FieldDetection {
  controlType:
    | "text"
    | "textarea"
    | "select"
    | "radio"
    | "checkbox"
    | "combobox"
    | "listbox_button"
    | "file"
    | "unknown";
  labelText: string;
  nearbyTextFingerprint: string;
  optionSetFingerprint?: string;
  selectorHint?: string;
}

export interface ClassifiedField {
  semantic: FieldSemantic;
  risk: RiskLevel;
  signature: string;
  normalizedSignature: string;
  detection: FieldDetection;
  skillKey?: string;
  domainKey?: string;
  experienceThreshold?: number;
}

export interface ResolvedAnswer {
  value: string;
  source:
    | "profile"
    | "answers"
    | "experience_matrix"
    | "authorization_policy"
    | "site_specific"
    | "human_memory"
    | "agent_assist"
    | "default";
  confidence: "high" | "medium" | "low";
}

export interface DropdownSelectionResult {
  success: boolean;
  targetAnswer: string;
  matchedOptionLabel?: string;
  matchedOptionValue?: string;
  matchMethod?: "exact" | "normalized" | "fuzzy" | "synonym";
  postSelectionValidation: boolean;
}

export interface AuditArtifact {
  scope: "public-safe" | "redacted" | "local-sensitive";
  kind: "json" | "screenshot" | "text";
  path: string;
  label: string;
}

export interface FieldDecision {
  field: string;
  semantic: FieldSemantic;
  risk: RiskLevel;
  valuePreview: string;
  answerSource: ResolvedAnswer["source"];
  confidence: ResolvedAnswer["confidence"];
  reviewRequired: boolean;
}

export interface SubmitDecisionSummary {
  allowed: boolean;
  reason: string;
  checks: string[];
  adapterVerified: boolean;
  stageVerified: boolean;
}

export interface RunResult {
  runId: string;
  jobId: string;
  url: string;
  finalUrl: string;
  status: RunStatus;
  adapter: SupportedAdapterId;
  routeInfo: string;
  routeOutcome: RouteOutcome;
  selectedResumeProfileId: string | null;
  artifactPaths: string[];
  fieldDecisions: FieldDecision[];
  submitDecision: SubmitDecisionSummary;
  failureReason?: string;
  stopReason?: string;
  notes: string[];
  startedAt: string;
  finishedAt: string;
}

export interface AdapterFingerprint {
  confidence: number;
  urlPatternMatched: boolean;
  selectorPatternMatched: boolean;
  stageMarkerMatched: boolean;
  submitPatternMatched: boolean;
}

export interface RouteResult {
  page: Page;
  routeInfo: string;
  routeOutcome: RouteOutcome;
  notes: string[];
  status?: RunStatus;
  stopReason?: string;
}

export interface StageResult {
  stage: StageName;
  notes: string[];
  fingerprint: AdapterFingerprint;
}

export interface FillResult {
  notes: string[];
  decisions: FieldDecision[];
  unresolved: string[];
  reviewRequired: boolean;
}

export interface SubmitResult {
  status: RunStatus;
  notes: string[];
}

export interface AuditSnapshot {
  title: string;
  url: string;
  bodyPreview: string;
  redactedBodyPreview: string;
}

export interface AdapterContext {
  manifest: JobManifest;
  config: LocalConfigBundle;
  selectedResumeProfile: ResumeProfile;
  fieldDecisions: FieldDecision[];
  notes: string[];
}

export interface JobAdapter {
  id: SupportedAdapterId;
  canHandle(input: { url: string; manifest: JobManifest }): boolean;
  prepare(page: Page, ctx: AdapterContext): Promise<RouteResult>;
  detectStage(page: Page, ctx: AdapterContext): Promise<StageResult>;
  fill(page: Page, ctx: AdapterContext): Promise<FillResult>;
  submit(page: Page, ctx: AdapterContext): Promise<SubmitResult>;
  extractAudit(page: Page, ctx: AdapterContext): Promise<AuditSnapshot>;
}
