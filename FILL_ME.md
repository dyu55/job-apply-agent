# Fill These Local Config Files

Create a local config directory, ideally outside the repo:

```bash
mkdir -p ~/.job-apply-agent
```

Copy these templates from [`templates`](/Users/donglingyu/.openclaw/workspace/job_apply/templates):

- `profile.template.json` -> `~/.job-apply-agent/profile.json`
- `answers.template.json` -> `~/.job-apply-agent/answers.json`
- `experience_matrix.template.json` -> `~/.job-apply-agent/experience_matrix.json`
- `authorization_policy.template.json` -> `~/.job-apply-agent/authorization_policy.json`
- `resume_profiles.template.json` -> `~/.job-apply-agent/resume_profiles.json`
- `runtime_config.template.json` -> `~/.job-apply-agent/runtime_config.json`

## Minimum fields to fill first

### `profile.json`

- `person.firstName`
- `person.lastName`
- `person.email`
- `person.phone`
- `address.city`
- `address.state`
- `address.country`
- `address.postalCode`

### `authorization_policy.json`

- `countries.US.authorizedToWork`
- `countries.US.requiresSponsorshipNow`
- `countries.US.requiresSponsorshipFuture`
- `countries.CA.authorizedToWork`
- `countries.CA.requiresSponsorshipNow`
- `countries.CA.requiresSponsorshipFuture`

### `experience_matrix.json`

- `years_total_professional`
- `years_by_skill`
- `years_by_domain`
- `management_years`

### `resume_profiles.json`

- `defaultResumeProfileId`
- each profile `resumePath`

### `runtime_config.json`

- `browser.mode`
- `browser.cdpUrl` if you want to reuse an existing Chrome session

## Value format

- Boolean-style answers should match the site’s common wording when possible, usually `"Yes"` / `"No"`
- Dates should use ISO format when possible: `YYYY-MM-DD`
- Resume and cover letter paths should be absolute file paths
