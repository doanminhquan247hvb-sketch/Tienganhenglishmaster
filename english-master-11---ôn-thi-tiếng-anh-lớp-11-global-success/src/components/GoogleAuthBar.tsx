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
  UserCheck,
  ShieldAlert,
  Copy,
  Check,
  ExternalLink,
} from 'lucide-react';
import {
  auth,
  signInWithGoogleAccount,
  authorizeGoogleDriveAccess,
  signOutGoogleAccount,
  fetchProfileFromFirestore,
  syncProfileToFirestore,
  getGoogleDriveAccessToken,
  subscribeDriveTokenChange,
  saveLocalGuestProfile,
  firebaseConfigInfo,
  GoogleAuthErrorCategory,
} from '../services/firebaseAuthService';
import { onAuthStateChanged, User as FirebaseUser } from 'firebase/auth';
import { StudentProfile } from '../types';
import { getStudentProfile, saveStudentProfile } from '../services/storage';
import { activateOwnerProAccount, clearOwnerProOnSignOut } from './EnglishMasterProHub';

interface GoogleAuthBarProps {
  profile: StudentProfile;
  onRefreshProfile: () => void;
  onOpenDriveHub?: () => void;
}

export const GoogleAuthBar: React.FC<GoogleAuthBarProps> = ({
  profile,
  onRefreshProfile,
  onOpenDriveHub,
}) => {
  const [currentUser, setCurrentUser] = useState<FirebaseUser | null>(null);
  const [hasDriveToken, setHasDriveToken] = useState<boolean>(!!getGoogleDriveAccessToken());
  const [isLoggingIn, setIsLoggingIn] = useState<boolean>(false);
  const [isAuthorizingDrive, setIsAuthorizingDrive] = useState<boolean>(false);
  const [isSyncing, setIsSyncing] = useState<boolean>(false);
  const [statusFeedback, setStatusFeedback] = useState<{
    type: 'success' | 'info' | 'error';
    text: string;
    category?: GoogleAuthErrorCategory;
  } | null>(null);

  // Instant Local / Shared Student Profile Modal (bypasses Google 403 Testing gate cleanly)
  const [isHelperModalOpen, setIsHelperModalOpen] = useState<boolean>(false);
  const [guestNameInput, setGuestNameInput] = useState<string>(profile.name || '');
  const [guestEmailInput, setGuestEmailInput] = useState<string>(profile.email || '');
  const [guestFormError, setGuestFormError] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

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
        if (user.emailVerified !== false) {
          activateOwnerProAccount(user.email);
        }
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
                user.displayName && (currentLocal.name === 'ADMIN' || !currentLocal.name)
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
      } else {
        clearOwnerProOnSignOut();
      }
    });

    return () => {
      unsubscribe();
      unsubToken();
    };
  }, []);

  const openGuestHelperModal = () => {
    setGuestNameInput(
      profile.name && profile.name !== 'ADMIN' ? profile.name : ''
    );
    setGuestEmailInput(
      profile.email && profile.email !== 'Doanminhquan247hvb@gmail.com' ? profile.email : ''
    );
    setGuestFormError(null);
    setIsHelperModalOpen(true);
  };

  // Standard Google Sign-In (ONLY basic profile/email; smooth fallback with zero blocking errors)
  const handleSignIn = async () => {
    setIsLoggingIn(true);
    setStatusFeedback(null);
    try {
      const res = await signInWithGoogleAccount({ requestDrive: false });
      if (res?.user) {
        setStatusFeedback({
          type: 'success',
          text: `Đăng nhập Google thành công (${res.user.email || res.user.displayName})! Dữ liệu điểm & ELO đã đồng bộ.`,
        });
        onRefreshProfile();
      }
    } catch (err: any) {
      const cat: GoogleAuthErrorCategory = err?.authCategory || 'other';
      if (
        cat === 'access_denied_testing' ||
        cat === 'popup_closed' ||
        cat === 'popup_blocked' ||
        cat === 'unauthorized_domain'
      ) {
        setStatusFeedback({
          type: 'info',
          text: 'Google đang ở chế độ kiểm thử hoặc cửa sổ vừa đóng — bạn có thể điền nhanh Tên & Gmail dưới đây hoặc tiếp tục dùng hồ sơ ADMIN (1200 ELO) mượt mà không lỗi!',
          category: cat,
        });
        openGuestHelperModal();
      } else {
        setStatusFeedback({
          type: 'info',
          text: err.message || 'Đã chuyển sang chế độ học cục bộ an toàn (ADMIN • 1200 ELO).',
          category: cat,
        });
      }
    } finally {
      setIsLoggingIn(false);
    }
  };

  // Separate explicit Drive authorization when user clicks "Cấp quyền Drive"
  const handleAuthorizeDrive = async () => {
    setIsAuthorizingDrive(true);
    setStatusFeedback(null);
    try {
      const res = await authorizeGoogleDriveAccess();
      if (res?.user) {
        setStatusFeedback({
          type: 'success',
          text: res.accessToken
            ? 'Đã kết nối quyền Google Drive thành công!'
            : 'Đã đăng nhập Google, sẵn sàng tiếp tục học.',
        });
        onRefreshProfile();
      }
    } catch (err: any) {
      const cat: GoogleAuthErrorCategory = err?.authCategory || 'other';
      setStatusFeedback({
        type: 'info',
        text: err.message || 'Bạn vẫn có thể lưu và tải file trực tiếp về máy mà không gặp lỗi.',
        category: cat,
      });
      if (cat === 'access_denied_testing' || cat === 'popup_closed') {
        openGuestHelperModal();
      }
    } finally {
      setIsAuthorizingDrive(false);
    }
  };

  const handleSignOut = async () => {
    try {
      await signOutGoogleAccount();
      clearOwnerProOnSignOut();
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

  const handleSaveGuestProfile = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = guestNameInput.trim();
    const trimmedEmail = guestEmailInput.trim();
    if (trimmedName.length < 2) {
      setGuestFormError('Vui lòng nhập họ tên học sinh (tối thiểu 2 ký tự).');
      return;
    }
    if (trimmedEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setGuestFormError('Địa chỉ email chưa đúng định dạng (hoặc có thể để trống).');
      return;
    }

    const updated = saveLocalGuestProfile(trimmedName, trimmedEmail);
    setGuestFormError(null);
    setIsHelperModalOpen(false);
    onRefreshProfile();
    setStatusFeedback({
      type: 'success',
      text: `Đã vào học với hồ sơ "${updated.name}"${updated.email ? ` (${updated.email})` : ''} — Mọi điểm thi, ELO, Xu vàng & Unit 4 đều lưu tự động trên máy!`,
    });
  };

  const handleCopyValue = async (key: string, value: string) => {
    try {
      await navigator.clipboard?.writeText(value);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 2000);
    } catch {
      // ignore clipboard restriction
    }
  };

  const projectId = firebaseConfigInfo.projectId || 'gen-lang-client-0371698916';
  const consentScreenUrl = `https://console.cloud.google.com/apis/credentials/consent?project=${encodeURIComponent(
    projectId
  )}`;

  return (
    <div className="bg-slate-900 text-white border-b border-indigo-950 text-xs">
      <div className="py-2 px-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <Cloud className="w-4 h-4 text-sky-400 shrink-0" />
          <span className="font-bold">Tài Khoản &amp; Cloud:</span>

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
                    : 'bg-sky-500/20 text-sky-200 border-sky-400/30'
                }`}
              >
                {hasDriveToken ? 'Cloud + Drive Sẵn sàng' : 'Google Đã Kết Nối'}
              </span>
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-1.5 text-slate-300 font-normal">
              <span className="bg-slate-800 border border-slate-700 px-2 py-0.5 rounded-full text-[11px] font-semibold text-emerald-300">
                Đang dùng cục bộ: {profile.name}
                {profile.email ? ` (${profile.email})` : ''}
              </span>
              <span className="hidden md:inline text-slate-400">
                • Học &amp; làm bài không cần Google
              </span>
            </div>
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
                  onClick={handleAuthorizeDrive}
                  disabled={isAuthorizingDrive}
                  className="px-2.5 py-1 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-[11px] transition-all flex items-center gap-1"
                >
                  <HardDrive className="w-3 h-3" />
                  <span>{isAuthorizingDrive ? 'Đang nối...' : 'Cấp quyền Drive'}</span>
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
            <>
              <button
                type="button"
                onClick={openGuestHelperModal}
                className="px-2.5 py-1 rounded-full bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-[11px] transition-all flex items-center gap-1 shadow-sm"
              >
                <UserCheck className="w-3.5 h-3.5" />
                <span>Đổi Tên / Gmail (Không Lỗi 403)</span>
              </button>
              <button
                type="button"
                onClick={handleSignIn}
                disabled={isLoggingIn}
                className="px-3 py-1 rounded-full bg-gradient-to-r from-amber-400 to-amber-500 hover:from-amber-500 hover:to-amber-600 text-amber-950 font-black text-[11px] transition-all flex items-center gap-1.5 shadow-sm"
              >
                <LogIn className="w-3.5 h-3.5" />
                <span>{isLoggingIn ? 'Đang kết nối...' : 'Đăng Nhập Google'}</span>
              </button>
            </>
          )}
        </div>
      </div>

      {statusFeedback && (
        <div
          className={`px-4 py-2 flex flex-wrap items-center justify-between gap-2 text-[11px] border-t ${
            statusFeedback.type === 'error'
              ? 'bg-rose-950/95 border-rose-800 text-rose-100'
              : statusFeedback.type === 'info'
              ? 'bg-sky-950/90 border-sky-700 text-sky-100'
              : 'bg-emerald-950/80 border-emerald-800 text-emerald-200'
          }`}
        >
          <div className="flex flex-wrap items-center gap-2 min-w-0">
            {statusFeedback.type === 'error' ? (
              <AlertCircle className="w-3.5 h-3.5 text-rose-400 shrink-0" />
            ) : statusFeedback.type === 'info' ? (
              <UserCheck className="w-3.5 h-3.5 text-sky-300 shrink-0" />
            ) : (
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
            )}
            <span className="break-words">{statusFeedback.text}</span>
            {(statusFeedback.type === 'error' || statusFeedback.type === 'info') && (
              <button
                type="button"
                onClick={openGuestHelperModal}
                className="px-2.5 py-0.5 rounded-full bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black shrink-0"
              >
                Đổi Tên &amp; Gmail Ngay
              </button>
            )}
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

      {/* Quick Local Profile + Google 403 Access Denied Unblock Modal */}
      {isHelperModalOpen && (
        <div
          className="fixed inset-0 z-[100020] bg-black/75 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setIsHelperModalOpen(false)}
        >
          <div
            className="bg-white text-slate-900 rounded-3xl max-w-xl w-full p-5 sm:p-6 shadow-2xl border border-indigo-200 space-y-5 max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-2xl bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
                  <UserCheck className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-base font-black text-slate-900">
                    Vào Học Ngay (Không Cần Google) &amp; Sửa Lỗi 403
                  </h2>
                  <p className="text-[11px] text-slate-500">
                    Dành cho bạn bè mở link chia sẻ bị chặn Google OAuth Testing Mode
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsHelperModalOpen(false)}
                className="p-1.5 rounded-full hover:bg-slate-100 text-slate-500"
                aria-label="Đóng cửa sổ"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Section 1: Instant Local Profile (100% works immediately for any shared user) */}
            <form
              onSubmit={handleSaveGuestProfile}
              className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 space-y-3"
            >
              <div className="text-xs font-black text-emerald-950 flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>Cách 1 (Khuyên dùng cho người học): Nhập Tên &amp; Gmail dùng ngay</span>
              </div>
              <p className="text-[11px] text-emerald-800 leading-relaxed">
                Không cần chờ Google xác minh. Tất cả đề thi 40 câu Unit 4, ELO, Xu vàng, Tin học Python và Mini-game đều lưu trực tiếp trên trình duyệt của bạn.
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="block text-[11px] font-bold text-slate-700">
                    Họ và tên học sinh *
                  </label>
                  <input
                    type="text"
                    value={guestNameInput}
                    onChange={(e) => setGuestNameInput(e.target.value)}
                    placeholder="VD: Nguyễn Hải"
                    className="w-full px-3 py-2 rounded-xl border border-emerald-300 bg-white text-xs font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-400"
                    required
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-[11px] font-bold text-slate-700">
                    Gmail nhận diện (tuỳ chọn)
                  </label>
                  <input
                    type="email"
                    value={guestEmailInput}
                    onChange={(e) => setGuestEmailInput(e.target.value)}
                    placeholder="VD: hainguyenvnus14@gmail.com"
                    className="w-full px-3 py-2 rounded-xl border border-emerald-300 bg-white text-xs font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-400"
                  />
                </div>
              </div>

              {guestFormError && (
                <div className="text-[11px] text-rose-700 font-bold bg-rose-100 border border-rose-200 px-3 py-1.5 rounded-xl">
                  {guestFormError}
                </div>
              )}

              <button
                type="submit"
                className="w-full py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs shadow-sm transition-colors"
              >
                Lưu Hồ Sơ &amp; Vào Học Ngay (Không Lỗi 403)
              </button>
            </form>

            {/* Section 2: Exact Google Cloud Console Fix for Owner */}
            <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 space-y-2.5">
              <div className="text-xs font-black text-amber-950 flex items-center gap-1.5">
                <ShieldAlert className="w-4 h-4 text-amber-600 shrink-0" />
                <span>Cách 2 (Dành cho Chủ App): Mở khoá Đăng Nhập Google cho mọi người</span>
              </div>
              <p className="text-[11px] text-amber-900 leading-relaxed">
                Lỗi <strong>403: access_denied</strong> xảy ra do Project Google Cloud{' '}
                <code className="px-1.5 py-0.5 rounded bg-amber-100 font-mono font-bold">
                  {projectId}
                </code>{' '}
                đang để OAuth Consent Screen ở chế độ <strong>Testing (Kiểm thử)</strong>. Mã nguồn app đã tách bỏ quyền Google Drive khỏi nút Đăng nhập cơ bản; chủ app chỉ cần bật 1 trong 2 bước trên Google Cloud Console:
              </p>

              <ol className="list-decimal list-inside text-[11px] text-amber-950 space-y-1.5 leading-relaxed">
                <li>
                  <strong>Cho phép mọi Gmail đăng nhập:</strong> Vào{' '}
                  <strong>Google Auth Platform / OAuth consent screen → Audience</strong> và bấm{' '}
                  <span className="px-1.5 py-0.5 rounded bg-indigo-600 text-white font-bold text-[10px]">
                    PUBLISH APP
                  </span>{' '}
                  (chuyển từ <em>Testing</em> sang <em>In production</em>).
                </li>
                <li>
                  <strong>Hoặc chỉ cho bạn bè cụ thể (giữ Testing):</strong> Vào mục{' '}
                  <strong>Test users → + Add users</strong> và thêm Gmail của bạn (ví dụ{' '}
                  <code className="font-mono font-bold">hainguyenvnus14@gmail.com</code>).
                </li>
              </ol>

              <div className="flex flex-wrap items-center gap-2 pt-1">
                <a
                  href={consentScreenUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-[11px]"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>Mở OAuth Consent Screen ({projectId})</span>
                </a>
                <button
                  type="button"
                  onClick={() => handleCopyValue('project', projectId)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white border border-amber-300 hover:bg-amber-100 text-amber-950 font-bold text-[11px]"
                >
                  {copiedKey === 'project' ? (
                    <Check className="w-3.5 h-3.5 text-emerald-600" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                  <span>{copiedKey === 'project' ? 'Đã copy Project ID' : 'Copy Project ID'}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

