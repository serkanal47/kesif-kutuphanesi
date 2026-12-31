import { FirebaseApp, getApps, initializeApp } from 'firebase/app';
import { Auth, getAuth, onAuthStateChanged, signInAnonymously } from 'firebase/auth';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  Firestore,
  getDocs,
  getFirestore,
  onSnapshot,
  query,
  Unsubscribe,
} from 'firebase/firestore';
import {
  AddedDiscoveryItem,
  AppUser,
  DeletedWord,
  DiscoveryCard,
  NewDiscoveryCard,
} from '../types';
import { APP_COLLECTION_ID, getFirebaseEnvConfig } from './configService';

let app: FirebaseApp | null = null;
let auth: Auth | null = null;
let db: Firestore | null = null;
let firebaseReady = false;

const initFirebaseIfConfigured = () => {
  if (firebaseReady) return;
  const config = getFirebaseEnvConfig();
  if (!config) return;

  try {
    app = getApps().length > 0 ? getApps()[0] : initializeApp(config);
    auth = getAuth(app);
    db = getFirestore(app);
    firebaseReady = true;
  } catch (err) {
    console.warn('Firebase başlatılamadı, Yerel Kalıcı Mod aktif:', err);
    firebaseReady = false;
  }
};

initFirebaseIfConfigured();

export const isFirebaseEnabled = (): boolean => firebaseReady && Boolean(auth && db);

export const initFirebaseAuth = (
  onUserChange: (user: AppUser) => void,
): (() => void) => {
  if (!isFirebaseEnabled() || !auth) {
    onUserChange({ uid: 'local_user', isAnonymous: true });
    return () => {};
  }

  signInAnonymously(auth).catch((err) => {
    console.warn('Anonim oturum hatası, yerel moda geçiliyor:', err);
    onUserChange({ uid: 'local_user', isAnonymous: true });
  });

  return onAuthStateChanged(auth, (usr) => {
    if (usr) {
      onUserChange({ uid: usr.uid, isAnonymous: usr.isAnonymous });
    } else {
      onUserChange({ uid: 'local_user', isAnonymous: true });
    }
  });
};

const userSubCollection = (uid: string, sub: 'known_cards' | 'deleted_words' | 'added_discovery') => {
  if (!db) throw new Error('Firestore başlatılmadı.');
  return collection(db, 'artifacts', APP_COLLECTION_ID, 'users', uid, sub);
};

const userSubDoc = (
  uid: string,
  sub: 'known_cards' | 'deleted_words' | 'added_discovery',
  docId: string,
) => {
  if (!db) throw new Error('Firestore başlatılmadı.');
  return doc(db, 'artifacts', APP_COLLECTION_ID, 'users', uid, sub, docId);
};

export const subscribeToUserCloudData = (
  uid: string,
  handlers: {
    onKnownCards: (cards: DiscoveryCard[]) => void;
    onDeletedWords: (words: DeletedWord[]) => void;
    onAddedDiscovery: (items: AddedDiscoveryItem[]) => void;
  },
): Unsubscribe => {
  if (!isFirebaseEnabled() || uid === 'local_user') {
    return () => {};
  }

  const unsubKnown = onSnapshot(
    query(userSubCollection(uid, 'known_cards')),
    (snap) => {
      handlers.onKnownCards(
        snap.docs.map((d) => ({ ...(d.data() as NewDiscoveryCard), id: d.id })),
      );
    },
    (err) => console.warn('Firestore known_cards dinleme hatası:', err),
  );

  const unsubDeleted = onSnapshot(
    query(userSubCollection(uid, 'deleted_words')),
    (snap) => {
      handlers.onDeletedWords(
        snap.docs.map((d) => ({ ...(d.data() as DeletedWord), id: d.id })),
      );
    },
    (err) => console.warn('Firestore deleted_words dinleme hatası:', err),
  );

  const unsubAdded = onSnapshot(
    query(userSubCollection(uid, 'added_discovery')),
    (snap) => {
      handlers.onAddedDiscovery(
        snap.docs.map((d) => ({ ...(d.data() as Omit<AddedDiscoveryItem, 'id'>), id: d.id })),
      );
    },
    (err) => console.warn('Firestore added_discovery dinleme hatası:', err),
  );

  return () => {
    unsubKnown();
    unsubDeleted();
    unsubAdded();
  };
};

export const cloudAddKnownCard = (uid: string, card: NewDiscoveryCard) =>
  addDoc(userSubCollection(uid, 'known_cards'), card);

export const cloudDeleteKnownCard = (uid: string, docId: string) =>
  deleteDoc(userSubDoc(uid, 'known_cards', docId));

export const cloudAddDeletedWord = (uid: string, item: Omit<DeletedWord, 'id'>) =>
  addDoc(userSubCollection(uid, 'deleted_words'), item);

export const cloudDeleteDeletedWord = (uid: string, docId: string) =>
  deleteDoc(userSubDoc(uid, 'deleted_words', docId));

export const cloudAddDiscoveryItem = (
  uid: string,
  item: Omit<AddedDiscoveryItem, 'id'>,
) => addDoc(userSubCollection(uid, 'added_discovery'), item);

export const cloudDeleteDiscoveryItem = (uid: string, docId: string) =>
  deleteDoc(userSubDoc(uid, 'added_discovery', docId));

export const cloudResetKnownCards = async (uid: string) => {
  const snap = await getDocs(query(userSubCollection(uid, 'known_cards')));
  await Promise.all(
    snap.docs.map((d) => deleteDoc(userSubDoc(uid, 'known_cards', d.id))),
  );
};
