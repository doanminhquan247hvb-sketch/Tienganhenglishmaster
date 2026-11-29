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
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import { StudentProfile, UserExamSubmission, EloHistoryEntry } from '../types';
import { getStudentProfile, saveStudentProfile } from './storage';

// Scopes required for Google Sign-In + Google Drive integration
export const GOOGLE_DRIVE_SCOPES = [
  'https://www.googleapis.com/auth/drive.file',
  'https://www.googleapis.com/auth/drive.readonly',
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

export const googleProvider = new GoogleAuthProvider();
GOOGLE_DRIVE_SCOPES.forEach((scope) => googleProvider.addScope(scope));
googleProvider.setCustomParameters({
  prompt: 'select_account',
  include_granted_scopes: 'true',
});

// Strict in-memory Google OAuth Access Token (NEVER persisted in localStorage/sessionStorage)
let inMemoryDriveAccessToken: string | null = null;
type DriveTokenListener = (token: string | null, user: User | null) => void;
const driveTokenListeners = new Set<DriveTokenListener>();

export const getGoogleDriveAccessToken = (): string | null => inMemoryDriveAccessToken;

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

export const subscribeDriveTokenChange = (listener: DriveTokenListener): (() => void) => {
  driveTokenListeners.add(listener);
  return () => {
    driveTokenListeners.delete(listener);
  };
};

if (auth) {
  onAuthStateChanged(auth, (user) => {
    if (!user) {
      if (inMemoryDriveAccessToken !== null) {
        setGoogleDriveAccessToken(null, null);
      }
    }
  });
}

export function formatGoogleAuthError(err: any): string {
  const code = String(err?.code || '');
  const rawMsg = String(err?.message || '');
  const currentHost = typeof window !== 'undefined' ? window.location.hostname : '';

  if (code === 'auth/unauthorized-domain' || rawMsg.includes('unauthorized-domain')) {
    return `Tên miền "${currentHost}" chưa được cấp phép trong Firebase Auth Authorized Domains. Vui lòng kiểm tra cấu hình tên miền truy cập.`;
  }
  if (
    rawMsg.includes('access_denied') ||
    rawMsg.includes('403') ||
    rawMsg.toLowerCase().includes('verification') ||
    rawMsg.toLowerCase().includes('test')
  ) {
    return 'Tài khoản Gmail này chưa nằm trong danh sách Test Users của chế độ Thử nghiệm riêng tư (hoặc bạn đã bấm Hủy ở màn hình "Google chưa xác minh ứng dụng này"). Hãy thêm Gmail vào mục Test Users hoặc bấm "Tiếp tục" khi đăng nhập.';
  }
  if (code === 'auth/popup-blocked' || rawMsg.includes('popup-blocked')) {
    return 'Trình duyệt đang chặn cửa sổ đăng nhập Google. Vui lòng bật cho phép Pop-up trên thanh địa chỉ rồi thử lại.';
  }
  if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
    return 'Bạn đã đóng cửa sổ đăng nhập Google trước khi hoàn tất.';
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

// Unified Sign in with Google Account (also authorizes Google Drive in-memory token)
export const signInWithGoogleAccount = async (): Promise<{
  user: User;
  accessToken: string | null;
} | null> => {
  if (!auth) {
    throw new Error('Firebase Auth chưa được khởi tạo.');
  }

  try {
    const result = await signInWithPopup(auth, googleProvider);
    const user = result.user;
    const credential = GoogleAuthProvider.credentialFromResult(result);
    const accessToken = credential?.accessToken || null;

    if (accessToken) {
      setGoogleDriveAccessToken(accessToken, user);
    }

    // Sync student profile with Google user info
    if (user) {
      const localProf = getStudentProfile();
      const updatedProf: StudentProfile = {
        ...localProf,
        id: user.uid,
        name: user.displayName || localProf.name,
      };
      saveStudentProfile(updatedProf);

      // Save to Cloud Firestore
      await syncProfileToFirestore(user.uid, updatedProf);
    }

    return user ? { user, accessToken } : null;
  } catch (err: any) {
    console.error('Google Sign-In error:', err);
    throw new Error(formatGoogleAuthError(err));
  }
};

// Sign Out & clear in-memory Drive token
export const signOutGoogleAccount = async (): Promise<void> => {
  setGoogleDriveAccessToken(null, null);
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
