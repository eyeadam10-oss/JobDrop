# Project memory

## Product intent & audience

- **JobDrop** (renamed from JubDrop): a local services/jobs web app organized into top-level navigation modes in a sidebar:
  - **LocalBridge** — two-sided local services marketplace: customers post service requests; a matchmaker coordinates with local workers (Cleaner, Car Detailer, Landscaper, Builder, Gardener). Request form, Requests Board with filters/status toggles, worker availability strip.
  - **Job Adverts** — employment section: employers post job adverts; applicants apply via a drawer.
  - **System group** — Settings (appearance, notifications, profile defaults, privacy/clear data, guidelines) and prototype-protected **Admin Control** (credential-based sign-in; live stat cards; four hubs) with a **Report/Complaint modal** that feeds complaints into the Admin area.
- Audience: local customers, trades workers, employers, job applicants; matchmaker coordinates offline for LocalBridge; admin is a prototype role.
- Deliberately scoped out: backend auth, payments, blogs, pricing, chat. Browser-only app.
- All sections start completely empty (no sample/dummy data) by explicit decision.
- Moderation in both sections: rule-breaking posts removable from boards without an admin account.

## Brand personality & voice

- Warm, trustworthy, modern service/jobs-marketplace feel; friendly, plain, action-oriented copy.
- Empty states are friendly invitations to act, never dead ends.
- Destructive actions safe and legible: subtle buttons, inline confirmation, plain-language reason options.

## Visual design & UX direction

- Light background, high-contrast text; deep slate/navy + warm amber/teal accents. Full Light/Dark theming (cards, inputs, borders, badges, buttons, danger states); dark mode applies before first paint.
- **Fixed sidebar on desktop**: LocalBridge, Job Adverts, System views, live request-count badges, theme toggle. Collapses to a compact top bar with hamburger drawer on mobile; reusable responsive sidebar component with active states. Sidebar receives all needed state explicitly via props (destructuring bugs previously broke startup).
- LocalBridge form: trade icon/pill selectors (Lucide), timing options (incl. date picker), contact-channel checkboxes, inline validation, confirmation summary card.
- Job Adverts form: Title, Employer, Location, Job Type (Full-time/Part-time/Temporary/Apprenticeship), optional Pay, Description, "Require CV"/"Require Cover Letter" checkboxes.
- Job cards: details, CV/CL badges, application count, "Apply Now", trash-icon Remove with inline confirmation.
- Apply drawer/modal: name, email/phone; conditional CV upload (PDF/DOC/DOCX, filename only) or paste-in summary; optional cover letter upload/textarea; confirmation on submit.
- Removal pattern (both sections): inline confirmation panel with reason pills ("Spam / Off-topic", "Incomplete details", "Against policy", "Duplicate"), Confirm/Cancel; button flips to red Cancel. Inline preferred over modals for destructive actions (Apply/Report modals excepted).
- Mobile-first throughout.

## Decisions, constraints & rationale

- localStorage persistence for requests, statuses, workers, job adverts, application counts, theme, removals, complaints. No seed data.
- No routing — `App.tsx` composes views; forms, empty states, moderation, theme behavior, and storage keys kept intact through sidebar conversion, rename, and System/Admin addition.
- Admin Control is prototype-protected via a credential sign-in; credentials exist in code but must never be stored in memory. Production should use real auth and secure storage.
- Application counts stored locally; CV files not stored, filenames only.
- Removal reasons used only for confirmation UX, not persisted.
- Branding: JobDrop across header/sidebar, footer, confirmation text, tab title, favicon. Lint, typecheck, and production build all pass.

## Open questions & assumptions

- Applicant details in plain localStorage acceptable for demo; production needs secure handling, consent, file storage — keep auth/secure-storage requirements.
- CV/cover-letter uploads capture filenames only; no file persistence.
- Removals permanent, no undo/archive or stored reasons; may want removed-posts log or undo toast.
- Admin sign-in is a prototype gate only; needs real authentication, roles, and a matchmaker/admin workflow (currently status toggling and inline removal stand in for coordination).
- Assumed single-user local usage; anyone can remove any post — needs roles in production.
- Fixed trade list, job types, contact channels; may need extensibility.
- Old browsers may hold pre-seed-removal sample data in localStorage; a one-time clear (or the Settings clear-data option) would give a blank start.
- Applications lack review/matching workflow (unlike LocalBridge statuses) — may need status tracking later.
- Tagline still references only local job requests ("Post a local job request. Get matched fast."); may need updating to cover Job Adverts. Brand spelling confirmed as JobDrop.
- Complaints from the Report modal flow into Admin but lack triage/resolution workflow.