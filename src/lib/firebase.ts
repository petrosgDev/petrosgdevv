'use client';

import { getApp, getApps, initializeApp, type FirebaseApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type Auth,
  type User,
} from 'firebase/auth';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  getFirestore,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  type Firestore,
  type Unsubscribe,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import type { PortfolioBundle } from '@/data/portfolio';
import { validatePortfolioBundle } from '@/lib/portfolioSchema';
import {
  AUTHORIZED_ADMIN_EMAIL,
  isAuthorizedAdminIdentity,
  stripUndefinedDeep,
} from '@/lib/adminAccess';
import { isFirebaseConfigured } from '@/lib/firebaseConfigCheck';

let cachedApp: FirebaseApp | null = null;
let cachedDb: Firestore | null = null;
let cachedAuth: Auth | null = null;
let cachedGoogleProvider: GoogleAuthProvider | null = null;

function getFirebaseApp(): FirebaseApp {
  if (!cachedApp) {
    cachedApp = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
  }
  return cachedApp;
}

function getFirebaseDb(): Firestore {
  if (!cachedDb) {
    cachedDb = getFirestore(getFirebaseApp(), firebaseConfig.firestoreDatabaseId);
  }
  return cachedDb;
}

function getFirebaseAuth(): Auth {
  if (!cachedAuth) {
    cachedAuth = getAuth(getFirebaseApp());
  }
  return cachedAuth;
}

function getGoogleProvider(): GoogleAuthProvider {
  if (!cachedGoogleProvider) {
    cachedGoogleProvider = new GoogleAuthProvider();
    cachedGoogleProvider.setCustomParameters({
      prompt: 'select_account',
    });
  }
  return cachedGoogleProvider;
}

export const PORTFOLIO_COLLECTION = 'portfolio';
export const PORTFOLIO_DOC_ID = 'published';
export const PORTFOLIO_DOC_PATH = `${PORTFOLIO_COLLECTION}/${PORTFOLIO_DOC_ID}`;

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const currentUser = cachedAuth?.currentUser ?? null;
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: currentUser?.uid,
      email: currentUser?.email,
      emailVerified: currentUser?.emailVerified,
      isAnonymous: currentUser?.isAnonymous,
      tenantId: currentUser?.tenantId,
      providerInfo:
        currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export { isFirebaseConfigured };

let connectionTested = false;

