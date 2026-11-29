import { initializeApp, getApps, FirebaseApp } from 'firebase/app';
import {
  getFirestore,
  collection,
  getDocs,
  doc,
  getDoc,
  setDoc,
  updateDoc,
  deleteDoc,
  writeBatch,
  onSnapshot,
  serverTimestamp,
  collectionGroup,
  Firestore,
  QuerySnapshot,
  DocumentData,
} from 'firebase/firestore';
import {
  getAuth,
  signInWithEmailAndPassword,
  signInWithPopup,
  GoogleAuthProvider,
  signOut,
  onAuthStateChanged,
  sendPasswordResetEmail,
  User,
} from 'firebase/auth';
import {
  FirebaseConnectionConfig,
  TokenUsageRecord,
  UserProfile,
  GlobalCacheEntry,
  AIModelPricing,
} from '../types';
import bundledConfig from '../firebaseConfig.json';

const STORAGE_KEY_FIREBASE_CONFIG = 'save_vocab_firebase_config_v2';

let activeFirebaseApp: FirebaseApp | null = null;
let activeFirestore: Firestore | null = null;

export function getEffectiveFirebaseConfig(): FirebaseConnectionConfig | null {
  // 1. Check bundled file first if user edited it
  if (bundledConfig && bundledConfig.projectId && bundledConfig.apiKey) {
    return {
      apiKey: bundledConfig.apiKey.trim(),
      authDomain: (bundledConfig.authDomain || '').trim(),
      projectId: bundledConfig.projectId.trim(),
      storageBucket: (bundledConfig.storageBucket || '').trim(),
      messagingSenderId: (bundledConfig.messagingSenderId || '').trim(),
      appId: (bundledConfig.appId || '').trim(),
      usersCollectionName: 'users',
      tokenUsageSubcollectionName: 'tokenUsage',
    };
  }

  // 2. Check localStorage
  try {
    const raw = localStorage.getItem(STORAGE_KEY_FIREBASE_CONFIG);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed.projectId && parsed.apiKey) {
        return parsed;
      }
    }
  } catch (e) {
    console.error('Failed to parse stored Firebase config:', e);
  }

  return null;
}

export function saveStoredFirebaseConfig(config: FirebaseConnectionConfig): void {
  try {
    localStorage.setItem(STORAGE_KEY_FIREBASE_CONFIG, JSON.stringify(config));
    activeFirebaseApp = null;
    activeFirestore = null;
  } catch (e) {
    console.error('Failed to save Firebase config to storage:', e);
  }
}

export function clearStoredFirebaseConfig(): void {
  try {
    localStorage.removeItem(STORAGE_KEY_FIREBASE_CONFIG);
    activeFirebaseApp = null;
    activeFirestore = null;
  } catch (e) {
    console.error('Failed to clear Firebase config:', e);
  }
}

export function getInitializedFirebaseApp(config: FirebaseConnectionConfig): FirebaseApp {
  if (activeFirebaseApp) {
    return activeFirebaseApp;
  }

  const appName = `save-vocab-${config.projectId}`;
  const existingApps = getApps();
  const existingApp = existingApps.find(app => app.name === appName);

  if (existingApp) {
    activeFirebaseApp = existingApp;
  } else {
    activeFirebaseApp = initializeApp(
      {
        apiKey: config.apiKey,
        authDomain: config.authDomain,
        projectId: config.projectId,
        storageBucket: config.storageBucket,
        messagingSenderId: config.messagingSenderId,
        appId: config.appId,
      },
      appName
    );
  }

  return activeFirebaseApp;
}

export function getInitializedFirestore(config: FirebaseConnectionConfig): Firestore {
  if (activeFirestore && activeFirebaseApp) {
    return activeFirestore;
  }

  const app = getInitializedFirebaseApp(config);
  activeFirestore = getFirestore(app);
  return activeFirestore;
}

/**
 * Parses any Firestore timestamp, string, or number to a standard JS Date or null
 */
function parseTimestamp(raw: any): Date | null {
  if (!raw) return null;
  if (raw instanceof Date) return raw;
  if (typeof raw.toDate === 'function') {
    try {
      return raw.toDate();
    } catch {
      return null;
    }
  }
  if (typeof raw.seconds === 'number') {
    return new Date(raw.seconds * 1000);
  }
  if (typeof raw === 'string' || typeof raw === 'number') {
    const d = new Date(raw);
    if (!isNaN(d.getTime())) return d;
  }
  return null;
}

