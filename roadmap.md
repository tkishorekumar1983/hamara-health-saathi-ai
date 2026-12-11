# HealthSaathi follow-up

- [ ] Expand patient signup with gender, mobile, and password confirmation; verify validation and desktop/mobile layout without creating a real account.

- [x] Remove Lovable sign-in and collect patient name and age during email signup; desktop/mobile form checks and signup-request tests pass without creating a test account.

- [x] Add authenticated AI Gateway clinician-visit summaries for selected dates, consent, safe output checks, and copy; verify date selection, empty ranges, and real model inference with synthetic readings.
- [ ] Verify a generated summary end-to-end with saved patient readings; blocked by an empty account and declined temporary test patient creation.

- [x] Strengthen workflow tests for confirmation, missing details, and Hindi/Telugu number parsing.
- [x] Connect Lovable Cloud and enable account sign-in methods.
- [x] Save confirmed readings per signed-in account; keep name, language, and unfinished conversation text session-only.
- [x] Verify browser speech recognition can start with the silent test microphone and keep text fallback available.
- [x] Run all 11 workflow, browser-speech, repository-mapping, and route tests; preview typecheck is clear.
- [x] Add a project README covering setup, voice limitations, sign-in, and session-only details.
- [ ] Verify a signed-in save-and-refresh round trip; blocked because the account has no readings and temporary test patient creation was declined.
- [ ] Verify a real spoken transcript and Telugu recognition on a browser with an active microphone and installed speech voices.