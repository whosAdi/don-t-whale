# Don't Whale

Don't Whale tracks game spending, wishlists, and community discussions. The web app uses Firebase Authentication and Cloud Firestore. Firebase Hosting serves the production build. The legacy Express/MySQL API remains in `server/` for migration reference. Admin account deletion and catalog image uploads use a separate Firebase Cloud Function in `server/functions/`.

## Firebase project

- Project ID: `domnt-cb6f6`
- Plan: Spark (free)
- Firestore database: Standard, `asia-southeast1`
- Authentication: Email/Password
- Web app configuration: copy `client/.env.example` to `client/.env`. Firebase web API keys identify a project and are not service account secrets. Keep administrator keys out of the repository.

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

## Verify and deploy

With emulators running, run `npm run test:rules` and `npm run test:flows` from `client/`. The rules test clears emulator Firestore data, so reseed the demo before flow tests. Run `npm run lint` and `npm run build` from `client/` for code checks.

From the repository root, a Firebase CLI session authorized for `domnt-cb6f6` can deploy the reviewed rules, function, and built site together:

```powershell
./client/node_modules/.bin/firebase deploy --only firestore:rules,functions,hosting --project domnt-cb6f6
```

Cloud Functions deployment requires the Firebase Blaze plan. The project was on Spark at the last recorded check, so confirm its current billing plan before deploying. Account deletion and catalog image uploads require this function; local development requires the Functions emulator. Catalog uploads use Multer, accept PNG/JPEG/GIF/WebP up to 400 KiB, and store validated images as data URLs in Firestore catalog records.

Admin account deletion removes Firebase Authentication, the private user profile, budgets, expenses, wishlists, purchases, and received notifications. Public posts, comments, and moderation records remain for community context and audit history.

## Whaled purchase pause coach

On an active wishlist item, **Ask Whaled** opens three short reflection questions. Whaled compares the answers with the item's target price, the current monthly budget, and recent spending, then returns a brief tradeoff and next step. It does not record a purchase or change any account data.

Whaled now runs **locally** with Ollama and `llama3.2:3b`; it makes no OpenAI API calls and needs no AI key or Firebase Function. Install [Ollama for Windows](https://ollama.com/download/windows), run `ollama pull llama3.2:3b`, keep Ollama running, and start the client with `npm run dev`. Vite forwards the local `/api/whaled/chat` request to Ollama at `127.0.0.1:11434`. The app still reads the signed-in member's own budget and expenses from Firestore, then sends only totals, the wishlist title and target price, and the three answers to the local model. Whaled is shown only in local development; a site hosted on GitHub Pages cannot use a model running on the developer's computer for other visitors. If Ollama is unavailable, the wishlist remains usable.

Rules are in `firestore.rules`. They restrict personal finance to its owner, public discussion to active members, and moderation and catalog changes to staff. Public profiles contain display fields and account visibility status. Profile avatars are stored as small data URLs in Firestore because Cloud Storage uploads are not available on Spark.

Staff can suspend an account for 1 hour, 1 day, 7 days, or 30 days from User management. Suspended members can sign in and use their own profile settings while a countdown shows the remaining time. Firestore rules block other app data until the stored end time passes; access then returns automatically. Older suspensions without an end time remain restricted until staff update them.

## Migration scripts

`server/scripts/firestoreMigration.js` previews or repeats the MySQL import. For a repeat upload, back up MySQL, supply `FIREBASE_PROJECT_ID` and a temporary `GOOGLE_APPLICATION_CREDENTIALS` service account JSON path outside the repository, then run `npm run migrate:firestore -- --apply` from `server/`. Remove the key afterward. The script uses stable document IDs and verifies collection counts.
