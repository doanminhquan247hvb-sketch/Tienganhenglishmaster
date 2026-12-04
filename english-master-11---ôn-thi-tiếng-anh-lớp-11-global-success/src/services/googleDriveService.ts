import { onAuthStateChanged, User } from 'firebase/auth';
import {
  auth,
  getGoogleDriveAccessToken,
  setGoogleDriveAccessToken,
  subscribeDriveTokenChange,
  authorizeGoogleDriveAccess,
  signOutGoogleAccount,
} from './firebaseAuthService';
import { getStudentProfile, saveStudentProfile } from './storage';

export { auth };

export const getCachedAccessToken = () => getGoogleDriveAccessToken();

// Listen for Firebase Auth user state + shared in-memory Google Drive access token
export const initGoogleAuth = (
  onAuthUpdate?: (user: User | null, token: string | null) => void
) => {
  if (!auth) {
    onAuthUpdate?.(null, null);
    return () => {};
  }

  let latestUser: User | null = auth.currentUser;

  const notify = (user: User | null, token: string | null) => {
    onAuthUpdate?.(user, token);
  };

  const unsubAuth = onAuthStateChanged(auth, (user: User | null) => {
    latestUser = user;
    if (user) {
      if (user.displayName) {
        const profile = getStudentProfile();
        if (profile.name !== user.displayName) {
          saveStudentProfile({ ...profile, name: user.displayName });
        }
      }
      notify(user, getGoogleDriveAccessToken());
    } else {
      setGoogleDriveAccessToken(null, null);
      notify(null, null);
    }
  });

  const unsubToken = subscribeDriveTokenChange((token, tokenUser) => {
    notify(tokenUser || latestUser, token);
  });

  return () => {
    unsubAuth();
    unsubToken();
  };
};

// Explicit Google Drive Sign-In (returns User + in-memory Google Drive Access Token)
export const googleSignIn = async (): Promise<{ user: User; accessToken: string } | null> => {
  const res = await authorizeGoogleDriveAccess();
  if (!res) return null;
  if (!res.accessToken) {
    throw new Error(
      'Đã đăng nhập Google nhưng chưa nhận được quyền truy cập Google Drive. Vui lòng tích chọn quyền Google Drive trong hộp thoại xác nhận và thử lại.'
    );
  }
  return { user: res.user, accessToken: res.accessToken };
};

export const googleSignOut = async () => {
  await signOutGoogleAccount();
};

// ==========================================
// GOOGLE DRIVE REST API HELPERS
// ==========================================

export interface DriveFileItem {
  id: string;
  name: string;
  mimeType: string;
  modifiedTime?: string;
  size?: string;
  webViewLink?: string;
  thumbnailLink?: string;
}

function handleDriveApiError(errData: any, status: number, fallbackMsg: string): Error {
  const apiMessage = String(errData?.error?.message || '');
  if (status === 401 || apiMessage.toLowerCase().includes('invalid authentication credentials')) {
    setGoogleDriveAccessToken(null);
    return new Error(
      'Phiên truy cập Google Drive đã hết hạn. Vui lòng nhấn "Kết nối lại Google Drive" để làm mới quyền truy cập.'
    );
  }
  if (status === 403 && apiMessage.toLowerCase().includes('drive api has not been used')) {
    return new Error(
      'Google Drive API chưa được bật trên Google Cloud Project. Hãy bật Google Drive API trong Google Cloud Console → APIs & Services → Library.'
    );
  }
  return new Error(apiMessage || fallbackMsg);
}

// Search / List files in Google Drive (strictly sorted newest -> oldest)
export const listDriveFiles = async (accessToken: string, query: string = ''): Promise<DriveFileItem[]> => {
  const qParam = query
    ? `trashed = false and ${query}`
    : "trashed = false and (name contains 'EnglishMaster' or name contains 'K1725' or name contains 'K1500' or name contains 'K1400' or name contains 'K1360' or name contains 'K1350' or name contains 'K1340' or name contains 'K1320' or name contains 'K1300' or name contains 'K1200' or name contains 'K1192' or name contains 'K1190' or name contains 'K1189.000' or name contains 'K1187' or mimeType contains 'image/' or mimeType = 'text/plain' or mimeType = 'application/json' or mimeType = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document')";

  const url = `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(
    qParam
  )}&fields=files(id,name,mimeType,modifiedTime,size,webViewLink,thumbnailLink)&orderBy=modifiedTime desc&pageSize=100`;

  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw handleDriveApiError(err, res.status, 'Lỗi khi tải danh sách tệp từ Google Drive');
  }

  const data = await res.json();
  const files: DriveFileItem[] = Array.isArray(data.files) ? data.files : [];
  return files.sort((a, b) => {
    const ta = a.modifiedTime ? Date.parse(a.modifiedTime) : 0;
    const tb = b.modifiedTime ? Date.parse(b.modifiedTime) : 0;
    return tb - ta;
  });
};

// Upload a text/json file to Google Drive
export const uploadFileToDrive = async (
  accessToken: string,
  fileName: string,
  content: string,
  mimeType: string = 'application/json'
): Promise<DriveFileItem> => {
  return uploadBinaryBlobToDrive(accessToken, fileName, new Blob([content], { type: mimeType }), mimeType);
};

// Upload any binary Blob (images, text, json) to Google Drive
export const uploadBinaryBlobToDrive = async (
  accessToken: string,
  fileName: string,
  blob: Blob,
  mimeType: string
): Promise<DriveFileItem> => {
  const metadata = {
    name: fileName,
    mimeType: mimeType,
  };

  const form = new FormData();
  form.append('metadata', new Blob([JSON.stringify(metadata)], { type: 'application/json' }));
  form.append('file', blob);

  const res = await fetch(
    'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,mimeType,modifiedTime,size,webViewLink',
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
      body: form,
    }
  );

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw handleDriveApiError(err, res.status, 'Lỗi khi tải tệp lên Google Drive');
  }

  return await res.json();
};

// Read text/json content from a file in Google Drive
export const downloadDriveFileText = async (accessToken: string, fileId: string): Promise<string> => {
  const res = await fetch(`https://www.googleapis.com/drive/v3/files/${fileId}?alt=media`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw handleDriveApiError(err, res.status, 'Không thể đọc nội dung tệp từ Google Drive');
  }

  return await res.text();
};

// Download binary media (e.g. image) from Google Drive as an object Data URL for preview
export const downloadDriveFileAsDataUrl = async (
  accessToken: string,
  fileId: string
): Promise<string> => {
  const res = await fetch(`https://www.googleapis.com/drive/v3/files/${fileId}?alt=media`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw handleDriveApiError(err, res.status, 'Không thể tải hình ảnh từ Google Drive');
  }

  const blob = await res.blob();
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Không thể chuyển đổi dữ liệu ảnh từ Drive'));
    reader.readAsDataURL(blob);
  });
};
