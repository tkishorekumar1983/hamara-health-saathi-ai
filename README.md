# HealthSaathi

HealthSaathi is a multilingual, voice-first health reading tracker for Telugu, Hindi, and English. It currently records blood glucose readings and asks for meal timing, unit, and explicit confirmation before saving.

## Features

- Browser speech recognition and spoken replies when the selected browser language is available.
- Text entry as a fallback when speech features are unavailable.
- Blood glucose readings saved to the signed-in user's private account.
- Email/password, Google, and Sign in with Lovable account access. Email sign-up requires email confirmation.
- Patient name, preferred language, and unfinished conversation text are kept in page memory only; they are not saved to the account.
- No diagnosis, prescription, or medication advice.

## Clinician visit summaries

Signed-in patients can choose inclusive start/end dates in their local time and create an English, plain-language summary of saved blood glucose readings. Only their own readings in that range are included. Ranges exceeding 1,000 readings are rejected rather than silently truncated.

After explicit consent, an authenticated server function sends de-identified statistics through AI Gateway to `openai/gpt-6-astra` (Responses). Fasting/post-meal contexts and units stay separate. The model describes numeric observations and sampling limitations, not diagnoses, thresholds, causes, or treatment. Structured output is validated and screened before display; review it with your clinician. Summaries are temporary and can be copied. Names, account identifiers, and conversation text are not sent to the model.

Lovable manages the server-only `LOVABLE_API_KEY`; local AI generation requires that secret in a secure environment, never browser configuration. AI service/credit failures leave readings unchanged and do not trigger application-level retries.

## Voice support

Voice recognition and speech playback depend on browser support and installed language voices. A silent test microphone confirmed that this preview can enter the browser's listening state, but no real spoken transcript was verified. Telugu recognition has not been verified; the app keeps text entry available when voice support is missing.

Speech recognition is provided by the browser. Review the browser's own microphone and speech-recognition privacy settings before using voice input.

## Run locally

Use Bun to install dependencies and start the development server:

```sh
bun install
bun run dev
```

Lovable Cloud supplies the app's public browser configuration in the project `.env` file. Do not put private API keys or secrets in client code or the repository.

## Tests

Run the workflow, data mapping, browser-speech adapter, and routing tests with:

```sh
bun run test
```

## Data access

Health readings are stored in the `health_records` table. Row-level access rules allow each signed-in user to read and add only their own rows. The app writes a reading only after the user confirms its value, unit, and fasting or post-meal context.