/**
 * Fetches all tokenUsage records strictly from Firestore using the public Collection Group rule:
 * match /{path=**}/tokenUsage/{tokenId} { allow read: if true; }
 */
export async function fetchLiveTokenLogs(
  config: FirebaseConnectionConfig
): Promise<{ records: TokenUsageRecord[]; users: UserProfile[] }> {
  const db = getInitializedFirestore(config);
  const usersColName = config.usersCollectionName || 'users';
  const tokenSubcolName = config.tokenUsageSubcollectionName || 'tokenUsage';

  const userCache = new Map<string, UserProfile>();
  const allRecords: TokenUsageRecord[] = [];

  try {
    // 1. Query tokenUsage via Collection Group
    const tokenGroupRef = collectionGroup(db, tokenSubcolName);
    const tokenSnapshot = await getDocs(tokenGroupRef);

    const userIdsToFetch = new Set<string>();

    tokenSnapshot.forEach(logDoc => {
      const logData = logDoc.data();
      
      // Document path in Firestore is /users/{userId}/tokenUsage/{logId}
      const parentUserDoc = logDoc.ref.parent.parent;
      const userId = parentUserDoc?.id || logData.userId || null;

      const inputTokens = typeof logData.inputTokens === 'number' ? logData.inputTokens : null;
      const outputTokens = typeof logData.outputTokens === 'number' ? logData.outputTokens : null;
      const totalTokens = typeof logData.totalTokens === 'number'
        ? logData.totalTokens
        : (inputTokens !== null && outputTokens !== null ? inputTokens + outputTokens : null);

      // Model name from log
      const modelName =
        logData.modelName ??
        logData.model_name ??
        logData.model ??
        logData.aiModel ??
        logData.ai_model ??
        logData.modelUsed ??
        null;

      // User name from log directly
      const directUserName = logData.userName || logData.name || null;
      if (directUserName && userId && !userCache.has(userId)) {
        userCache.set(userId, {
          id: userId,
          name: directUserName,
          email: logData.userEmail || undefined,
        });
      } else if (userId && !userCache.has(userId)) {
        userIdsToFetch.add(userId);
      }

      allRecords.push({
        id: logDoc.id,
        userId: userId || undefined,
        userName: directUserName || null,
        userEmail: logData.userEmail || null,
        actionType: logData.actionType || null,
        modelName: modelName || null,
        inputTokens,
        outputTokens,
        totalTokens,
        timestamp: parseTimestamp(logData.timestamp),
      });
    });

    // 2. Try to resolve missing user names from /users/{userId} if permitted
    for (const uId of userIdsToFetch) {
      try {
        const userDocRef = doc(db, usersColName, uId);
        const userSnap = await getDoc(userDocRef);
        if (userSnap.exists()) {
          const uData = userSnap.data();
          const resolvedName = uData.name || uData.displayName || uData.userName || null;
          if (resolvedName) {
            userCache.set(uId, {
              id: uId,
              name: resolvedName,
              email: uData.email,
            });
          }
        }
      } catch {
        // Restricted by user rule #1 - will show null / not found as requested
      }
    }

    // 3. Update records with any resolved user names from the cache
    for (const record of allRecords) {
      if (record.userId && userCache.has(record.userId)) {
        const cached = userCache.get(record.userId)!;
        record.userName = cached.name;
        if (cached.email && !record.userEmail) {
          record.userEmail = cached.email;
        }
      }
    }

    // Sort descending by timestamp
    allRecords.sort((a, b) => {
      const timeA = a.timestamp ? a.timestamp.getTime() : 0;
      const timeB = b.timestamp ? b.timestamp.getTime() : 0;
      return timeB - timeA;
    });

    return {
      records: allRecords,
      users: Array.from(userCache.values()),
    };
  } catch (error: any) {
    console.error('Error fetching live token logs from Firestore:', error);
    throw new Error(
      error?.message ||
      'Failed to fetch token logs from Firestore. Please verify project credentials and collection group rules.'
    );
  }
}

export function getTempAuthUser(config: FirebaseConnectionConfig): User | null {
  const app = getInitializedFirebaseApp(config);
  return getAuth(app).currentUser;
}

