# Don't Whale

Don't Whale tracks game spending, wishlists, and community discussions. The web app uses Firebase Authentication and Cloud Firestore. Firebase Hosting serves the production build. The legacy Express/MySQL API remains in `server/` for migration reference. Admin account deletion and catalog image uploads use a separate Firebase Cloud Function in `server/functions/`.

## Firebase project

- Project ID: `domnt-cb6f6`
- Plan at the last check: Spark (free)
- Firestore database: Standard, `asia-southeast1`
- Authentication: Email/Password. To use the Google buttons on Log in and Sign up, enable Google under Firebase Authentication → Sign-in method and add the app's domain under Authorized domains.
- Web app configuration: copy `client/.env.example` to `client/.env`. Firebase web API keys identify a project and are not service account secrets. Keep administrator keys out of the repository.

Google Log in checks for an existing app profile. A new Google account continues through Sign up and must finish editing its profile before entering the main app. Email/password sign-in follows its existing flow.

Members who forget their password can choose **Forgot password?** on Log in. Firebase Authentication emails a one-time reset link to the account email address and verifies the link before allowing a new password. The reset form shows the same confirmation for known and unknown addresses. Firebase's hosted password reset page handles the new password; its email template can be customized in Firebase Authentication settings.
The Change password section in Profile sends the same verification link to the signed-in account's email address before a new password can be set.

The November 25, 2026 snapshot imported 24 rows from 16 MySQL tables, plus three public profile documents and three Firebase Authentication accounts. The import verified collection counts. Password hashes were imported into Authentication and were not stored in Firestore. The MySQL source was not changed.

## Run locally

```powershell
cd client
npm ci
Copy-Item .env.example .env
npm run dev
```

For a fully local demo, start the Firebase emulators from the repository root, seed fake accounts, and run the client in emulator mode:

```powershell
cd client
npm ci
cd ..
cd server/functions
npm ci
cd ../..
./client/node_modules/.bin/firebase emulators:start --only auth,firestore,functions --project demo-dont-whale
```

In another terminal:

```powershell
cd server
npm ci
$env:FIREBASE_PROJECT_ID='demo-dont-whale'
$env:FIRESTORE_EMULATOR_HOST='127.0.0.1:8080'
$env:FIREBASE_AUTH_EMULATOR_HOST='127.0.0.1:9099'
npm run seed:emulator
cd ../client
Copy-Item .env.emulator.example .env.emulator
npm run dev -- --mode emulator
```

The fake demo account `member@example.test` uses password `DemoPass123!`. The emulator database is separate from the live project.

`client/.env` and `client/.env.emulator` are local files ignored by Git. The committed `.env.example` files contain the configuration needed for each mode. The legacy MySQL server uses `server/.env`; keep its database password, JWT secret, and any Firebase service account JSON outside Git. Set `VITE_USE_EMULATORS=true` only for emulator mode. Variables prefixed with `VITE_` are included in the browser build, so never put private keys in them.

## Verify and deploy

With emulators running, run `npm run test:rules` and `npm run test:flows` from `client/`. The rules test clears emulator Firestore data, so reseed the demo before flow tests. Run `npm run lint` and `npm run build` from `client/` for code checks.

From the repository root, first build the client. With a Firebase CLI session authorized for `domnt-cb6f6`, deploy reviewed Firestore rules separately:

```powershell
cd client
npm run build
cd ..
./client/node_modules/.bin/firebase deploy --only firestore:rules --project domnt-cb6f6
```

After upgrading the project to Blaze, the Cloud Function and Firebase Hosting site can be deployed together:

```powershell
./client/node_modules/.bin/firebase deploy --only firestore:rules,functions,hosting --project domnt-cb6f6
```

Cloud Functions deployment requires the Firebase Blaze plan. The project was on Spark at the last recorded check. Until the function is deployed, admin account deletion and catalog image uploads cannot complete on the live site. They work locally with the Functions emulator. Post deletion uses Firestore directly and does not require this function. Catalog uploads use Multer, accept PNG/JPEG/GIF/WebP up to 400 KiB, and store validated images as data URLs in Firestore catalog records.

Admin account deletion removes Firebase Authentication, the private user profile, budgets, expenses, wishlists, purchases, and received notifications. Public posts, comments, and moderation records remain for community context and audit history.

## Whaled purchase pause coach

On an active wishlist item, **Ask Whaled** opens a chat that asks three short reflection questions one at a time. Whaled compares the answers with the item's target price, the current monthly budget, and recent spending, then returns a brief tradeoff and next step. It does not record a purchase or change any account data.

Whaled uses the Gemini Developer API (`gemini-3.5-flash-lite`) through `/api/whaled/chat`. Create a free-tier API key in [Google AI Studio](https://aistudio.google.com/apikey), then put `GEMINI_API_KEY` in `client/.env` for local development. Start the client with `npm run dev`. The Vite development server handles the API locally; Vercel runs the same endpoint as a server function. The key is server-only and must never have a `VITE_` prefix. Whaled and the monthly spending recap work only when the endpoint has a valid key. The Gemini free tier has usage limits, and Google states that free-tier content may be used to improve its products.

For Vercel, import this repository with `client` as the root directory, Vite as the framework, and `dist` as the output directory. Add the four `VITE_FIREBASE_*` values from `client/.env.example` as configuration variables. Add `GEMINI_API_KEY` as a Secret for Production (and Preview if you want preview chats). The Vercel function verifies Firebase ID tokens before calling Gemini. The browser sends only budget and expense totals, the wishlist title and target price, and the three answers for Whaled; monthly recap sends monthly aggregates. Add the Vercel domain to Firebase Authentication's authorized domains and enable the Google provider in Firebase Authentication for Google sign-in and sign-up. Google authentication uses the Firebase client popup and does not require a Cloud Function. The `client/vercel.json` rewrite supports direct visits to React routes. The legacy Express/MySQL server and Firebase admin function are separate from Whaled.

Rules are in `firestore.rules`. They restrict personal finance to its owner, public discussion to active members, and moderation and catalog changes to staff. Public profiles contain display fields and account visibility status. Profile avatars are stored as small data URLs in Firestore because Cloud Storage uploads are not available on Spark.

Staff can suspend an account for 1 hour, 1 day, 7 days, or 30 days from User management. Suspended members can sign in and use their own profile settings while a countdown shows the remaining time. Firestore rules block other app data until the stored end time passes; access then returns automatically. Older suspensions without an end time remain restricted until staff update them.

## Migration scripts

`server/scripts/firestoreMigration.js` previews or repeats the MySQL import. For a repeat upload, back up MySQL, supply `FIREBASE_PROJECT_ID` and a temporary `GOOGLE_APPLICATION_CREDENTIALS` service account JSON path outside the repository, then run `npm run migrate:firestore -- --apply` from `server/`. Remove the key afterward. The script uses stable document IDs and verifies collection counts.
