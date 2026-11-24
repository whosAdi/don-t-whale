# Cloud Firestore Migration Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Transfer local MySQL data to Firestore and make the Don't Whale app use Firestore and Firebase Authentication on Spark.

**Architecture:** Preserve existing SQL IDs and relationships in top-level Firestore collections. Import bcrypt users into Firebase Auth. Replace the client API calls with Firebase SDK backed operations and enforce access in Firestore Security Rules, so the Express API is no longer needed for normal app use.

**Tech Stack:** React, Firebase JavaScript SDK, Firebase Admin SDK, MySQL2.

**Spec:** `docs/superpowers/specs/2026-11-25-firestore-migration-design.md`

## Global Constraints

- Keep the existing uncommitted UI changes.
- Do not store password hashes in Firestore.
- Preserve SQL numeric IDs in records and stringified IDs in Firestore paths.
- Use only Spark-compatible Firebase services.
- Do not run the live upload before the project and credentials are available.

## Review Focus

- Repeating the migration must not duplicate records or users.
- A failed Auth import must stop before Firestore user records are written.
- Private budget, expense, and wishlist records must not be readable by another user.
- Suspended users must not regain access through a stale token.
- Related records and counts must stay consistent after deletions and votes.

---

### Task 1: Data transfer

**Files:** `server/scripts/firestoreMigration.js`, `server/scripts/firestoreMigration.test.js`, `server/package.json`

**Interfaces:** `transformRow`, `buildAuthUser`, `readSource`, `importAuthUsers`, `uploadFirestore`, `verifyFirestore`.

- [x] Write tests for SQL decimal conversion and password hash handling.
- [x] Run the tests and confirm they fail before implementation.
- [x] Implement the preview and upload command.
- [x] Run unit tests and a local read-only preview.
- [x] Run the live upload and verify collection counts and Auth accounts.

### Task 2: Firebase client foundation

**Files:** `client/src/api/firebase.js`, `client/src/context/AuthContext.jsx`, `client/package.json`, `firestore.rules`

- [ ] Add tests for auth state, migrated UID mapping, and banned users.
- [ ] Implement Firebase initialization and Auth login, registration, logout, and password change.
- [ ] Add owner, public-content, and moderator Firestore rules.
- [ ] Verify against Firebase Emulator Suite.

### Task 3: Personal finance and catalog flows

**Files:** `client/src/api/axios.js` and focused feature modules under `client/src/api/`

- [ ] Add tests for budget, expense, wishlist, purchase, and catalog behavior.
- [ ] Replace relevant API operations with Firestore reads and writes.
- [ ] Verify corresponding screens.

### Task 4: Community and moderation flows

**Files:** `client/src/api/axios.js` and focused feature modules under `client/src/api/`

- [ ] Add tests for posts, comments, likes, votes, reports, notifications, and roles.
- [ ] Replace remaining API operations with Firestore reads and writes.
- [ ] Verify corresponding screens and admin routes.

### Task 5: Cutover

**Files:** `README.md`, Firebase config files, deployment scripts

- [x] Create Spark Firebase project, Firestore database, and enable Email/Password Auth.
- [x] Import MySQL rows and Auth users and verify counts.
- [ ] Deploy rules and indexes.
- [ ] Build and test the client against the live project.
