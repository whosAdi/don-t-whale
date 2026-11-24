const fs = require('node:fs/promises');
const { importAuthUsers, uploadFirestore, verifyFirestore } = require('./firestoreMigration');

async function main() {
    const [file, projectId] = process.argv.slice(2);
    if (!file || !projectId || process.argv.length !== 4) {
        throw new Error('Usage: node firestoreCloudImport.js SNAPSHOT.json FIREBASE_PROJECT_ID');
    }
    const source = new Map(JSON.parse(await fs.readFile(file, 'utf8')));
    const { initializeApp, applicationDefault } = require('firebase-admin/app');
    const { getAuth } = require('firebase-admin/auth');
    const { getFirestore } = require('firebase-admin/firestore');
    const app = initializeApp({ credential: applicationDefault(), projectId });
    const imported = await importAuthUsers(getAuth(app), source.get('users') || []);
    await uploadFirestore(getFirestore(app), source);
    await verifyFirestore(getFirestore(app), source);
    console.log(`Verified ${source.size} Firestore collections; imported ${imported} Firebase Auth users.`);
}

main().catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
});
