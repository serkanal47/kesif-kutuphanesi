import {
  AddedDiscoveryItem,
  AppUser,
  DeletedWord,
  DiscoveryCard,
  NewDiscoveryCard,
} from '../types';
import { APP_COLLECTION_ID, getFirebaseEnvConfig } from './configService';

type Unsubscribe = () => void;

interface FirebaseModules {
  appModule: typeof import('firebase/app');
  authModule: typeof import('firebase/auth');
  firestoreModule: typeof import('firebase/firestore');
  auth: import('firebase/auth').Auth;
  db: import('firebase/firestore').Firestore;
}

let cachedModules: FirebaseModules | null = null;
let initAttempted = false;

const loadFirebaseSync = (): FirebaseModules | null => {
  if (cachedModules) return cachedModules;
  if (initAttempted) return null;
  initAttempted = true;

  const config = getFirebaseEnvConfig();
  if (!config) return null;

  try {
    // Lazy-require Firebase only when env variables are configured,
    // avoiding unnecessary module overhead or Hermes auth registration warnings in local mode.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const appModule = require('firebase/app') as typeof import('firebase/app');
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const authModule = require('firebase/auth') as typeof import('firebase/auth');
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const firestoreModule = require('firebase/firestore') as typeof import('firebase/firestore');

    const app =
      appModule.getApps().length > 0
        ? appModule.getApps()[0]
        : appModule.initializeApp(config);
    const auth = authModule.getAuth(app);
    const db = firestoreModule.getFirestore(app);

    cachedModules = { appModule, authModule, firestoreModule, auth, db };
    return cachedModules;
  } catch (err) {
    console.warn('Firebase başlatılamadı, Yerel Kalıcı Mod aktif:', err);
    return null;
  }
};

export const isFirebaseEnabled = (): boolean => Boolean(loadFirebaseSync());

export const initFirebaseAuth = (
  onUserChange: (user: AppUser) => void,
): Unsubscribe => {
  const fb = loadFirebaseSync();
  if (!fb) {
    onUserChange({ uid: 'local_user', isAnonymous: true });
    return () => {};
  }

  fb.authModule.signInAnonymously(fb.auth).catch((err) => {
    console.warn('Anonim oturum hatası, yerel moda geçiliyor:', err);
    onUserChange({ uid: 'local_user', isAnonymous: true });
  });

  return fb.authModule.onAuthStateChanged(fb.auth, (usr) => {
    if (usr) {
      onUserChange({ uid: usr.uid, isAnonymous: usr.isAnonymous });
    } else {
      onUserChange({ uid: 'local_user', isAnonymous: true });
    }
  });
};

const userSubCollection = (
  fb: FirebaseModules,
  uid: string,
  sub: 'known_cards' | 'deleted_words' | 'added_discovery',
) => fb.firestoreModule.collection(fb.db, 'artifacts', APP_COLLECTION_ID, 'users', uid, sub);

const userSubDoc = (
  fb: FirebaseModules,
  uid: string,
  sub: 'known_cards' | 'deleted_words' | 'added_discovery',
  docId: string,
) =>
  fb.firestoreModule.doc(fb.db, 'artifacts', APP_COLLECTION_ID, 'users', uid, sub, docId);

export const subscribeToUserCloudData = (
  uid: string,
  handlers: {
    onKnownCards: (cards: DiscoveryCard[]) => void;
    onDeletedWords: (words: DeletedWord[]) => void;
    onAddedDiscovery: (items: AddedDiscoveryItem[]) => void;
  },
): Unsubscribe => {
  const fb = loadFirebaseSync();
  if (!fb || uid === 'local_user') {
    return () => {};
  }

  const { onSnapshot, query } = fb.firestoreModule;

  const unsubKnown = onSnapshot(
    query(userSubCollection(fb, uid, 'known_cards')),
    (snap) => {
      handlers.onKnownCards(
        snap.docs.map((d) => ({ ...(d.data() as NewDiscoveryCard), id: d.id })),
      );
    },
    (err) => console.warn('Firestore known_cards dinleme hatası:', err),
  );

  const unsubDeleted = onSnapshot(
    query(userSubCollection(fb, uid, 'deleted_words')),
    (snap) => {
      handlers.onDeletedWords(
        snap.docs.map((d) => ({ ...(d.data() as DeletedWord), id: d.id })),
      );
    },
    (err) => console.warn('Firestore deleted_words dinleme hatası:', err),
  );

  const unsubAdded = onSnapshot(
    query(userSubCollection(fb, uid, 'added_discovery')),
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

export const cloudAddKnownCard = (uid: string, card: NewDiscoveryCard) => {
  const fb = loadFirebaseSync();
  if (!fb) throw new Error('Firebase etkin değil.');
  return fb.firestoreModule.addDoc(userSubCollection(fb, uid, 'known_cards'), card);
};

export const cloudDeleteKnownCard = (uid: string, docId: string) => {
  const fb = loadFirebaseSync();
  if (!fb) throw new Error('Firebase etkin değil.');
  return fb.firestoreModule.deleteDoc(userSubDoc(fb, uid, 'known_cards', docId));
};

export const cloudAddDeletedWord = (uid: string, item: Omit<DeletedWord, 'id'>) => {
  const fb = loadFirebaseSync();
  if (!fb) throw new Error('Firebase etkin değil.');
  return fb.firestoreModule.addDoc(userSubCollection(fb, uid, 'deleted_words'), item);
};

export const cloudDeleteDeletedWord = (uid: string, docId: string) => {
  const fb = loadFirebaseSync();
  if (!fb) throw new Error('Firebase etkin değil.');
  return fb.firestoreModule.deleteDoc(userSubDoc(fb, uid, 'deleted_words', docId));
};

export const cloudAddDiscoveryItem = (
  uid: string,
  item: Omit<AddedDiscoveryItem, 'id'>,
) => {
  const fb = loadFirebaseSync();
  if (!fb) throw new Error('Firebase etkin değil.');
  return fb.firestoreModule.addDoc(userSubCollection(fb, uid, 'added_discovery'), item);
};

export const cloudDeleteDiscoveryItem = (uid: string, docId: string) => {
  const fb = loadFirebaseSync();
  if (!fb) throw new Error('Firebase etkin değil.');
  return fb.firestoreModule.deleteDoc(userSubDoc(fb, uid, 'added_discovery', docId));
};

export const cloudResetKnownCards = async (uid: string) => {
  const fb = loadFirebaseSync();
  if (!fb) return;
  const snap = await fb.firestoreModule.getDocs(
    fb.firestoreModule.query(userSubCollection(fb, uid, 'known_cards')),
  );
  await Promise.all(
    snap.docs.map((d) =>
      fb.firestoreModule.deleteDoc(userSubDoc(fb, uid, 'known_cards', d.id)),
    ),
  );
};
