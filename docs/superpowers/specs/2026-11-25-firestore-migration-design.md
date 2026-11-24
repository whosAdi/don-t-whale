# Cloud Firestore migration design

## Intent
Move Don't Whale's local MySQL data to Cloud Firestore and switch the application to use Firestore on Firebase's no-cost Spark plan.

## Constraints
- The current application has 16 relational tables, 227 SQL references, and existing bcrypt password hashes.
- Spark does not support deploying the current Express API through Cloud Run or Cloud Functions. The React app must ultimately use Firebase Authentication and Firestore directly, with Firestore Security Rules enforcing ownership and roles.
- Preserve existing numeric record IDs as Firestore document IDs and relationship fields during migration.
- Do not expose MySQL password hashes in Firestore. Import them into Firebase Authentication using bcrypt import.
- Store private account data in `users` and public-safe fields in `public_profiles`; Firestore rules cannot hide individual fields in a readable document.
- Firebase Storage requires Blaze, so small existing avatars are embedded as data URLs. Oversized avatars stop the migration for manual handling.
- Do not overwrite or delete unrelated target data. Take a MySQL backup before applying the migration.
- Existing uncommitted UI changes belong to the user and must be preserved.

## Approaches
- **Chosen: Firestore and Firebase Authentication.** Permanent Spark free quota, but requires a rewrite of SQL-backed application behavior and explicit security rules.
- Firebase SQL Connect: closer to the relational model, but its Spark database trial ends after 90 days.
- Realtime Database: Spark-compatible, but its tree model and limited queries are a poorer fit for this application's filtering and moderation features.

## Data transfer
Create one top-level Firestore collection per MySQL table and a sanitized `public_profiles` collection. Use stringified MySQL primary keys as document IDs. Keep date and timestamp values as the existing API strings, convert SQL decimal values to numbers, and retain relationship IDs as numbers. Exclude `password_hash` from user documents. Import users to Firebase Auth with matching string UIDs and bcrypt hashes. Use a repeatable migration command that previews counts by default, writes only with `--apply`, and verifies destination counts afterward.

## Application cutover
Replace client authentication with Firebase Auth, replace API calls with Firestore operations, and add Firestore Security Rules for user-owned data, public community content, and moderator actions. Preserve the existing screens and user flows. Test every route against the Firebase Emulator Suite before switching production traffic. Keep MySQL unchanged until cutover is verified.

## Remaining external requirements
A Firebase project ID, a Firestore database in that project, Email/Password authentication enabled, and local Firebase admin credentials are required to upload data and verify the live application.
