import React, { useState, useEffect } from 'react';
import {
  LogIn,
  LogOut,
  User,
  RefreshCw,
  Cloud,
  HardDrive,
  AlertCircle,
  CheckCircle2,
  X,
} from 'lucide-react';
import {
  auth,
  signInWithGoogleAccount,
  signOutGoogleAccount,
  fetchProfileFromFirestore,
  syncProfileToFirestore,
  getGoogleDriveAccessToken,
  subscribeDriveTokenChange,
} from '../services/firebaseAuthService';
import { onAuthStateChanged, User as FirebaseUser } from 'firebase/auth';
import { StudentProfile } from '../types';
import { getStudentProfile, saveStudentProfile } from '../services/storage';
import { activateOwnerProAccount } from './EnglishMasterProHub';

interface GoogleAuthBarProps {
  profile: StudentProfile;
  onRefreshProfile: () => void;
  onOpenDriveHub?: () => void;
}

export const GoogleAuthBar: React.FC<GoogleAuthBarProps> = ({
  onRefreshProfile,
  onOpenDriveHub,
}) => {
  const [currentUser, setCurrentUser] = useState<FirebaseUser | null>(null);
  const [hasDriveToken, setHasDriveToken] = useState<boolean>(!!getGoogleDriveAccessToken());
  const [isLoggingIn, setIsLoggingIn] = useState<boolean>(false);
  const [isSyncing, setIsSyncing] = useState<boolean>(false);
  const [statusFeedback, setStatusFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  useEffect(() => {
    const unsubToken = subscribeDriveTokenChange((token) => {
      setHasDriveToken(!!token);
    });

    if (!auth) {
      return () => {
        unsubToken();
      };
    }

    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setCurrentUser(user);
      setHasDriveToken(!!getGoogleDriveAccessToken());
      if (user) {
        activateOwnerProAccount(user.email);
        try {
          const cloudProf = await fetchProfileFromFirestore(user.uid);
          if (cloudProf) {
            saveStudentProfile({
              ...cloudProf,
              email: user.email || cloudProf.email,
            });
            onRefreshProfile();
          } else {
            const currentLocal = getStudentProfile();
            const syncedLocal = {
              ...currentLocal,
              email: user.email || currentLocal.email,
              name:
                user.displayName && currentLocal.name === 'Nguyễn Minh Quân'
                  ? user.displayName
                  : currentLocal.name,
            };
            saveStudentProfile(syncedLocal);
            await syncProfileToFirestore(user.uid, syncedLocal);
            onRefreshProfile();
          }
        } catch (err) {
          console.warn('Auto sync warning:', err);
        }
      }
    });

    return () => {
      unsubscribe();
      unsubToken();
    };
  }, []);

  const handleSignIn = async () => {
    setIsLoggingIn(true);
    setStatusFeedback(null);
    try {
      const res = await signInWithGoogleAccount();
      if (res?.user) {
        setStatusFeedback({
          type: 'success',
          text: res.accessToken
            ? 'Đăng nhập Google & kết nối Google Drive thành công!'
            : 'Đăng nhập Google thành công! Bấm "Cấp quyền Drive" nếu cần tải tệp Drive.',
        });
        onRefreshProfile();
      }
    } catch (err: any) {
      setStatusFeedback({
        type: 'error',
        text: err.message || 'Lỗi đăng nhập Google.',
      });
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleSignOut = async () => {
    try {
      await signOutGoogleAccount();
      setCurrentUser(null);
      setHasDriveToken(false);
      setStatusFeedback({
        type: 'success',
        text: 'Đã đăng xuất tài khoản Google.',
      });
    } catch (err: any) {
      setStatusFeedback({
        type: 'error',
        text: err.message || 'Lỗi đăng xuất tài khoản Google.',
      });
    }
  };

  const handleManualSync = async () => {
    if (!currentUser) return;
    setIsSyncing(true);
    setStatusFeedback(null);
    try {
      const currentProf = getStudentProfile();
      await syncProfileToFirestore(currentUser.uid, currentProf);
      setStatusFeedback({
        type: 'success',
        text: 'Đã đồng bộ dữ liệu ELO & điểm số lên Cloud Firestore!',
      });
    } catch (err: any) {
      setStatusFeedback({
        type: 'error',
        text: 'Lỗi đồng bộ: ' + (err.message || 'Không xác định'),
      });
    } finally {
      setIsSyncing(false);
    }
  };

  return (
    <div className="bg-slate-900 text-white border-b border-indigo-950 text-xs">
      <div className="py-2 px-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <Cloud className="w-4 h-4 text-sky-400 shrink-0" />
          <span className="font-bold">Đồng Bộ Google &amp; Drive:</span>

          {currentUser ? (
            <div className="flex flex-wrap items-center gap-1.5 bg-indigo-950/80 border border-indigo-700/60 px-2.5 py-1 rounded-full">
              {currentUser.photoURL ? (
                <img
                  src={currentUser.photoURL}
                  alt="Google Avatar"
                  referrerPolicy="no-referrer"
                  className="w-4 h-4 rounded-full"
                />
              ) : (
                <User className="w-3.5 h-3.5 text-indigo-300" />
              )}
              <span className="font-semibold text-indigo-200">
                {currentUser.displayName || currentUser.email}
              </span>
              <span
                className={`text-[10px] px-1.5 rounded border ${
                  hasDriveToken
                    ? 'bg-emerald-500/20 text-emerald-300 border-emerald-400/30'
                    : 'bg-amber-500/20 text-amber-300 border-amber-400/30'
                }`}
              >
                {hasDriveToken ? 'Drive Sẵn sàng' : 'Cần cấp lại phiên Drive'}
              </span>
            </div>
          ) : (
            <span className="text-slate-400 font-normal">
              (Chưa đăng nhập • Dữ liệu đang lưu trên trình duyệt này)
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {onOpenDriveHub && (
            <button
              type="button"
              onClick={onOpenDriveHub}
              className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-sky-200 border border-slate-700 font-bold text-[11px] transition-all flex items-center gap-1"
            >
              <HardDrive className="w-3 h-3 text-sky-400" />
              <span>Google Drive (1,5GB / 15GB)</span>
            </button>
          )}

          {currentUser ? (
            <div className="flex items-center gap-2">
              {!hasDriveToken && (
                <button
                  type="button"
                  onClick={handleSignIn}
                  disabled={isLoggingIn}
                  className="px-2.5 py-1 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-[11px] transition-all flex items-center gap-1"
                >
                  <HardDrive className="w-3 h-3" />
                  <span>{isLoggingIn ? 'Đang nối...' : 'Cấp quyền Drive'}</span>
                </button>
              )}
              <button
                type="button"
                onClick={handleManualSync}
                disabled={isSyncing}
                className="px-2.5 py-1 rounded-lg bg-indigo-800 hover:bg-indigo-700 text-indigo-100 font-bold text-[11px] transition-all flex items-center gap-1"
              >
                <RefreshCw className={`w-3 h-3 ${isSyncing ? 'animate-spin' : ''}`} />
                <span>Đồng Bộ Cloud</span>
              </button>
              <button
                type="button"
                onClick={handleSignOut}
                className="px-2.5 py-1 rounded-lg bg-rose-950/70 hover:bg-rose-900 text-rose-200 font-bold text-[11px] border border-rose-800/40 transition-all flex items-center gap-1"
              >
                <LogOut className="w-3 h-3" />
                <span>Đăng xuất</span>
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={handleSignIn}
              disabled={isLoggingIn}
              className="px-3 py-1 rounded-full bg-gradient-to-r from-amber-400 to-amber-500 hover:from-amber-500 hover:to-amber-600 text-amber-950 font-black text-[11px] transition-all flex items-center gap-1.5 shadow-sm"
            >
              <LogIn className="w-3.5 h-3.5" />
              <span>{isLoggingIn ? 'Đang kết nối...' : 'Đăng Nhập Google'}</span>
            </button>
          )}
        </div>
      </div>

      {statusFeedback && (
        <div
          className={`px-4 py-1.5 flex items-center justify-between gap-2 text-[11px] border-t ${
            statusFeedback.type === 'error'
              ? 'bg-rose-950/90 border-rose-800 text-rose-200'
              : 'bg-emerald-950/80 border-emerald-800 text-emerald-200'
          }`}
        >
          <div className="flex items-center gap-2 min-w-0">
            {statusFeedback.type === 'error' ? (
              <AlertCircle className="w-3.5 h-3.5 text-rose-400 shrink-0" />
            ) : (
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
            )}
            <span className="truncate sm:whitespace-normal">{statusFeedback.text}</span>
            {statusFeedback.type === 'error' && onOpenDriveHub && (
              <button
                type="button"
                onClick={onOpenDriveHub}
                className="px-2 py-0.5 rounded bg-white/15 hover:bg-white/25 text-white font-bold underline shrink-0"
              >
                Mở Google Drive
              </button>
            )}
          </div>
          <button
            type="button"
            onClick={() => setStatusFeedback(null)}
            className="text-slate-300 hover:text-white shrink-0"
            aria-label="Đóng thông báo"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  );
};
