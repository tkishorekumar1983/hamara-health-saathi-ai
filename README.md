# HealthSaathi

HealthSaathi is a multilingual, voice-first health reading tracker for Telugu, Hindi, and English. It currently records blood glucose readings and asks for meal timing, unit, and explicit confirmation before saving.

## Features

- Browser speech recognition and spoken replies when the selected browser language is available.
- Text entry as a fallback when speech features are unavailable.
- Blood glucose readings saved to the signed-in user's private account.
- Email/password, Google, and Sign in with Lovable account access. Email sign-up requires email confirmation.
- Patient name, preferred language, and unfinished conversation text are kept in page memory only; they are not saved to the account.
- No diagnosis, prescription, or medication advice.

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