export async function signInTempWithEmail(
  config: FirebaseConnectionConfig,
  email: string,
  password: string
): Promise<User> {
  const app = getInitializedFirebaseApp(config);
  const auth = getAuth(app);
  const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
  return cred.user;
}

export async function signInTempWithGoogle(
  config: FirebaseConnectionConfig
): Promise<User> {
  const app = getInitializedFirebaseApp(config);
  const auth = getAuth(app);
  const provider = new GoogleAuthProvider();
  const cred = await signInWithPopup(auth, provider);
  return cred.user;
}

export async function signOutTempUser(config: FirebaseConnectionConfig): Promise<void> {
  const app = getInitializedFirebaseApp(config);
  const auth = getAuth(app);
  await signOut(auth);
}

export function subscribeToAuthChanges(
  config: FirebaseConnectionConfig,
  onChange: (user: User | null) => void
): () => void {
  const app = getInitializedFirebaseApp(config);
  const auth = getAuth(app);
  return onAuthStateChanged(auth, onChange);
}

export async function sendTempPasswordReset(
  config: FirebaseConnectionConfig,
  email: string
): Promise<void> {
  const app = getInitializedFirebaseApp(config);
  const auth = getAuth(app);
  await sendPasswordResetEmail(auth, email.trim());
}

export function formatFirebaseAuthError(err: any): string {
  const code = err?.code || '';
  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Invalid email or password. Please check your credentials and try again.';
    case 'auth/invalid-email':
      return 'Please enter a valid email address.';
    case 'auth/user-disabled':
      return 'This account has been disabled in Firebase Authentication.';
    case 'auth/too-many-requests':
      return 'Too many failed attempts. Please wait a moment and try again.';
    case 'auth/popup-closed-by-user':
      return 'Google sign-in popup was closed before completing.';
    case 'auth/popup-blocked':
      return 'Sign-in popup was blocked by your browser. Please allow popups for this site.';
    case 'auth/unauthorized-domain': {
      const host = typeof window !== 'undefined' ? window.location.hostname : 'this domain';
      return `Domain "${host}" is not authorized for Firebase Auth yet. Add it under Firebase Console → Authentication → Settings → Authorized domains.`;
    }
    case 'auth/network-request-failed':
      return 'Network error while contacting Firebase Authentication. Please check your connection.';
    default:
      return err?.message || 'Authentication failed. Please try again.';
  }
}

export interface AllowedAdminAccount {
  email: string;
  uid: string;
}

export const ALLOWED_ADMIN_ACCOUNTS: AllowedAdminAccount[] = [
  {
    email: 'contactoyalieul@gmail.com',
    uid: 'OOtrVdlsARWHiF6ole2JvbfPgd02',
  },
];

export function isAllowedAdminEmail(email: string | null | undefined): boolean {
  const normalized = (email || '').trim().toLowerCase();
  if (!normalized) return false;
  return ALLOWED_ADMIN_ACCOUNTS.some(
    (admin) => admin.email.trim().toLowerCase() === normalized
  );
}

export function isAuthorizedAdminUser(user: User | null): boolean {
  if (!user) return false;
  const normalizedEmail = (user.email || '').trim().toLowerCase();
  return ALLOWED_ADMIN_ACCOUNTS.some(
    (admin) =>
      admin.uid === user.uid &&
      normalizedEmail === admin.email.trim().toLowerCase()
  );
}

const KNOWN_GLOBAL_CACHE_KEYS = new Set([
  'word',
  'phrase',
  'title',
  'category',
  'pronunciation',
  'partOfSpeech',
  'definition',
  'meaning',
  'example',
  'synonym',
  'synonyms',
  'antonym',
  'antonyms',
  'connotation',
  'usageNote',
  'collocations',
  'registers',
  'prepositions',
  'translations',
  'verbForms',
  'wordFamily',
]);

