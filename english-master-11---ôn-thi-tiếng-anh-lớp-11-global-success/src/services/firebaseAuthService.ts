import { initializeApp, getApps, getApp, FirebaseApp } from 'firebase/app';
import {
  getAuth,
  Auth,
  signInWithPopup,
  GoogleAuthProvider,
  onAuthStateChanged,
  User,
  signOut as firebaseSignOut,
} from 'firebase/auth';
import {
  getFirestore,
  Firestore,
  doc,
  setDoc,
  getDoc,
  collection,
  getDocs,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import { StudentProfile, UserExamSubmission, EloHistoryEntry } from '../types';
import { getStudentProfile, saveStudentProfile } from './storage';

// Scopes requested ONLY when the user explicitly connects Google Drive
export const GOOGLE_DRIVE_SCOPES = [
  'https://www.googleapis.com/auth/drive.file',
  'https://www.googleapis.com/auth/drive.readonly',
];

// Scopes requested ONLY when the user explicitly connects Google Meet
export const GOOGLE_MEET_SCOPES = [
  'https://www.googleapis.com/auth/meetings.space.created',
  'https://www.googleapis.com/auth/meetings.space.readonly',
];

// Reuse single Firebase App instance across the entire app
let app: FirebaseApp | null = null;
try {
  app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
} catch (err) {
  console.warn('Firebase App initialization warning:', err);
}

// Initialize Auth & Firestore from the single App instance
let authObj: Auth | null = null;
let dbObj: Firestore | null = null;

try {
  if (app) {
    authObj = getAuth(app);
    dbObj = getFirestore(app);
  }
} catch (err) {
  console.warn('Firebase Auth/Firestore initialization warning:', err);
}

export const auth = authObj;
export const db = dbObj;
export const firebaseConfigInfo = firebaseConfig;

// Basic Google Sign-In provider (ONLY profile/email, NO sensitive Drive/Meet scopes)
export const basicGoogleProvider = new GoogleAuthProvider();
basicGoogleProvider.setCustomParameters({
  prompt: 'select_account',
});

// Drive-enabled Google Provider (requested ONLY when user explicitly connects Drive)
export const driveGoogleProvider = new GoogleAuthProvider();
GOOGLE_DRIVE_SCOPES.forEach((scope) => driveGoogleProvider.addScope(scope));
driveGoogleProvider.setCustomParameters({
  prompt: 'select_account consent',
});

// Meet-enabled Google Provider (requested ONLY when user explicitly connects Google Meet)
export const meetGoogleProvider = new GoogleAuthProvider();
GOOGLE_MEET_SCOPES.forEach((scope) => meetGoogleProvider.addScope(scope));
meetGoogleProvider.setCustomParameters({
  prompt: 'select_account consent',
});

// Legacy alias points to basic provider so standard sign-in never requests Workspace scopes
export const googleProvider = basicGoogleProvider;

// Strict in-memory Google OAuth Access Tokens (NEVER persisted in localStorage/sessionStorage)
let inMemoryDriveAccessToken: string | null = null;
let inMemoryMeetAccessToken: string | null = null;
type DriveTokenListener = (token: string | null, user: User | null) => void;
const driveTokenListeners = new Set<DriveTokenListener>();
const meetTokenListeners = new Set<DriveTokenListener>();

export const getGoogleDriveAccessToken = (): string | null => inMemoryDriveAccessToken;
export const getGoogleMeetAccessToken = (): string | null => inMemoryMeetAccessToken;

export const setGoogleDriveAccessToken = (token: string | null, user?: User | null): void => {
  inMemoryDriveAccessToken = token;
  const activeUser = user !== undefined ? user : auth?.currentUser || null;
  driveTokenListeners.forEach((listener) => {
    try {
      listener(inMemoryDriveAccessToken, activeUser);
    } catch (err) {
      console.warn('Drive token listener error:', err);
    }
  });
};

export const setGoogleMeetAccessToken = (token: string | null, user?: User | null): void => {
  inMemoryMeetAccessToken = token;
  const activeUser = user !== undefined ? user : auth?.currentUser || null;
  meetTokenListeners.forEach((listener) => {
    try {
      listener(inMemoryMeetAccessToken, activeUser);
    } catch (err) {
      console.warn('Meet token listener error:', err);
    }
  });
};

export const subscribeDriveTokenChange = (listener: DriveTokenListener): (() => void) => {
  driveTokenListeners.add(listener);
  return () => {
    driveTokenListeners.delete(listener);
  };
};

export const subscribeMeetTokenChange = (listener: DriveTokenListener): (() => void) => {
  meetTokenListeners.add(listener);
  return () => {
    meetTokenListeners.delete(listener);
  };
};

if (auth) {
  onAuthStateChanged(auth, (user) => {
    if (!user) {
      if (inMemoryDriveAccessToken !== null) {
        setGoogleDriveAccessToken(null, null);
      }
      if (inMemoryMeetAccessToken !== null) {
        setGoogleMeetAccessToken(null, null);
      }
    }
  });
}

export type GoogleAuthErrorCategory =
  | 'access_denied_testing'
  | 'scope_conflict'
  | 'popup_closed'
  | 'popup_blocked'
  | 'unauthorized_domain'
  | 'other';

export function classifyGoogleAuthError(err: any): GoogleAuthErrorCategory {
  const code = String(err?.code || '').toLowerCase();
  const rawMsg = String(err?.message || '').toLowerCase();

  if (code === 'auth/unauthorized-domain' || rawMsg.includes('unauthorized-domain')) {
    return 'unauthorized_domain';
  }
  if (
    rawMsg.includes('cannot be requested together') ||
    rawMsg.includes('invalid_request') ||
    rawMsg.includes('400')
  ) {
    return 'scope_conflict';
  }
  if (
    rawMsg.includes('access_denied') ||
    rawMsg.includes('403') ||
    rawMsg.includes('verification') ||
    rawMsg.includes('kiểm thử') ||
    rawMsg.includes('test users') ||
    rawMsg.includes('unverified')
  ) {
    return 'access_denied_testing';
  }
  if (code === 'auth/popup-blocked' || rawMsg.includes('popup-blocked')) {
    return 'popup_blocked';
  }
  if (
    code === 'auth/popup-closed-by-user' ||
    code === 'auth/cancelled-popup-request' ||
    rawMsg.includes('popup-closed-by-user') ||
    rawMsg.includes('đóng cửa sổ')
  ) {
    return 'popup_closed';
  }
  return 'other';
}

export function formatGoogleAuthError(err: any): string {
  const code = String(err?.code || '');
  const rawMsg = String(err?.message || '');
  const currentHost = typeof window !== 'undefined' ? window.location.hostname : '';
  const category = classifyGoogleAuthError(err);

  if (category === 'unauthorized_domain') {
    return `Tên miền "${currentHost}" chưa được cấp phép trong Firebase Auth Authorized Domains. Bạn vẫn có thể bấm "Dùng Tên & Gmail (Không cần Google)" để học ngay.`;
  }
  if (category === 'scope_conflict') {
    return 'Lỗi 400 (xung đột quyền Google Drive và YouTube khi gộp chung). Hệ thống đã tách riêng quyền YouTube và Drive — hãy thử bấm kết nối lại hoặc dán link/playlist Không công khai trực tiếp.';
  }
  if (category === 'access_denied_testing') {
    return `Lỗi 403 (access_denied): Project "${firebaseConfig.projectId}" đang ở chế độ Thử nghiệm (Testing) trên Google Cloud nên chưa cho Gmail ngoài đăng nhập. Hãy bấm Publish App trên Google Cloud Console (mở cho mọi người) hoặc thêm email vào Test users.`;
  }
  if (category === 'popup_blocked') {
    return 'Trình duyệt đang chặn cửa sổ đăng nhập Google. Vui lòng bật cho phép Pop-up hoặc bấm "Dùng Tên & Gmail ngay".';
  }
  if (category === 'popup_closed') {
    return 'Cửa sổ Google đã đóng (hoặc gặp màn hình 403 chế độ Testing). Bạn có thể bấm "Dùng Tên & Gmail (Không cần Google)" để vào học và lưu điểm ngay!';
  }
  if (code === 'auth/operation-not-allowed') {
    return 'Đăng nhập Google chưa được bật trong Firebase Console → Authentication → Sign-in method.';
  }
  if (code === 'auth/network-request-failed') {
    return 'Lỗi kết nối mạng khi đăng nhập Google. Vui lòng kiểm tra Internet và thử lại.';
  }
  return rawMsg || 'Không thể đăng nhập bằng tài khoản Google. Vui lòng thử lại.';
}

export interface FirebaseUserState {
  user: User | null;
  loading: boolean;
  error: string | null;
}

// Save local/shared-browser student profile WITHOUT requiring Google OAuth (never grants owner Pro)
export const saveLocalGuestProfile = (nameInput: string, emailInput?: string): StudentProfile => {
  const cleanName = nameInput.trim().slice(0, 60) || 'ADMIN';
  const cleanEmail = emailInput ? emailInput.trim().slice(0, 120) : '';
  const localProf = getStudentProfile();
  const nextId =
    !localProf.id || localProf.id === 'student-demo-1'
      ? `local-${Date.now()}`
      : localProf.id;

  const updatedProf: StudentProfile = {
    ...localProf,
    id: nextId,
    name: cleanName,
    email: cleanEmail || undefined,
  };
  saveStudentProfile(updatedProf);
  return updatedProf;
};

// Standard Sign in with Google Account (requests ONLY basic profile/email; Drive/Meet scopes requested separately)
export const signInWithGoogleAccount = async (options?: {
  requestDrive?: boolean;
  requestMeet?: boolean;
}): Promise<{
  user: User;
  accessToken: string | null;
} | null> => {
  if (!auth) {
    throw new Error('Firebase Auth chưa được khởi tạo.');
  }

  const provider = options?.requestMeet
    ? meetGoogleProvider
    : options?.requestDrive
    ? driveGoogleProvider
    : basicGoogleProvider;

  try {
    const result = await signInWithPopup(auth, provider);
    const user = result.user;
    const credential = GoogleAuthProvider.credentialFromResult(result);
    const accessToken = credential?.accessToken || null;

    if (options?.requestDrive && accessToken) {
      setGoogleDriveAccessToken(accessToken, user);
    }
    if (options?.requestMeet && accessToken) {
      setGoogleMeetAccessToken(accessToken, user);
    }

    // Sync student profile with Google user info
    if (user) {
      const localProf = getStudentProfile();
      const updatedProf: StudentProfile = {
        ...localProf,
        id: user.uid,
        name:
          user.displayName && (localProf.name === 'ADMIN' || !localProf.name)
            ? user.displayName
            : localProf.name || user.displayName || 'ADMIN',
        email: user.email || localProf.email,
      };
      saveStudentProfile(updatedProf);

      // Save to Cloud Firestore non-blockingly so sign-in succeeds even if cloud sync lags
      try {
        await syncProfileToFirestore(user.uid, updatedProf);
      } catch (syncErr) {
        console.warn('Firestore post-login sync deferred:', syncErr);
      }
    }

    return user ? { user, accessToken } : null;
  } catch (err: any) {
    console.error('Google Sign-In error:', err);
    const formatted = new Error(formatGoogleAuthError(err));
    (formatted as any).authCategory = classifyGoogleAuthError(err);
    (formatted as any).originalCode = err?.code || '';
    throw formatted;
  }
};

// Explicit Google Drive OAuth authorization (requested ONLY inside GoogleDriveHub / Drive connect)
export const authorizeGoogleDriveAccess = async (): Promise<{
  user: User;
  accessToken: string | null;
} | null> => {
  return signInWithGoogleAccount({ requestDrive: true });
};

// Explicit Google Meet OAuth authorization (requested ONLY inside GoogleMeetHub)
export const authorizeGoogleMeetAccess = async (): Promise<{
  user: User;
  accessToken: string | null;
} | null> => {
  return signInWithGoogleAccount({ requestMeet: true });
};

// Sign Out & clear in-memory Workspace tokens
export const signOutGoogleAccount = async (): Promise<void> => {
  setGoogleDriveAccessToken(null, null);
  setGoogleMeetAccessToken(null, null);
  if (auth) {
    await firebaseSignOut(auth);
  }
};

// Sync profile to Firestore
export const syncProfileToFirestore = async (
  uid: string,
  profile: StudentProfile
): Promise<void> => {
  if (!db || !uid) return;
  try {
    const userDocRef = doc(db, 'students', uid, 'profile', 'info');
    await setDoc(userDocRef, profile, { merge: true });
  } catch (err) {
    console.warn('Failed to sync profile to Firestore:', err);
  }
};

// Fetch profile from Firestore
export const fetchProfileFromFirestore = async (
  uid: string
): Promise<StudentProfile | null> => {
  if (!db || !uid) return null;
  try {
    const userDocRef = doc(db, 'students', uid, 'profile', 'info');
    const docSnap = await getDoc(userDocRef);
    if (docSnap.exists()) {
      return docSnap.data() as StudentProfile;
    }
  } catch (err) {
    console.warn('Failed to fetch profile from Firestore:', err);
  }
  return null;
};

// Save Scanned Exam Submission & ELO History to Firestore
export const saveScannedSubmissionToFirestore = async (
  uid: string,
  submission: Partial<UserExamSubmission> & { id: string },
  eloHistoryEntry?: EloHistoryEntry
): Promise<void> => {
  if (!db || !uid) return;
  try {
    const subDocRef = doc(db, 'students', uid, 'submissions', submission.id);
    await setDoc(subDocRef, { ...submission, syncedAt: Date.now() }, { merge: true });

    if (eloHistoryEntry) {
      const eloDocRef = doc(
        db,
        'students',
        uid,
        'eloHistory',
        `elo-${eloHistoryEntry.timestamp}`
      );
      await setDoc(eloDocRef, eloHistoryEntry, { merge: true });
    }
  } catch (err) {
    console.warn('Failed to save scanned submission to Firestore:', err);
  }
};

export const fetchSubmissionsFromFirestore = async (
  uid: string
): Promise<UserExamSubmission[]> => {
  if (!db || !uid) return [];
  try {
    const colRef = collection(db, 'students', uid, 'submissions');
    const snap = await getDocs(colRef);
    const results: UserExamSubmission[] = [];
    snap.forEach((docSnap) => {
      const data = docSnap.data() as UserExamSubmission;
      if (data && data.id && !String(data.id).toLowerCase().startsWith('sub-demo-')) {
        results.push(data);
      }
    });
    return results.sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));
  } catch (err) {
    console.warn('Failed to fetch submissions from Firestore:', err);
    return [];
  }
};
