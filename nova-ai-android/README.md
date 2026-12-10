# She-1015 AI — Android starter project

An original Android AI companion app with a portrait-inspired home screen, Bangla/English chat, device text-to-speech, speech input where supported, and a Node.js backend.

## Included
- App name and Android package: `She-1015 AI` / `com.protick.she1015ai`
- Home screen using the supplied character photo with a cyan holographic treatment
- Bangla/English AI chat through the OpenAI Responses API
- Short rolling conversation history on the configured backend
- Neural text-to-speech replies through ElevenLabs, streamed from the secure backend; device speech is a fallback
- Bengali speech recognition where the Android WebView supports it
- Clear conversation memory button
- Capacitor Android wrapper

## ElevenLabs Neural Female Voice
The app now calls the backend route `POST /api/tts`; the backend calls ElevenLabs and streams MP3 audio back to Android. The default model is `eleven_v3`, which lists Bengali among its supported languages; the older `eleven_multilingual_v2` model does not list Bengali. The app uses a normal library voice selected in your ElevenLabs account; it does not clone or impersonate the person in the character photo.

1. Create/sign in to an ElevenLabs account and create an API key with only the permissions needed for text-to-speech.
2. Choose a suitable Bengali-capable female voice from your account's Voice Library and copy its Voice ID.
3. On your backend host, set `ELEVENLABS_API_KEY`, `ELEVENLABS_VOICE_ID`, and `ELEVENLABS_MODEL_ID=eleven_v3`. You can also put them in the backend `.env` file for local testing.
4. Restart/redeploy the backend, then check `/health`. The key must remain on the server and must never be placed in `public/config.js`, app JavaScript, HTML, or the APK.
5. Send a chat message in Bangla; the reply should play through ElevenLabs. If setup is incomplete, the app shows the server error and attempts the phone's built-in speech as a fallback.

The ElevenLabs API may use account credits or incur charges. Check your account's current plan, usage and limits before testing. Do not use another person's voice or clone a real person's voice without their explicit permission.

## Requirements
- Node.js 22+
- Android Studio and Android SDK
- An HTTPS Node.js backend host
- An API key for the AI provider (kept only on the backend)

## Configure backend
1. In this folder run `npm install`.
2. Create `.env` from `.env.example`.
3. Set `OPENAI_API_KEY` and `OPENAI_MODEL` to values available to your API project.
4. Set `ELEVENLABS_API_KEY`, `ELEVENLABS_VOICE_ID`, and `ELEVENLABS_MODEL_ID` as described above.
5. Run `npm start` and check `/health`.
6. Deploy this Node.js server to an HTTPS host.

## Connect Android app to backend
Edit `public/config.js` and replace the placeholder with your deployed HTTPS URL:

```js
window.NOVA_CONFIG = {
  API_BASE_URL: "https://YOUR-REAL-HTTPS-BACKEND"
};
```

Never put the API key in `public/config.js`, HTML, JavaScript, or the APK.

## Build APK
Run from this folder:

```bash
npm install
npx cap add android
npx cap sync android
npx cap open android
```

In Android Studio, wait for Gradle sync, then use **Build → Build Bundle(s) / APK(s) → Build APK(s)**. The debug APK is usually at `android/app/build/outputs/apk/debug/app-debug.apk`.

After changing files in `public/`, run `npx cap sync android` and rebuild.

## Important
- The ZIP is the source project, not a compiled APK.
- A live server is not automatically deployed by this ZIP. You must deploy the backend and set its URL in `public/config.js`.
- AI chat requires internet and API usage may cost money.
- The app is software, not a conscious person; its character is an AI representation inspired by the supplied image.
- This starter stores conversation history in a local JSON file on the backend. Before public release, add authentication, a database, backups, and per-user access controls.