function mapGlobalCacheDoc(
  docId: string,
  docPath: string,
  data: DocumentData,
  folder: 'word' | 'phrase'
): GlobalCacheEntry {
  const extraFields: Record<string, unknown> = {};
  for (const [key, val] of Object.entries(data)) {
    if (!KNOWN_GLOBAL_CACHE_KEYS.has(key) && val !== undefined && val !== null) {
      extraFields[key] = val;
    }
  }

  const resolvedWord =
    (typeof data.word === 'string' && data.word.trim()) ||
    (typeof data.phrase === 'string' && data.phrase.trim()) ||
    (typeof data.title === 'string' && data.title.trim()) ||
    docId;

  const resolvedCategory =
    (typeof data.category === 'string' && data.category.trim()) ||
    (folder === 'phrase' ? 'Phrase' : 'Word');

  return {
    id: docId,
    folder,
    docPath,
    word: resolvedWord,
    category: resolvedCategory,
    pronunciation: typeof data.pronunciation === 'string' ? data.pronunciation : undefined,
    partOfSpeech: typeof data.partOfSpeech === 'string' ? data.partOfSpeech : undefined,
    definition:
      typeof data.definition === 'string'
        ? data.definition
        : typeof data.meaning === 'string'
        ? data.meaning
        : undefined,
    example: typeof data.example === 'string' ? data.example : undefined,
    synonym: data.synonym ?? data.synonyms,
    antonym: data.antonym ?? data.antonyms,
    connotation: typeof data.connotation === 'string' ? data.connotation : undefined,
    usageNote: typeof data.usageNote === 'string' ? data.usageNote : undefined,
    collocations: Array.isArray(data.collocations) ? data.collocations.map(String) : undefined,
    registers: Array.isArray(data.registers) ? data.registers.map(String) : undefined,
    prepositions: Array.isArray(data.prepositions) ? data.prepositions : undefined,
    translations: Array.isArray(data.translations) ? data.translations : undefined,
    verbForms:
      data.verbForms && typeof data.verbForms === 'object' ? data.verbForms : null,
    wordFamily:
      data.wordFamily && typeof data.wordFamily === 'object' ? data.wordFamily : null,
    extraFields: Object.keys(extraFields).length > 0 ? extraFields : undefined,
  };
}

/**
 * Fetches all word and phrase entries from Firestore globalCache
 * Supports both subcollections under globalCache/* /word & globalCache/* /phrase
 * (e.g. globalCache/data/word/{id}, globalCache/v1/phrase/{id}) via collectionGroup
 * as well as direct collections or documents under globalCache.
 */