export async function testFirestoreConnection(): Promise<void> {
  if (connectionTested || typeof window === 'undefined' || !isFirebaseConfigured()) {
    return;
  }
  connectionTested = true;
  try {
    await getDocFromServer(doc(getFirebaseDb(), 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

export function isAuthorizedAdminUser(user: User | null | undefined): boolean {
  return isAuthorizedAdminIdentity(user);
}

export async function signInAdminWithGoogle(): Promise<User> {
  const result = await signInWithPopup(getFirebaseAuth(), getGoogleProvider());
  return result.user;
}

export async function signOutAdmin(): Promise<void> {
  await signOut(getFirebaseAuth());
}

export function getFirebaseProjectInfo(): {
  configured: boolean;
  projectId: string;
  authDomain: string;
  databaseId: string;
} {
  return {
    configured: isFirebaseConfigured(),
    projectId: firebaseConfig.projectId || '',
    authDomain: firebaseConfig.authDomain || '',
    databaseId: firebaseConfig.firestoreDatabaseId || '(default)',
  };
}

export async function getFirebaseAdminIdToken(): Promise<string | null> {
  const currentUser = getFirebaseAuth().currentUser;
  if (!currentUser) return null;
  try {
    return await currentUser.getIdToken();
  } catch {
    return null;
  }
}

export function subscribeAdminAuth(callback: (user: User | null) => void): Unsubscribe {
  return onAuthStateChanged(getFirebaseAuth(), callback);
}

export interface PublishedPortfolioSnapshot {
  data: PortfolioBundle;
  updatedAt: string | null;
  isCustomized: boolean;
}

function extractIsoTimestamp(value: unknown): string | null {
  if (value instanceof Timestamp) {
    return value.toDate().toISOString();
  }
  if (typeof value === 'string' && value.trim()) {
    return value;
  }
  if (
    value &&
    typeof value === 'object' &&
    'toDate' in value &&
    typeof (value as { toDate: () => Date }).toDate === 'function'
  ) {
    try {
      return (value as { toDate: () => Date }).toDate().toISOString();
    } catch {
      return null;
    }
  }
  return null;
}

export function subscribePublishedPortfolio(
  onUpdate: (snapshot: PublishedPortfolioSnapshot | null) => void,
  onError?: (error: Error) => void
): Unsubscribe {
  if (!isFirebaseConfigured()) {
    onUpdate(null);
    return () => {};
  }

  const ref = doc(getFirebaseDb(), PORTFOLIO_COLLECTION, PORTFOLIO_DOC_ID);
  return onSnapshot(
    ref,
    (snap) => {
      if (!snap.exists()) {
        onUpdate(null);
        return;
      }
      const raw = snap.data();
      const validated = validatePortfolioBundle(raw);
      if (validated.ok) {
        const resolvedUpdatedAt =
          extractIsoTimestamp(raw.updatedAt) ??
          (snap.metadata.hasPendingWrites ? new Date().toISOString() : null);
        onUpdate({
          data: validated.data,
          updatedAt: resolvedUpdatedAt,
          isCustomized: true,
        });
      } else {
        onUpdate(null);
      }
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.GET, PORTFOLIO_DOC_PATH);
      } catch (wrapped) {
        if (onError) {
          onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
        }
      }
    }
  );
}

export async function savePublishedPortfolio(
  bundle: PortfolioBundle,
  user: User
): Promise<{ data: PortfolioBundle; updatedAt: string }> {
  if (!isAuthorizedAdminUser(user)) {
    throw new Error(`Access denied. Only ${AUTHORIZED_ADMIN_EMAIL} can update this portfolio.`);
  }

  const validated = validatePortfolioBundle(bundle);
  if (!validated.ok) {
    throw new Error(validated.errors[0] || 'Please fix validation errors before saving.');
  }

  const cleanBundle = stripUndefinedDeep(validated.data);
  const ref = doc(getFirebaseDb(), PORTFOLIO_COLLECTION, PORTFOLIO_DOC_ID);

  let exists = false;
  try {
    const existingSnap = await getDoc(ref);
    exists = existingSnap.exists();
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, PORTFOLIO_DOC_PATH);
  }

  if (exists) {
    try {
      await updateDoc(ref, {
        ...cleanBundle,
        updatedByUid: user.uid,
        updatedByEmail: AUTHORIZED_ADMIN_EMAIL,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, PORTFOLIO_DOC_PATH);
    }
  } else {
    try {
      await setDoc(ref, {
        ...cleanBundle,
        updatedByUid: user.uid,
        updatedByEmail: AUTHORIZED_ADMIN_EMAIL,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, PORTFOLIO_DOC_PATH);
    }
  }

  return {
    data: cleanBundle,
    updatedAt: new Date().toISOString(),
  };
}

export async function resetPublishedPortfolio(user: User): Promise<void> {
  if (!isAuthorizedAdminUser(user)) {
    throw new Error(`Access denied. Only ${AUTHORIZED_ADMIN_EMAIL} can reset this portfolio.`);
  }

  const ref = doc(getFirebaseDb(), PORTFOLIO_COLLECTION, PORTFOLIO_DOC_ID);
  try {
    await deleteDoc(ref);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, PORTFOLIO_DOC_PATH);
  }
}

export interface ContactMessageRecord {
  id: string;
  name: string;
  email: string;
  subject: string;
  message: string;
  status: 'unread' | 'read';
  createdAt: string | null;
}

export const MESSAGES_COLLECTION = 'messages';

export async function sendContactMessageToFirestore(values: {
  name: string;
  email: string;
  subject: string;
  message: string;
}): Promise<void> {
  if (!isFirebaseConfigured()) {
    throw new Error('Firebase is not configured.');
  }

  await addDoc(collection(getFirebaseDb(), MESSAGES_COLLECTION), {
    name: values.name.trim(),
    email: values.email.trim(),
    subject: values.subject.trim(),
    message: values.message.trim(),
    status: 'unread',
    createdAt: serverTimestamp(),
  });
}

export function subscribeContactMessages(
  onUpdate: (messages: ContactMessageRecord[]) => void,
  onError?: (error: Error) => void
): Unsubscribe {
  if (!isFirebaseConfigured()) {
    onUpdate([]);
    return () => {};
  }

  const q = query(collection(getFirebaseDb(), MESSAGES_COLLECTION), orderBy('createdAt', 'desc'));
  return onSnapshot(
    q,
    (snap) => {
      const records: ContactMessageRecord[] = snap.docs.map((d) => {
        const raw = d.data();
        return {
          id: d.id,
          name: typeof raw.name === 'string' ? raw.name : '',
          email: typeof raw.email === 'string' ? raw.email : '',
          subject: typeof raw.subject === 'string' ? raw.subject : '',
          message: typeof raw.message === 'string' ? raw.message : '',
          status: raw.status === 'read' ? 'read' : 'unread',
          createdAt: extractIsoTimestamp(raw.createdAt),
        };
      });
      onUpdate(records);
    },
    (error) => {
      if (onError) {
        onError(error instanceof Error ? error : new Error(String(error)));
      }
    }
  );
}

export async function markContactMessageStatus(
  id: string,
  status: 'read' | 'unread'
): Promise<void> {
  await updateDoc(doc(getFirebaseDb(), MESSAGES_COLLECTION, id), { status });
}

export async function deleteContactMessage(id: string): Promise<void> {
  await deleteDoc(doc(getFirebaseDb(), MESSAGES_COLLECTION, id));
}

export { AUTHORIZED_ADMIN_EMAIL };
