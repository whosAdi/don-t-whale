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

Rules are in `firestore.rules`. They restrict personal finance to its owner, public discussion to active members, and moderation and catalog changes to staff. Public profiles contain only display fields. Profile avatars are stored as small data URLs in Firestore because Cloud Storage uploads are not available on Spark.

## Migration scripts

`server/scripts/firestoreMigration.js` previews or repeats the MySQL import. For a repeat upload, back up MySQL, supply `FIREBASE_PROJECT_ID` and a temporary `GOOGLE_APPLICATION_CREDENTIALS` service account JSON path outside the repository, then run `npm run migrate:firestore -- --apply` from `server/`. Remove the key afterward. The script uses stable document IDs and verifies collection counts.
