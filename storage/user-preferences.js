import { getFirebaseDb } from "../config/firebase-admin.js";

const DEFAULT_PREFERENCES = Object.freeze({
  responseLength: "concise",
  tone: "natural",
  useMemory: true
});

const ALLOWED_RESPONSE_LENGTHS = new Set(["concise", "standard", "detailed"]);
const ALLOWED_TONES = new Set(["natural", "professional", "friendly"]);

function normalizePreferences(input = {}) {
  return {
    responseLength: ALLOWED_RESPONSE_LENGTHS.has(input.responseLength)
      ? input.responseLength
      : DEFAULT_PREFERENCES.responseLength,
    tone: ALLOWED_TONES.has(input.tone)
      ? input.tone
      : DEFAULT_PREFERENCES.tone,
    useMemory: typeof input.useMemory === "boolean"
      ? input.useMemory
      : DEFAULT_PREFERENCES.useMemory
  };
}

export async function getUserPreferences(userId) {
  if (!userId || typeof userId !== "string" || userId.length > 128) {
    throw new TypeError("A valid signed-in user is required.");
  }

  const snapshot = await getFirebaseDb()
    .collection("zedUserPreferences")
    .doc(userId)
    .get();

  return {
    ...DEFAULT_PREFERENCES,
    ...(snapshot.exists ? normalizePreferences(snapshot.data()) : {})
  };
}

export async function saveUserPreferences(userId, input) {
  if (!userId || typeof userId !== "string" || userId.length > 128) {
    throw new TypeError("A valid signed-in user is required.");
  }

  const preferences = normalizePreferences(input);
  const db = getFirebaseDb();
  await db.collection("zedUserPreferences").doc(userId).set({
    ...preferences,
    updatedAt: new Date().toISOString()
  }, { merge: true });

  return preferences;
}

export { DEFAULT_PREFERENCES };