export async function fetchGlobalCacheEntries(
  config: FirebaseConnectionConfig
): Promise<{
  entries: GlobalCacheEntry[];
  wordCount: number;
  phraseCount: number;
}> {
  const db = getInitializedFirestore(config);
  const entryMap = new Map<string, GlobalCacheEntry>();
  let permissionDeniedErrors = 0;
  let totalQueriesAttempted = 0;

  const ingestSnapshot = (
    snap: QuerySnapshot<DocumentData>,
    defaultFolder: 'word' | 'phrase',
    requireGlobalCachePrefix: boolean
  ) => {
    snap.forEach((docSnap) => {
      const path = docSnap.ref.path;
      if (requireGlobalCachePrefix && !path.startsWith('globalCache/')) {
        return;
      }
      const data = docSnap.data();
      if (!data || Object.keys(data).length === 0) {
        return;
      }
      const inferredFolder: 'word' | 'phrase' =
        defaultFolder === 'phrase' ||
        String(data.category || '').toLowerCase() === 'phrase' ||
        path.includes('/phrase/')
          ? 'phrase'
          : 'word';

      entryMap.set(path, mapGlobalCacheDoc(docSnap.id, path, data, inferredFolder));
    });
  };

  const tryQuery = async (
    label: string,
    fn: () => Promise<QuerySnapshot<DocumentData>>,
    defaultFolder: 'word' | 'phrase',
    requirePrefix: boolean
  ) => {
    totalQueriesAttempted += 1;
    try {
      const snap = await fn();
      ingestSnapshot(snap, defaultFolder, requirePrefix);
    } catch (err: any) {
      const msg = String(err?.message || '').toLowerCase();
      if (err?.code === 'permission-denied' || msg.includes('permission') || msg.includes('insufficient')) {
        permissionDeniedErrors += 1;
      } else {
        console.warn(`Global Cache query (${label}) failed:`, err);
      }
    }
  };

  // 1. Primary: Collection Group queries for 'word' and 'phrase' subcollections under globalCache/*
  await Promise.all([
    tryQuery('collectionGroup:word', () => getDocs(collectionGroup(db, 'word')), 'word', true),
    tryQuery('collectionGroup:phrase', () => getDocs(collectionGroup(db, 'phrase')), 'phrase', true),
    tryQuery('collectionGroup:words', () => getDocs(collectionGroup(db, 'words')), 'word', true),
    tryQuery('collectionGroup:phrases', () => getDocs(collectionGroup(db, 'phrases')), 'phrase', true),
  ]);

  // 2. Fallback: Check direct documents inside /globalCache and probe any parent doc's /word & /phrase subcollections
  if (entryMap.size === 0) {
    try {
      totalQueriesAttempted += 1;
      const rootSnap = await getDocs(collection(db, 'globalCache'));
      const parentDocIds: string[] = [];

      rootSnap.forEach((docSnap) => {
        parentDocIds.push(docSnap.id);
        const data = docSnap.data();
        if (data && (data.word || data.phrase || data.definition || data.translations)) {
          const cat = String(data.category || '').toLowerCase();
          const folder: 'word' | 'phrase' = cat === 'phrase' ? 'phrase' : 'word';
          entryMap.set(
            docSnap.ref.path,
            mapGlobalCacheDoc(docSnap.id, docSnap.ref.path, data, folder)
          );
        }
      });

      if (parentDocIds.length > 0) {
        await Promise.all(
          parentDocIds.flatMap((parentId) => [
            tryQuery(
              `globalCache/${parentId}/word`,
              () => getDocs(collection(db, 'globalCache', parentId, 'word')),
              'word',
              false
            ),
            tryQuery(
              `globalCache/${parentId}/phrase`,
              () => getDocs(collection(db, 'globalCache', parentId, 'phrase')),
              'phrase',
              false
            ),
          ])
        );
      }
    } catch (err: any) {
      const msg = String(err?.message || '').toLowerCase();
      if (err?.code === 'permission-denied' || msg.includes('permission') || msg.includes('insufficient')) {
        permissionDeniedErrors += 1;
      }
    }
  }

  if (entryMap.size === 0 && permissionDeniedErrors > 0 && permissionDeniedErrors === totalQueriesAttempted) {
    const err = new Error(
      'Missing or insufficient permissions to read /globalCache (and its word/phrase subcollections).'
    ) as Error & { code?: string };
    err.code = 'permission-denied';
    throw err;
  }

  const entries = Array.from(entryMap.values()).sort((a, b) =>
    a.word.localeCompare(b.word)
  );

  let wordCount = 0;
  let phraseCount = 0;
  for (const item of entries) {
    if (item.folder === 'phrase') phraseCount += 1;
    else wordCount += 1;
  }

  return {
    entries,
    wordCount,
    phraseCount,
  };
}

const VALID_PROVIDERS = new Set(['Google', 'OpenAI', 'Anthropic', 'DeepSeek', 'Custom']);

function mapModelInfoSnapshot(snap: QuerySnapshot<DocumentData>): AIModelPricing[] {
  const list: AIModelPricing[] = [];

  snap.forEach((docSnap) => {
    const path = docSnap.ref.path;
    if (!path.startsWith('adminStuff/')) return;

    const data = docSnap.data();
    if (!data || !data.name) return;

    const rawProvider = String(data.provider || 'Google');
    const provider = (
      VALID_PROVIDERS.has(rawProvider) ? rawProvider : 'Custom'
    ) as AIModelPricing['provider'];

    list.push({
      id: typeof data.id === 'string' && data.id.trim() ? data.id.trim() : docSnap.id,
      name: String(data.name).trim(),
      provider,
      inputPricePerMillion:
        typeof data.inputPricePerMillion === 'number' ? data.inputPricePerMillion : 0,
      outputPricePerMillion:
        typeof data.outputPricePerMillion === 'number' ? data.outputPricePerMillion : 0,
      isDefault: Boolean(data.isDefault),
      docPath: path,
      updatedBy: typeof data.updatedBy === 'string' ? data.updatedBy : undefined,
      description: typeof data.description === 'string' ? data.description : undefined,
    });
  });

  list.sort((a, b) => {
    if (a.isDefault && !b.isDefault) return -1;
    if (!a.isDefault && b.isDefault) return 1;
    return a.name.localeCompare(b.name);
  });

  return list;
}

