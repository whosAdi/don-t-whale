# Google OAuth setup

The Google buttons currently use the Firebase client popup. The server OAuth code flow below is not connected to those buttons. If this flow is enabled later, configure a Google OAuth web client with this authorized redirect URI:

`https://YOUR_HOST/api/auth/google/callback`

Set these runtime environment values for the Firebase Functions deployment:

- `GOOGLE_OAUTH_CLIENT_ID`: the Google OAuth web client ID.
- `GOOGLE_OAUTH_REDIRECT_URI`: the exact authorized redirect URI above, on the same origin as the client app.
- `GOOGLE_OAUTH_CLIENT_SECRET`: a Firebase Functions secret. Set it with `firebase functions:secrets:set GOOGLE_OAUTH_CLIENT_SECRET`.

For local Vite testing, add `http://localhost:5173/api/auth/google/callback` as another authorized redirect URI. In `server/functions/.env.local`, set `GOOGLE_OAUTH_CLIENT_ID` and `GOOGLE_OAUTH_REDIRECT_URI=http://localhost:5173/api/auth/google/callback`. In `server/functions/.secret.local`, set `GOOGLE_OAUTH_CLIENT_SECRET`. Both local files are ignored by Git. Start the Auth, Firestore, and Functions emulators with `firebase emulators:start --only auth,firestore,functions --project demo-dont-whale`, then run `npm run dev:emulator` from `client`. Plain `npm run dev` proxies to the deployed `googleAuthApi` function, so that function must already exist.

After deployment, backfill existing Firestore users using `npm run migrate:profile-completed` from `server/functions` with Firebase Admin credentials for the intended project. The script preserves unfinished legacy Google profiles (`onboarding_complete: false`) and marks other existing profiles complete. The client also falls back to `onboarding_complete` until the backfill runs.
