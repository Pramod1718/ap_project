# Security Policy

## Reporting a vulnerability

Please do not open a public issue containing exploit details, credentials, personal data, or production identifiers.

Use GitHub's **Report a vulnerability** option in the repository's Security tab to send a private report. Include the affected area, impact, and a safe reproduction summary. Do not include real customer records or secret values.

## Supported versions

Security fixes are applied to the current default branch. Older draft branches and archived project snapshots are not supported release targets.

## Production configuration checks

The following controls require a project-owner action in the Supabase Dashboard and must be verified before production release:

- Set **Authentication → Providers → Email → Email OTP Expiration** to **900 seconds** (15 minutes), then test password-reset and email OTP flows.
- Leaked-password protection is a Supabase Pro Plan (or higher) feature. Enable it under the project's Auth password-security settings if the project plan supports it. Do not assume this is active based on application code.
- Confirm database SSL enforcement and review network restrictions under the project's Database settings.

## Cookie and browser-policy notes

- Supabase browser sessions currently use client-readable cookies. Adding `HttpOnly` directly would break the existing browser Supabase client. Moving to `HttpOnly` requires a deliberate server-side session/BFF migration and end-to-end auth testing.
- Content Security Policy is currently report-only. Review reports from real customer, staff, admin, camera-scanning, Supabase, and payment flows before enforcing it.