export function subscribeToModelInfo(
  config: FirebaseConnectionConfig,
  onUpdate: (models: AIModelPricing[]) => void,
  onError?: (error: Error) => void
): () => void {
  const db = getInitializedFirestore(config);
  const groupRef = collectionGroup(db, 'modelInfo');

  return onSnapshot(
    groupRef,
    (snapshot) => {
      onUpdate(mapModelInfoSnapshot(snapshot));
    },
    (err) => {
      console.error('Error subscribing to adminStuff/modelInfo:', err);
      onError?.(err);
    }
  );
}

export async function fetchModelInfoList(
  config: FirebaseConnectionConfig
): Promise<AIModelPricing[]> {
  const db = getInitializedFirestore(config);
  const snapshot = await getDocs(collectionGroup(db, 'modelInfo'));
  return mapModelInfoSnapshot(snapshot);
}

function buildModelDocId(name: string, existingModels: AIModelPricing[]): string {
  const baseSlug =
    name
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9._-]+/g, '-')
      .replace(/^-+|-+$/g, '') || `model-${Date.now()}`;

  const taken = new Set(existingModels.map((m) => m.id));
  if (!taken.has(baseSlug)) return baseSlug;
  return `${baseSlug}-${Date.now()}`;
}

export async function saveModelInfoToFirestore(
  config: FirebaseConnectionConfig,
  input: {
    id?: string;
    docPath?: string;
    name: string;
    provider: AIModelPricing['provider'];
    inputPricePerMillion: number;
    outputPricePerMillion: number;
    description?: string;
    isDefault?: boolean;
  },
  existingModels: AIModelPricing[],
  userEmail?: string | null
): Promise<void> {
  const db = getInitializedFirestore(config);
  const isNew = !input.docPath;
  const docId = isNew
    ? buildModelDocId(input.name, existingModels)
    : input.id || input.docPath!.split('/').pop() || buildModelDocId(input.name, existingModels);

  const targetRef = input.docPath
    ? doc(db, input.docPath)
    : doc(db, 'adminStuff', 'default', 'modelInfo', docId);

  const shouldBeDefault =
    input.isDefault !== undefined ? input.isDefault : existingModels.length === 0;

  const batch = writeBatch(db);
  batch.set(
    doc(db, 'adminStuff', 'default'),
    {
      registry: 'modelInfo',
      updatedAt: serverTimestamp(),
    },
    { merge: true }
  );
  batch.set(
    targetRef,
    {
      id: docId,
      name: input.name.trim(),
      provider: input.provider,
      inputPricePerMillion: input.inputPricePerMillion,
      outputPricePerMillion: input.outputPricePerMillion,
      description: input.description?.trim() || '',
      isDefault: shouldBeDefault,
      updatedBy: userEmail || '',
      updatedAt: serverTimestamp(),
    },
    { merge: true }
  );

  await batch.commit();
}

export async function setDefaultModelInFirestore(
  config: FirebaseConnectionConfig,
  targetModelId: string,
  currentModels: AIModelPricing[]
): Promise<void> {
  const db = getInitializedFirestore(config);
  const batch = writeBatch(db);

  for (const m of currentModels) {
    const ref = m.docPath
      ? doc(db, m.docPath)
      : doc(db, 'adminStuff', 'default', 'modelInfo', m.id);
    batch.update(ref, {
      isDefault: m.id === targetModelId,
      updatedAt: serverTimestamp(),
    });
  }

  await batch.commit();
}

export async function deleteModelInfoFromFirestore(
  config: FirebaseConnectionConfig,
  targetModel: AIModelPricing,
  remainingModels: AIModelPricing[]
): Promise<void> {
  const db = getInitializedFirestore(config);
  const targetRef = targetModel.docPath
    ? doc(db, targetModel.docPath)
    : doc(db, 'adminStuff', 'default', 'modelInfo', targetModel.id);

  await deleteDoc(targetRef);

  if (targetModel.isDefault && remainingModels.length > 0) {
    const nextDefault = remainingModels[0];
    const nextRef = nextDefault.docPath
      ? doc(db, nextDefault.docPath)
      : doc(db, 'adminStuff', 'default', 'modelInfo', nextDefault.id);
    await updateDoc(nextRef, {
      isDefault: true,
      updatedAt: serverTimestamp(),
    });
  }
}
