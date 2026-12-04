import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  HardDrive,
  CloudUpload,
  CloudDownload,
  CheckCircle2,
  AlertCircle,
  FileJson,
  LogOut,
  RefreshCw,
  Sparkles,
  ShieldCheck,
  Image as ImageIcon,
  FileText,
  Trash2,
  Download,
  Copy,
  ZoomIn,
  X,
  KeyRound,
  ArrowDownUp,
  Crown,
  QrCode,
  Landmark,
  Check,
  Eye,
} from 'lucide-react';
import {
  googleSignIn,
  googleSignOut,
  initGoogleAuth,
  listDriveFiles,
  uploadFileToDrive,
  uploadBinaryBlobToDrive,
  downloadDriveFileText,
  downloadDriveFileAsDataUrl,
  DriveFileItem,
  getCachedAccessToken,
} from '../services/googleDriveService';
import {
  getStudentProfile,
  getStoredQuestionBank,
  getExamSubmissions,
  importQuestionsFromJSON,
} from '../services/storage';
import { LATEST_SITE_CODE, LATEST_SITE_LABEL } from '../data/updateReleases';
import { StudentProfile } from '../types';
import {
  PRO_PLAN_OPTIONS,
  ProPlanOption,
  ProMembershipState,
  SUPPORTED_BANKS,
  RECEIVING_ACCOUNT,
  DEFAULT_PRO_MEMBERSHIP,
  getProMembershipState,
  saveProMembershipState,
  hasActiveProTier,
  buildQrMatrix,
} from './EnglishMasterProHub';

interface GoogleDriveHubProps {
  profile: StudentProfile;
  onRefreshProfile: () => void;
}

interface SavedMediaVaultItem {
  id: string;
  type: 'image' | 'text';
  name: string;
  content: string; // DataURL for image, plain text for text note
  mimeType: string;
  createdAt: string;
  createdAtMs?: number;
  sizeBytes?: number;
  syncedToDrive: boolean;
  driveFileId?: string;
}

const VAULT_STORAGE_KEY = 'em_k1187_drive_media_vault_v1';
const FREE_DRIVE_QUOTA_BYTES = 1.5 * 1024 * 1024 * 1024; // 1.5 GB
const PAID_DRIVE_QUOTA_BYTES = 15 * 1024 * 1024 * 1024; // 15 GB

function estimateItemBytes(item: SavedMediaVaultItem): number {
  if (typeof item.sizeBytes === 'number' && item.sizeBytes > 0) {
    return item.sizeBytes;
  }
  if (item.type === 'image' && item.content.includes(',')) {
    const base64 = item.content.split(',')[1] || '';
    return Math.round((base64.length * 3) / 4);
  }
  return new Blob([item.content || '']).size;
}

function resolveCreatedAtMs(item: SavedMediaVaultItem): number {
  if (typeof item.createdAtMs === 'number' && item.createdAtMs > 0) {
    return item.createdAtMs;
  }
  const idMatch = item.id.match(/(\d{12,14})/);
  if (idMatch) {
    return Number(idMatch[1]);
  }
  return 0;
}

function sortVaultNewestFirst(items: SavedMediaVaultItem[]): SavedMediaVaultItem[] {
  return [...items].sort((a, b) => resolveCreatedAtMs(b) - resolveCreatedAtMs(a));
}

function sortDriveFilesNewestFirst(files: DriveFileItem[]): DriveFileItem[] {
  return [...files].sort((a, b) => {
    const ta = a.modifiedTime ? Date.parse(a.modifiedTime) : 0;
    const tb = b.modifiedTime ? Date.parse(b.modifiedTime) : 0;
    return tb - ta;
  });
}

function formatBytesHuman(bytes: number): string {
  if (bytes <= 0) return '0 KB';
  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(1)} KB`;
  }
  if (bytes < 1024 * 1024 * 1024) {
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  }
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

function readImageAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Không thể đọc tệp ảnh'));
    reader.readAsDataURL(file);
  });
}

function dataUrlToBlob(dataUrl: string): Blob {
  const [header, base64] = dataUrl.split(',');
  const mimeMatch = header.match(/:(.*?);/);
  const mime = mimeMatch ? mimeMatch[1] : 'image/png';
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Blob([bytes], { type: mime });
}

export const GoogleDriveHub: React.FC<GoogleDriveHubProps> = ({
  profile,
  onRefreshProfile,
}) => {
  const [googleUser, setGoogleUser] = useState<any>(null);
  const [accessToken, setAccessToken] = useState<string | null>(getCachedAccessToken());
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [driveFiles, setDriveFiles] = useState<DriveFileItem[]>([]);
  const [pendingImportFileId, setPendingImportFileId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<{
    type: 'success' | 'error' | 'info';
    text: string;
  } | null>(null);

  // Storage Tier State: 1.5 GB Free vs 15 GB Paid (synced with English Master Pro)
  const [proMembership, setProMembership] = useState<ProMembershipState>(() =>
    getProMembershipState()
  );
  const [selectedPlanId, setSelectedPlanId] = useState<ProPlanOption['id']>('pro_6m');
  const [bankName, setBankName] = useState<string>(
    () => getProMembershipState().linkedBankName || SUPPORTED_BANKS[0]
  );
  const [accountNumber, setAccountNumber] = useState<string>(
    () => getProMembershipState().linkedAccountNumber || ''
  );
  const [accountHolder, setAccountHolder] = useState<string>(
    () => getProMembershipState().linkedAccountHolder || ''
  );
  const [showUpgradePanel, setShowUpgradePanel] = useState<boolean>(
    () => !hasActiveProTier(getProMembershipState())
  );

  // Saved Image & Text Vault (always ordered Newest -> Oldest)
  const [saveMode, setSaveMode] = useState<'image' | 'text'>('image');
  const [noteTitle, setNoteTitle] = useState<string>('');
  const [noteText, setNoteText] = useState<string>('');
  const [previewImageDataUrl, setPreviewImageDataUrl] = useState<string>('');
  const [previewImageName, setPreviewImageName] = useState<string>('');
  const [previewImageMime, setPreviewImageMime] = useState<string>('image/png');
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);
  const [driveTextPreview, setDriveTextPreview] = useState<{
    name: string;
    content: string;
  } | null>(null);

  const [vaultItems, setVaultItems] = useState<SavedMediaVaultItem[]>(() => {
    try {
      const raw = localStorage.getItem(VAULT_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return sortVaultNewestFirst(parsed);
      }
    } catch {
      // ignore storage errors
    }
    return [];
  });

  const imageUploadRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const syncPro = (e: Event) => {
      const detail = (e as CustomEvent<ProMembershipState>).detail;
      const next = detail || getProMembershipState();
      setProMembership(next);
    };
    window.addEventListener('em_pro_status_changed', syncPro);
    return () => window.removeEventListener('em_pro_status_changed', syncPro);
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(VAULT_STORAGE_KEY, JSON.stringify(sortVaultNewestFirst(vaultItems)));
    } catch {
      // ignore quota limits
    }
  }, [vaultItems]);

  // Unified Auth + Drive token listener
  useEffect(() => {
    const unsubscribe = initGoogleAuth((user, token) => {
      setGoogleUser(user);
      setAccessToken(token);
      if (user && token) {
        fetchFiles(token);
      } else if (!user) {
        setDriveFiles([]);
      }
    });
    return () => unsubscribe();
  }, []);

  const is15GbPaid = hasActiveProTier(proMembership);
  const activeQuotaBytes = is15GbPaid ? PAID_DRIVE_QUOTA_BYTES : FREE_DRIVE_QUOTA_BYTES;
  const activeQuotaLabel = is15GbPaid ? '15 GB' : '1,5 GB';

  const usedBytes = useMemo(() => {
    const localSyncedIds = new Set(
      vaultItems.map((v) => v.driveFileId).filter((id): id is string => Boolean(id))
    );
    const localBytes = vaultItems.reduce((acc, item) => acc + estimateItemBytes(item), 0);
    const remoteBytes = driveFiles.reduce((acc, file) => {
      if (localSyncedIds.has(file.id)) return acc;
      return acc + (Number(file.size) || 0);
    }, 0);
    return localBytes + remoteBytes;
  }, [vaultItems, driveFiles]);

  const usagePercent = Math.min(100, (usedBytes / activeQuotaBytes) * 100);

  const selectedPlan = useMemo(
    () => PRO_PLAN_OPTIONS.find((p) => p.id === selectedPlanId) || PRO_PLAN_OPTIONS[1],
    [selectedPlanId]
  );

  const cleanCode = (profile.pairingCode || 'K1500').replace(/[^A-Z0-9]/gi, '').toUpperCase();
  const transferMemo = `DRIVE15GB ${selectedPlan.transferCodePrefix} ${cleanCode}`;
  const qrMatrix = useMemo(
    () =>
      buildQrMatrix(
        `VIETQR|${RECEIVING_ACCOUNT.bankName}|${RECEIVING_ACCOUNT.accountNumber}|${selectedPlan.priceVnd}|${transferMemo}`
      ),
    [selectedPlan.priceVnd, transferMemo]
  );

  const fetchFiles = async (token: string) => {
    try {
      setIsLoading(true);
      const files = await listDriveFiles(token);
      setDriveFiles(sortDriveFilesNewestFirst(files));
    } catch (err: any) {
      setStatusMessage({
        type: 'error',
        text: err.message || 'Không thể tải danh sách tệp từ Google Drive.',
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleCopyText = async (id: string, value: string, label?: string) => {
    try {
      await navigator.clipboard?.writeText(value);
      setCopiedId(id);
      setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 2000);
      if (label) {
        setStatusMessage({
          type: 'success',
          text: `Đã sao chép: ${label}`,
        });
      }
    } catch {
      setStatusMessage({
        type: 'error',
        text: 'Trình duyệt không hỗ trợ copy tự động, bạn vui lòng bôi đen để copy thủ công.',
      });
    }
  };

  const handleSignIn = async () => {
    try {
      setIsLoading(true);
      setStatusMessage(null);
      const result = await googleSignIn();
      if (result) {
        setGoogleUser(result.user);
        setAccessToken(result.accessToken);
        onRefreshProfile();
        setStatusMessage({
          type: 'success',
          text: `Đã kết nối thành công tài khoản Google & Google Drive: ${
            result.user.displayName || result.user.email
          } (tự động sắp xếp mới nhất → cũ nhất)!`,
        });
        await fetchFiles(result.accessToken);
      }
    } catch (err: any) {
      setStatusMessage({
        type: 'error',
        text: err.message || 'Đăng nhập Google thất bại. Vui lòng thử lại.',
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleSignOut = async () => {
    try {
      await googleSignOut();
      setGoogleUser(null);
      setAccessToken(null);
      setDriveFiles([]);
      setStatusMessage({
        type: 'info',
        text: 'Đã ngắt kết nối tài khoản Google.',
      });
    } catch (err: any) {
      console.error('Sign out error', err);
    }
  };

  const handleActivate15GbPaid = (e: React.FormEvent) => {
    e.preventDefault();
    const digits = accountNumber.replace(/\s+/g, '');
    if (digits.length < 6 || !/^[0-9]+$/.test(digits)) {
      setStatusMessage({
        type: 'error',
        text: 'Vui lòng nhập số tài khoản ngân hàng hợp lệ (tối thiểu 6 chữ số).',
      });
      return;
    }

    const holderClean = accountHolder.trim().toUpperCase();
    if (holderClean.length < 3) {
      setStatusMessage({
        type: 'error',
        text: 'Vui lòng nhập họ tên chủ tài khoản ngân hàng.',
      });
      return;
    }

    const nextProState: ProMembershipState = {
      tier: 'pro',
      planId: selectedPlan.id,
      planName: `${selectedPlan.name} + Google Drive 15 GB`,
      amountVnd: selectedPlan.priceVnd,
      linkedBankName: bankName,
      linkedAccountNumber: digits,
      linkedAccountHolder: holderClean,
      transferReference: transferMemo,
      activatedAt: new Date().toISOString(),
    };

    saveProMembershipState(nextProState);
    setProMembership(nextProState);
    setShowUpgradePanel(false);
    setStatusMessage({
      type: 'success',
      text: `Đã liên kết ${bankName} (****${digits.slice(-4)}) & xác nhận QR ${selectedPlan.priceFormatted}. Dung lượng Google Drive của bạn đã nâng lên 15 GB (English Master Pro + Eduction)!`,
    });
  };

  const handleDowngradeToFree15Gb = () => {
    saveProMembershipState(DEFAULT_PRO_MEMBERSHIP);
    setProMembership(DEFAULT_PRO_MEMBERSHIP);
    setShowUpgradePanel(true);
    setStatusMessage({
      type: 'info',
      text: 'Đã chuyển về gói miễn phí tối đa 1,5 GB.',
    });
  };

  const handleSelectImageFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await readImageAsDataUrl(file);
      setPreviewImageDataUrl(dataUrl);
      setPreviewImageName(file.name);
      setPreviewImageMime(file.type || 'image/png');
    } catch {
      setStatusMessage({ type: 'error', text: 'Không thể đọc tệp hình ảnh đã chọn.' });
    }
    e.target.value = '';
  };

  const handleSaveImageItem = async () => {
    if (!previewImageDataUrl) {
      setStatusMessage({ type: 'error', text: 'Vui lòng chọn một hình ảnh trước khi lưu.' });
      return;
    }

    const blob = dataUrlToBlob(previewImageDataUrl);
    if (usedBytes + blob.size > activeQuotaBytes) {
      setShowUpgradePanel(true);
      setStatusMessage({
        type: 'error',
        text: `Đã vượt giới hạn ${activeQuotaLabel}. Hãy nâng cấp lên gói 15 GB (quét QR & liên kết ngân hàng) để lưu thêm!`,
      });
      return;
    }

    const nowMs = Date.now();
    const fileName =
      previewImageName.trim() ||
      `${LATEST_SITE_CODE}_HinhAnh_${new Date(nowMs).toISOString().slice(0, 10)}.png`;
    let syncedToDrive = false;
    let driveFileId: string | undefined;

    if (accessToken) {
      try {
        setIsLoading(true);
        const uploaded = await uploadBinaryBlobToDrive(
          accessToken,
          fileName,
          blob,
          previewImageMime
        );
        syncedToDrive = true;
        driveFileId = uploaded.id;
        await fetchFiles(accessToken);
      } catch (err: any) {
        setStatusMessage({
          type: 'error',
          text: `Đã lưu hình ảnh vào kho xem trước, nhưng tải lên Drive gặp lỗi: ${err.message}`,
        });
      } finally {
        setIsLoading(false);
      }
    }

    const newItem: SavedMediaVaultItem = {
      id: `vault-img-${nowMs}`,
      type: 'image',
      name: fileName,
      content: previewImageDataUrl,
      mimeType: previewImageMime,
      createdAt: new Date(nowMs).toLocaleString('vi-VN'),
      createdAtMs: nowMs,
      sizeBytes: blob.size,
      syncedToDrive,
      driveFileId,
    };

    setVaultItems((prev) => sortVaultNewestFirst([newItem, ...prev]));
    setPreviewImageDataUrl('');
    setPreviewImageName('');

    setStatusMessage({
      type: 'success',
      text: syncedToDrive
        ? `Đã lưu hình ảnh "${fileName}" lên Google Drive và xếp đầu danh sách (Mới nhất → Cũ nhất)!`
        : `Đã lưu hình ảnh "${fileName}" ở vị trí mới nhất! (Kết nối Google Drive để đồng bộ trực tiếp lên Drive).`,
    });
  };

  const handleSaveTextItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!noteText.trim()) {
      setStatusMessage({ type: 'error', text: 'Vui lòng nhập nội dung văn bản cần lưu.' });
      return;
    }

    const textBytes = new Blob([noteText.trim()]).size;
    if (usedBytes + textBytes > activeQuotaBytes) {
      setShowUpgradePanel(true);
      setStatusMessage({
        type: 'error',
        text: `Đã vượt giới hạn ${activeQuotaLabel}. Hãy nâng cấp lên gói 15 GB để lưu thêm văn bản!`,
      });
      return;
    }

    const nowMs = Date.now();
    const rawTitle = noteTitle.trim() || `GhiChu_${LATEST_SITE_CODE}_${nowMs}`;
    const fileName = rawTitle.endsWith('.txt') ? rawTitle : `${rawTitle}.txt`;
    let syncedToDrive = false;
    let driveFileId: string | undefined;

    if (accessToken) {
      try {
        setIsLoading(true);
        const uploaded = await uploadFileToDrive(accessToken, fileName, noteText.trim(), 'text/plain');
        syncedToDrive = true;
        driveFileId = uploaded.id;
        await fetchFiles(accessToken);
      } catch (err: any) {
        setStatusMessage({
          type: 'error',
          text: `Đã lưu văn bản vào kho xem trước, nhưng tải lên Drive gặp lỗi: ${err.message}`,
        });
      } finally {
        setIsLoading(false);
      }
    }

    const newItem: SavedMediaVaultItem = {
      id: `vault-txt-${nowMs}`,
      type: 'text',
      name: fileName,
      content: noteText.trim(),
      mimeType: 'text/plain',
      createdAt: new Date(nowMs).toLocaleString('vi-VN'),
      createdAtMs: nowMs,
      sizeBytes: textBytes,
      syncedToDrive,
      driveFileId,
    };

    setVaultItems((prev) => sortVaultNewestFirst([newItem, ...prev]));
    setNoteTitle('');
    setNoteText('');

    setStatusMessage({
      type: 'success',
      text: syncedToDrive
        ? `Đã lưu văn bản "${fileName}" lên Google Drive (xếp từ mới nhất đến cũ nhất)!`
        : `Đã lưu văn bản "${fileName}" và xếp đầu danh sách! (Kết nối Google Drive để đồng bộ lên Drive).`,
    });
  };

  const handleSyncVaultItemToDrive = async (item: SavedMediaVaultItem) => {
    if (!accessToken) {
      setStatusMessage({
        type: 'info',
        text: 'Vui lòng bấm "Cấp quyền phiên Google Drive" hoặc "Đăng nhập Google" trước để đồng bộ tệp lên Drive.',
      });
      return;
    }

    try {
      setIsLoading(true);
      const uploaded =
        item.type === 'image'
          ? await uploadBinaryBlobToDrive(
              accessToken,
              item.name,
              dataUrlToBlob(item.content),
              item.mimeType
            )
          : await uploadFileToDrive(accessToken, item.name, item.content, 'text/plain');

      setVaultItems((prev) =>
        sortVaultNewestFirst(
          prev.map((v) =>
            v.id === item.id ? { ...v, syncedToDrive: true, driveFileId: uploaded.id } : v
          )
        )
      );
      await fetchFiles(accessToken);
      setStatusMessage({
        type: 'success',
        text: `Đã liên kết & đồng bộ "${item.name}" lên Google Drive!`,
      });
    } catch (err: any) {
      setStatusMessage({ type: 'error', text: `Lỗi đồng bộ Drive: ${err.message}` });
    } finally {
      setIsLoading(false);
    }
  };

  // Batch sync all unsynced local images & texts strictly Newest -> Oldest
  const handleSyncAllUnsyncedToDrive = async () => {
    if (!accessToken) {
      setStatusMessage({
        type: 'info',
        text: 'Vui lòng kết nối Google Drive trước khi đồng bộ hàng loạt.',
      });
      return;
    }

    const orderedUnsynced = sortVaultNewestFirst(vaultItems).filter((item) => !item.syncedToDrive);
    if (orderedUnsynced.length === 0) {
      setStatusMessage({
        type: 'info',
        text: 'Tất cả hình ảnh và văn bản đã được liên kết với Google Drive.',
      });
      return;
    }

    setIsLoading(true);
    let syncedCount = 0;
    const syncedIdMap = new Map<string, string>();
    try {
      for (const item of orderedUnsynced) {
        const uploaded =
          item.type === 'image'
            ? await uploadBinaryBlobToDrive(
                accessToken,
                item.name,
                dataUrlToBlob(item.content),
                item.mimeType
              )
            : await uploadFileToDrive(accessToken, item.name, item.content, 'text/plain');
        syncedIdMap.set(item.id, uploaded.id);
        syncedCount++;
      }

      setVaultItems((prev) =>
        sortVaultNewestFirst(
          prev.map((v) =>
            syncedIdMap.has(v.id)
              ? { ...v, syncedToDrive: true, driveFileId: syncedIdMap.get(v.id) }
              : v
          )
        )
      );
      await fetchFiles(accessToken);
      setStatusMessage({
        type: 'success',
        text: `Đã kết nối & đẩy ${syncedCount} hình ảnh / văn bản lên Google Drive (theo thứ tự từ mới nhất đến cũ nhất)!`,
      });
    } catch (err: any) {
      setStatusMessage({
        type: 'error',
        text: `Đã đồng bộ ${syncedCount} mục, mục tiếp theo gặp lỗi: ${err.message}`,
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handlePreviewDriveFile = async (file: DriveFileItem) => {
    if (!accessToken) return;
    try {
      setIsLoading(true);
      if (file.mimeType?.startsWith('image/')) {
        const dataUrl = await downloadDriveFileAsDataUrl(accessToken, file.id);
        setLightboxUrl(dataUrl);
      } else {
        const textContent = await downloadDriveFileText(accessToken, file.id);
        setDriveTextPreview({ name: file.name, content: textContent });
      }
    } catch (err: any) {
      setStatusMessage({
        type: 'error',
        text: err.message || 'Không thể mở xem tệp từ Google Drive.',
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleDownloadVaultItem = (item: SavedMediaVaultItem) => {
    const link = document.createElement('a');
    if (item.type === 'image') {
      link.href = item.content;
    } else {
      const blob = new Blob([item.content], { type: 'text/plain;charset=utf-8' });
      link.href = URL.createObjectURL(blob);
    }
    link.download = item.name;
    link.click();
  };

  const handleBackupQuestionBank = async () => {
    if (!accessToken) return;
    try {
      setIsLoading(true);
      const questions = getStoredQuestionBank();
      const content = JSON.stringify(questions, null, 2);
      const fileName = `EnglishMaster_${LATEST_SITE_CODE}_QuestionBank_${new Date().toISOString().split('T')[0]}.json`;

      const uploaded = await uploadFileToDrive(accessToken, fileName, content);
      setStatusMessage({
        type: 'success',
        text: `Đã sao lưu thành công ${questions.length} câu hỏi lên Google Drive: ${uploaded.name}!`,
      });
      fetchFiles(accessToken);
    } catch (err: any) {
      setStatusMessage({
        type: 'error',
        text: `Lỗi sao lưu: ${err.message}`,
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleBackupStudyReport = async () => {
    if (!accessToken) return;
    try {
      setIsLoading(true);
      const p = getStudentProfile();
      const submissions = getExamSubmissions();
      const reportData = {
        studentProfile: p,
        totalExamSubmissions: submissions.length,
        submissionsSummary: submissions.map((s) => ({
          examTitle: s.examTitle,
          score: s.scoreOutOf10,
          date: new Date(s.timestamp).toLocaleString('vi-VN'),
        })),
        exportedAt: new Date().toISOString(),
      };

      const content = JSON.stringify(reportData, null, 2);
      const fileName = `EnglishMaster_${LATEST_SITE_CODE}_StudyReport_${p.name.replace(/\s+/g, '_')}_${new Date().toISOString().split('T')[0]}.json`;

      const uploaded = await uploadFileToDrive(accessToken, fileName, content);
      setStatusMessage({
        type: 'success',
        text: `Đã xuất báo cáo tiến độ học tập của ${p.name} lên Google Drive: ${uploaded.name}!`,
      });
      fetchFiles(accessToken);
    } catch (err: any) {
      setStatusMessage({
        type: 'error',
        text: `Lỗi xuất báo cáo: ${err.message}`,
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleImportFile = async (file: DriveFileItem) => {
    if (!accessToken) return;
    try {
      setIsLoading(true);
      setPendingImportFileId(null);
      const fileText = await downloadDriveFileText(accessToken, file.id);
      const res = importQuestionsFromJSON(fileText);

      if (res.success) {
        setStatusMessage({
          type: 'success',
          text: `Đã nhập thành công ${res.count} câu hỏi từ Google Drive vào Ngân hàng câu hỏi ứng dụng!`,
        });
        onRefreshProfile();
      } else {
        setStatusMessage({
          type: 'error',
          text: `Lỗi nhập tệp: ${res.error}`,
        });
      }
    } catch (err: any) {
      setStatusMessage({
        type: 'error',
        text: `Không thể đọc tệp từ Google Drive: ${err.message}`,
      });
    } finally {
      setIsLoading(false);
    }
  };

  const orderedVaultItems = useMemo(() => sortVaultNewestFirst(vaultItems), [vaultItems]);
  const orderedDriveFiles = useMemo(() => sortDriveFilesNewestFirst(driveFiles), [driveFiles]);
  const unsyncedCount = orderedVaultItems.filter((v) => !v.syncedToDrive).length;

  return (
    <div className="max-w-5xl mx-auto py-8 px-4 space-y-6">
      {/* Header Banner */}
      <div className="bg-gradient-to-r from-blue-700 via-indigo-800 to-purple-900 rounded-3xl p-6 sm:p-8 text-white shadow-xl relative overflow-hidden flex flex-col md:flex-row items-center justify-between gap-6">
        <div className="space-y-2 max-w-xl">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 text-emerald-200 text-xs font-bold border border-white/20">
            <HardDrive className="w-4 h-4 text-sky-300" />
            <span>
              Google Drive • {LATEST_SITE_LABEL} • Tối đa {activeQuotaLabel}
            </span>
          </div>
          <h1 className="text-xl sm:text-2xl font-black tracking-tight">
            Kho Google Drive: Hình Ảnh &amp; Văn Bản (Mới nhất → Cũ nhất)
          </h1>
          <p className="text-xs sm:text-sm text-blue-100 leading-relaxed">
            Lưu trữ và liên kết hình ảnh, văn bản lên Google Drive sắp xếp tự động{' '}
            <strong>từ mới nhất đến cũ nhất</strong>. Dung lượng mặc định{' '}
            <strong className="text-amber-300">tối đa 1,5 GB miễn phí</strong>; nâng cấp{' '}
            <strong className="text-emerald-300">15 GB trả phí</strong> (quét QR &amp; liên kết ngân hàng giống English Master Pro).
          </p>
        </div>

        {/* Google Account Status Badge */}
        {googleUser ? (
          <div className="bg-white/15 backdrop-blur-md p-4 rounded-2xl border border-white/20 flex flex-col gap-2 shrink-0 min-w-[230px]">
            <div className="flex items-center gap-3">
              {googleUser.photoURL ? (
                <img
                  src={googleUser.photoURL}
                  alt={googleUser.displayName || 'Google Avatar'}
                  referrerPolicy="no-referrer"
                  className="w-11 h-11 rounded-full border-2 border-amber-300 shadow-md object-cover"
                />
              ) : (
                <div className="w-11 h-11 rounded-full bg-amber-400 text-amber-950 font-bold flex items-center justify-center text-lg">
                  {(googleUser.displayName || googleUser.email || 'G').charAt(0)}
                </div>
              )}
              <div className="text-left text-xs min-w-0">
                <div className="font-bold text-amber-300 flex items-center gap-1 truncate">
                  <span className="truncate">{googleUser.displayName || 'Tài khoản Google'}</span>
                  <ShieldCheck className="w-4 h-4 text-emerald-300 shrink-0" />
                </div>
                <div className="text-[11px] text-blue-100 truncate">{googleUser.email}</div>
              </div>
            </div>

            {!accessToken ? (
              <button
                type="button"
                onClick={handleSignIn}
                disabled={isLoading}
                className="w-full py-2 px-3 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs flex items-center justify-center gap-1.5 shadow-sm"
              >
                <KeyRound className="w-3.5 h-3.5" />
                <span>Cấp quyền phiên Google Drive (1 chạm)</span>
              </button>
            ) : (
              <div className="flex items-center justify-between pt-1 border-t border-white/15 text-[11px]">
                <span className="text-emerald-300 font-bold flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5" /> Drive đã kết nối
                </span>
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="text-rose-200 hover:text-rose-100 font-bold flex items-center gap-1"
                >
                  <LogOut className="w-3 h-3" /> Đăng xuất
                </button>
              </div>
            )}
          </div>
        ) : (
          <div className="shrink-0">
            <button
              type="button"
              onClick={handleSignIn}
              disabled={isLoading}
              className="px-5 py-3 rounded-2xl bg-white hover:bg-slate-100 text-slate-800 font-bold text-xs shadow-xl flex items-center gap-3 transition-transform hover:scale-105 active:scale-95"
            >
              <svg className="w-5 h-5 shrink-0" viewBox="0 0 48 48">
                <path
                  fill="#EA4335"
                  d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
                />
                <path
                  fill="#4285F4"
                  d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
                />
                <path
                  fill="#FBBC05"
                  d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
                />
                <path
                  fill="#34A853"
                  d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
                />
              </svg>
              <span>Đăng nhập Google &amp; Kết nối Drive</span>
            </button>
          </div>
        )}
      </div>

      {/* Status Notice Banner */}
      {statusMessage && (
        <div
          className={`p-4 rounded-2xl border space-y-2 text-xs font-bold ${
            statusMessage.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : statusMessage.type === 'error'
              ? 'bg-rose-50 border-rose-200 text-rose-800'
              : 'bg-blue-50 border-blue-200 text-blue-800'
          }`}
        >
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              {statusMessage.type === 'success' ? (
                <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
              ) : (
                <AlertCircle className="w-5 h-5 text-rose-600 shrink-0" />
              )}
              <span>{statusMessage.text}</span>
            </div>
            <button
              type="button"
              onClick={() => setStatusMessage(null)}
              className="text-slate-400 hover:text-slate-600 font-normal shrink-0"
            >
              ✕
            </button>
          </div>

          {statusMessage.type === 'error' &&
            (statusMessage.text.includes('403') ||
              statusMessage.text.includes('Testing') ||
              statusMessage.text.includes('cửa sổ')) && (
              <div className="p-3 rounded-xl bg-white/80 border border-rose-200 text-[11px] font-medium text-slate-700 space-y-1">
                <div>
                  • <strong>Người dùng được chia sẻ:</strong> Bạn vẫn có thể lưu hình ảnh &amp; văn bản vào{' '}
                  <strong>Kho lưu trữ cục bộ bên dưới</strong> và tải về máy bình thường mà không cần đăng nhập Google Drive.
                </div>
                <div>
                  • <strong>Chủ ứng dụng (Project gen-lang-client-0371698916):</strong> Để mở Drive OAuth cho Gmail ngoài, hãy vào{' '}
                  <a
                    href="https://console.cloud.google.com/apis/credentials/consent?project=gen-lang-client-0371698916"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-indigo-700 font-bold underline"
                  >
                    Google Cloud OAuth Consent Screen
                  </a>{' '}
                  và bấm <strong>Publish App</strong> hoặc thêm Gmail vào <strong>Test users</strong>.
                </div>
              </div>
            )}
        </div>
      )}

      {/* Storage Tier Card: 1.5 GB Free vs 15 GB Paid */}
      <div className="bg-white rounded-3xl border-2 border-indigo-200 p-6 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span
                className={`px-2.5 py-0.5 rounded-full text-[11px] font-black uppercase ${
                  is15GbPaid
                    ? 'bg-amber-400 text-amber-950'
                    : 'bg-emerald-100 text-emerald-900'
                }`}
              >
                {is15GbPaid
                  ? 'Gói Trả Phí • Tối đa 15 GB (English Master Pro)'
                  : 'Gói Miễn Phí • Tối đa 1,5 GB'}
              </span>
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-indigo-50 text-indigo-800 border border-indigo-200 text-[11px] font-bold">
                <ArrowDownUp className="w-3 h-3" />
                <span>Kết nối: Mới nhất → Cũ nhất</span>
              </span>
            </div>
            <h2 className="text-base font-black text-slate-900">
              Dung Lượng Lưu Trữ Hình Ảnh &amp; Văn Bản Liên Kết Google Drive
            </h2>
          </div>

          <div className="flex items-center gap-2">
            {is15GbPaid ? (
              <button
                type="button"
                onClick={handleDowngradeToFree15Gb}
                className="px-3 py-2 rounded-xl border border-slate-300 hover:bg-slate-100 text-slate-700 text-xs font-bold"
              >
                Về gói 1,5 GB miễn phí
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setShowUpgradePanel((prev) => !prev)}
                className="px-4 py-2 rounded-xl bg-gradient-to-r from-amber-400 to-orange-400 hover:from-amber-500 hover:to-orange-500 text-slate-950 font-black text-xs flex items-center gap-1.5 shadow-sm"
              >
                <Crown className="w-4 h-4" />
                <span>{showUpgradePanel ? 'Ẩn bảng nâng cấp 15 GB' : 'Nâng cấp 15 GB (Trả phí)'}</span>
              </button>
            )}
          </div>
        </div>

        {/* Quota Progress Bar */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs font-bold">
            <span className="text-slate-700">
              Đã dùng: <strong className="text-indigo-700 font-mono">{formatBytesHuman(usedBytes)}</strong> /{' '}
              <strong className="text-slate-900 font-mono">{activeQuotaLabel}</strong>
            </span>
            <span className="text-slate-500 font-mono">{usagePercent.toFixed(2)}%</span>
          </div>
          <div className="w-full h-3 rounded-full bg-slate-100 border border-slate-200 overflow-hidden">
            <div
              className={`h-full transition-all duration-300 ${
                usagePercent > 85
                  ? 'bg-rose-500'
                  : is15GbPaid
                  ? 'bg-gradient-to-r from-amber-400 to-indigo-600'
                  : 'bg-gradient-to-r from-emerald-500 to-sky-500'
              }`}
              style={{ width: `${Math.max(2, usagePercent)}%` }}
            />
          </div>
          <p className="text-[11px] text-slate-500">
            Hiện tại Google Drive miễn phí hỗ trợ tối đa <strong>1,5 GB</strong> (1.536 MB). Gói <strong>15 GB</strong> (15.360 MB) trả phí áp dụng cùng bảng giá &amp; liên kết ngân hàng với <strong>English Master Pro</strong>.
          </p>
        </div>

        {/* Paid 15GB Upgrade Panel (Same QR + Bank Linking as English Master Pro) */}
        {!is15GbPaid && showUpgradePanel && (
          <div className="pt-4 border-t border-slate-200 space-y-5">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {PRO_PLAN_OPTIONS.filter((p) => p.tierType === 'pro').map((plan) => {
                const isSelected = plan.id === selectedPlanId;
                return (
                  <button
                    key={plan.id}
                    type="button"
                    onClick={() => setSelectedPlanId(plan.id)}
                    className={`text-left p-4 rounded-2xl border-2 transition-all space-y-1.5 ${
                      isSelected
                        ? 'border-indigo-600 bg-indigo-50/70 shadow-sm'
                        : 'border-slate-200 bg-slate-50/50 hover:border-indigo-300'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-black text-slate-900">
                        Drive 15 GB • {plan.name.split('•')[1]?.trim()}
                      </span>
                      {plan.badge && (
                        <span className="px-2 py-0.5 rounded-full bg-amber-400 text-amber-950 text-[10px] font-black">
                          {plan.badge}
                        </span>
                      )}
                    </div>
                    <div className="text-xl font-black text-indigo-700">{plan.priceFormatted}</div>
                    <div className="text-[11px] text-slate-600">
                      Mở khóa Google Drive 15 GB + English Master Pro (+ luôn cả Eduction)
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              {/* QR Code Transfer */}
              <div className="lg:col-span-5 p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3 flex flex-col items-center">
                <div className="w-full flex items-center justify-between text-xs font-black text-slate-900">
                  <span className="flex items-center gap-1.5">
                    <QrCode className="w-4 h-4 text-indigo-600" />
                    <span>Mã QR Chuyển Tiền 15 GB</span>
                  </span>
                  <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px]">
                    VietQR 24/7
                  </span>
                </div>

                <div className="p-2.5 bg-white rounded-2xl border-2 border-indigo-600 shadow-xs">
                  <svg
                    viewBox="0 0 21 21"
                    className="w-36 h-36"
                    role="img"
                    aria-label={`Mã QR nâng cấp 15 GB ${selectedPlan.priceFormatted}`}
                  >
                    <rect width="21" height="21" fill="#FFFFFF" />
                    {qrMatrix.map((row, r) =>
                      row.map((filled, c) =>
                        filled ? (
                          <rect key={`${r}-${c}`} x={c} y={r} width="1" height="1" fill="#0F172A" />
                        ) : null
                      )
                    )}
                  </svg>
                </div>

                <div className="text-center space-y-0.5">
                  <div className="text-lg font-black text-rose-600">{selectedPlan.priceFormatted}</div>
                  <div className="text-[11px] font-semibold text-slate-600">
                    {RECEIVING_ACCOUNT.bankName} • STK:{' '}
                    <span className="font-mono font-bold text-indigo-800">
                      {RECEIVING_ACCOUNT.accountNumber}
                    </span>
                  </div>
                  <div className="text-[11px] font-mono font-bold text-amber-800 bg-amber-100 px-2 py-0.5 rounded">
                    ND: {transferMemo}
                  </div>
                </div>
              </div>

              {/* Bank Account Linking Form */}
              <form
                onSubmit={handleActivate15GbPaid}
                className="lg:col-span-7 p-4 rounded-2xl bg-indigo-50/40 border border-indigo-200 space-y-3"
              >
                <div className="flex items-center gap-2 text-xs font-black text-slate-900">
                  <Landmark className="w-4 h-4 text-indigo-600" />
                  <span>Liên Kết Tài Khoản Ngân Hàng Để Nhận Dung Lượng 15 GB</span>
                </div>

                <div className="space-y-1">
                  <label className="block text-[11px] font-bold text-slate-700">
                    1. Chọn ngân hàng liên kết
                  </label>
                  <select
                    value={bankName}
                    onChange={(e) => setBankName(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-semibold text-slate-900"
                  >
                    {SUPPORTED_BANKS.map((b) => (
                      <option key={b} value={b}>
                        {b}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="block text-[11px] font-bold text-slate-700">
                      2. Số tài khoản ngân hàng
                    </label>
                    <input
                      type="text"
                      inputMode="numeric"
                      value={accountNumber}
                      onChange={(e) => setAccountNumber(e.target.value)}
                      placeholder="VD: 19036888999"
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-mono font-bold text-slate-900"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="block text-[11px] font-bold text-slate-700">
                      3. Tên chủ tài khoản (Không dấu)
                    </label>
                    <input
                      type="text"
                      value={accountHolder}
                      onChange={(e) => setAccountHolder(e.target.value)}
                      placeholder="VD: NGUYEN VAN A"
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-bold uppercase text-slate-900"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  className="w-full py-2.5 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-black text-xs flex items-center justify-center gap-2 shadow-sm"
                >
                  <Crown className="w-4 h-4 text-amber-300" />
                  <span>
                    Liên kết ngân hàng &amp; Kích hoạt Google Drive 15 GB ({selectedPlan.priceFormatted})
                  </span>
                </button>
              </form>
            </div>
          </div>
        )}
      </div>

      {/* Save Image or Text to Google Drive + Newest -> Oldest Visual Vault */}
      <div className="bg-white p-6 rounded-3xl border border-indigo-100 shadow-sm space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
          <div>
            <h2 className="text-base font-black text-slate-900">
              Lưu Hình Ảnh &amp; Văn Bản Liên Kết Google Drive
            </h2>
            <p className="text-xs text-slate-500">
              Tự động lưu và kết nối với Google Drive theo thứ tự{' '}
              <strong>từ mới nhất đến cũ nhất</strong>.
            </p>
          </div>

          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl">
            <button
              type="button"
              onClick={() => setSaveMode('image')}
              className={`px-3.5 py-2 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-colors ${
                saveMode === 'image'
                  ? 'bg-white text-indigo-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <ImageIcon className="w-4 h-4" />
              <span>Lưu Hình Ảnh</span>
            </button>
            <button
              type="button"
              onClick={() => setSaveMode('text')}
              className={`px-3.5 py-2 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-colors ${
                saveMode === 'text'
                  ? 'bg-white text-indigo-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <FileText className="w-4 h-4" />
              <span>Lưu Văn Bản</span>
            </button>
          </div>
        </div>

        {saveMode === 'image' ? (
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
              <button
                type="button"
                onClick={() => imageUploadRef.current?.click()}
                className="px-4 py-3 rounded-xl border-2 border-dashed border-indigo-300 bg-indigo-50/50 hover:bg-indigo-50 text-indigo-800 text-xs font-bold flex items-center justify-center gap-2"
              >
                <ImageIcon className="w-4 h-4" />
                <span>Chọn Hình Ảnh Từ Thiết Bị (PNG, JPG, WebP)</span>
              </button>

              {previewImageDataUrl && (
                <input
                  type="text"
                  value={previewImageName}
                  onChange={(e) => setPreviewImageName(e.target.value)}
                  placeholder="Tên tệp ảnh..."
                  className="flex-1 px-3 py-2.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-800"
                />
              )}

              <button
                type="button"
                onClick={handleSaveImageItem}
                disabled={isLoading || !previewImageDataUrl}
                className="px-5 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white font-bold text-xs shadow-sm flex items-center justify-center gap-2 shrink-0"
              >
                <CloudUpload className="w-4 h-4" />
                <span>{accessToken ? 'Lưu Ảnh Lên Google Drive' : 'Lưu Ảnh & Hiển Thị'}</span>
              </button>

              <input
                ref={imageUploadRef}
                type="file"
                accept="image/*"
                onChange={handleSelectImageFile}
                className="hidden"
              />
            </div>

            {previewImageDataUrl && (
              <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200 flex items-center gap-4">
                <img
                  src={previewImageDataUrl}
                  alt="Ảnh xem trước"
                  className="w-24 h-24 rounded-xl object-cover border border-slate-300 shrink-0"
                />
                <div className="text-xs space-y-1 min-w-0">
                  <div className="font-bold text-slate-900 truncate">{previewImageName}</div>
                  <p className="text-slate-500">
                    Sẵn sàng lưu ở vị trí mới nhất và liên kết với Google Drive.
                  </p>
                </div>
              </div>
            )}
          </div>
        ) : (
          <form onSubmit={handleSaveTextItem} className="space-y-3">
            <input
              type="text"
              value={noteTitle}
              onChange={(e) => setNoteTitle(e.target.value)}
              placeholder={`Tên tệp văn bản (VD: Tu_vung_Lop8_${LATEST_SITE_CODE}.txt)`}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 focus:border-indigo-500 text-xs font-bold text-slate-900"
            />
            <textarea
              rows={4}
              value={noteText}
              onChange={(e) => setNoteText(e.target.value)}
              placeholder="Nhập nội dung văn bản, từ vựng, công thức ngữ pháp hoặc đoạn viết tiếng Anh cần lưu..."
              className="w-full p-3.5 rounded-xl border border-slate-200 focus:border-indigo-500 text-xs font-medium text-slate-900"
            />
            <div className="flex justify-end">
              <button
                type="submit"
                disabled={isLoading || !noteText.trim()}
                className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white font-bold text-xs shadow-sm flex items-center gap-2"
              >
                <CloudUpload className="w-4 h-4" />
                <span>{accessToken ? 'Lưu Văn Bản Lên Google Drive' : 'Lưu Văn Bản & Hiển Thị'}</span>
              </button>
            </div>
          </form>
        )}

        {/* Saved Items Gallery (Newest -> Oldest) */}
        <div className="border-t border-slate-100 pt-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <h3 className="text-xs font-black text-slate-800 uppercase tracking-wider">
                Hình Ảnh &amp; Văn Bản Đã Lưu ({orderedVaultItems.length})
              </h3>
              <span className="px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 text-[10px] font-bold">
                Mới nhất → Cũ nhất
              </span>
            </div>

            {unsyncedCount > 0 && (
              <button
                type="button"
                disabled={isLoading}
                onClick={handleSyncAllUnsyncedToDrive}
                className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold flex items-center gap-1.5 shadow-2xs"
              >
                <CloudUpload className="w-3.5 h-3.5" />
                <span>Liên kết tất cả lên Drive ({unsyncedCount})</span>
              </button>
            )}
          </div>

          {orderedVaultItems.length === 0 ? (
            <div className="p-6 rounded-2xl bg-slate-50 border border-slate-200/80 text-center text-xs text-slate-500">
              Chưa có hình ảnh hay văn bản nào được lưu. Hãy chọn ảnh hoặc nhập văn bản ở trên để lưu và liên kết Google Drive!
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {orderedVaultItems.map((item) => (
                <div
                  key={item.id}
                  className="p-3.5 rounded-2xl border border-slate-200 bg-slate-50/70 flex flex-col justify-between gap-3"
                >
                  <div className="space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        {item.type === 'image' ? (
                          <ImageIcon className="w-4 h-4 text-indigo-600 shrink-0" />
                        ) : (
                          <FileText className="w-4 h-4 text-emerald-600 shrink-0" />
                        )}
                        <span className="font-bold text-xs text-slate-900 truncate">{item.name}</span>
                      </div>
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-md shrink-0 ${
                          item.syncedToDrive
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {item.syncedToDrive ? 'Đã liên kết Drive' : 'Chờ đẩy Drive'}
                      </span>
                    </div>

                    {item.type === 'image' ? (
                      <button
                        type="button"
                        onClick={() => setLightboxUrl(item.content)}
                        className="relative group w-full h-36 rounded-xl overflow-hidden border border-slate-200 bg-white block"
                      >
                        <img
                          src={item.content}
                          alt={item.name}
                          className="w-full h-full object-cover"
                        />
                        <span className="opacity-0 group-hover:opacity-100 transition-opacity absolute bottom-2 right-2 p-1.5 rounded-lg bg-black/60 text-white">
                          <ZoomIn className="w-3.5 h-3.5" />
                        </span>
                      </button>
                    ) : (
                      <div className="p-2.5 rounded-xl bg-white border border-slate-200 text-[11px] text-slate-700 h-36 overflow-y-auto whitespace-pre-wrap leading-relaxed">
                        {item.content}
                      </div>
                    )}

                    <div className="flex items-center justify-between text-[10px] text-slate-400 font-mono">
                      <span>{item.createdAt}</span>
                      <span>{formatBytesHuman(estimateItemBytes(item))}</span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-slate-200/70">
                    {!item.syncedToDrive && (
                      <button
                        type="button"
                        onClick={() => handleSyncVaultItemToDrive(item)}
                        className="px-2.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-[11px] font-bold flex items-center gap-1"
                      >
                        <CloudUpload className="w-3 h-3" />
                        <span>Đẩy lên Drive</span>
                      </button>
                    )}

                    {item.type === 'text' && (
                      <button
                        type="button"
                        onClick={() => handleCopyText(item.id, item.content, `nội dung "${item.name}"`)}
                        className="px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 hover:bg-slate-100 text-slate-700 text-[11px] font-bold flex items-center gap-1"
                      >
                        {copiedId === item.id ? (
                          <Check className="w-3 h-3 text-emerald-600" />
                        ) : (
                          <Copy className="w-3 h-3" />
                        )}
                        <span>{copiedId === item.id ? 'Đã chép' : 'Sao chép'}</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => handleDownloadVaultItem(item)}
                      className="px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 hover:bg-slate-100 text-slate-700 text-[11px] font-bold flex items-center gap-1"
                    >
                      <Download className="w-3 h-3" />
                      <span>Tải</span>
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        setVaultItems((prev) =>
                          sortVaultNewestFirst(prev.filter((v) => v.id !== item.id))
                        )
                      }
                      className="ml-auto p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                      aria-label="Xóa tệp đã lưu"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Account Info Notice */}
      <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-indigo-100 text-indigo-700 flex items-center justify-center font-bold text-sm">
            {profile.name.charAt(0)}
          </div>
          <div>
            <div className="text-xs font-black text-slate-800">
              Tên tài khoản người dùng:{' '}
              <span className="text-indigo-600 underline">{profile.name}</span>
            </div>
            <p className="text-[11px] text-slate-500">
              Khi đăng nhập Google, hình ảnh &amp; văn bản được liên kết với Google Drive theo thứ tự mới nhất → cũ nhất.
            </p>
          </div>
        </div>

        {!googleUser ? (
          <button
            type="button"
            onClick={handleSignIn}
            className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs shrink-0"
          >
            Kết nối Google ngay
          </button>
        ) : !accessToken ? (
          <button
            type="button"
            onClick={handleSignIn}
            className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 font-bold text-xs shrink-0"
          >
            Cấp quyền phiên Drive (1 chạm)
          </button>
        ) : null}
      </div>

      {/* Main Drive JSON Backup & Browse Section (Newest -> Oldest) */}
      {googleUser && accessToken && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Export / Backup Section */}
          <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-md space-y-4">
            <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
              <CloudUpload className="w-5 h-5 text-blue-600" />
              <h3 className="text-sm font-black text-slate-900 uppercase tracking-wider">
                Sao Lưu Lên Google Drive
              </h3>
            </div>

            <p className="text-xs text-slate-600 leading-relaxed">
              Lưu trữ an toàn dữ liệu đề thi và báo cáo học tập trực tiếp vào tài khoản Google Drive cá nhân của bạn.
            </p>

            <div className="space-y-3 pt-2">
              <button
                type="button"
                onClick={handleBackupQuestionBank}
                disabled={isLoading}
                className="w-full p-4 rounded-2xl border border-blue-200 bg-blue-50/60 hover:bg-blue-100 text-blue-900 text-xs font-bold flex items-center justify-between transition-all"
              >
                <div className="flex items-center gap-3">
                  <FileJson className="w-5 h-5 text-blue-600 shrink-0" />
                  <div className="text-left">
                    <div>Sao lưu Ngân hàng câu hỏi</div>
                    <div className="text-[10px] text-blue-700 font-normal">
                      Lưu tất cả câu hỏi dạng JSON lên Google Drive
                    </div>
                  </div>
                </div>
                <CloudUpload className="w-4 h-4 text-blue-600 shrink-0" />
              </button>

              <button
                type="button"
                onClick={handleBackupStudyReport}
                disabled={isLoading}
                className="w-full p-4 rounded-2xl border border-purple-200 bg-purple-50/60 hover:bg-purple-100 text-purple-900 text-xs font-bold flex items-center justify-between transition-all"
              >
                <div className="flex items-center gap-3">
                  <Sparkles className="w-5 h-5 text-purple-600 shrink-0" />
                  <div className="text-left">
                    <div>Xuất Báo cáo tiến độ học tập</div>
                    <div className="text-[10px] text-purple-700 font-normal">
                      Lưu lịch sử bài thi và điểm ELO lên Google Drive
                    </div>
                  </div>
                </div>
                <CloudUpload className="w-4 h-4 text-purple-600 shrink-0" />
              </button>
            </div>
          </div>

          {/* Import & Browse Files Section (Newest -> Oldest) */}
          <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-md space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <CloudDownload className="w-5 h-5 text-indigo-600" />
                <h3 className="text-sm font-black text-slate-900 uppercase tracking-wider">
                  Tệp Trên Google Drive ({orderedDriveFiles.length})
                </h3>
              </div>
              <button
                type="button"
                onClick={() => fetchFiles(accessToken)}
                disabled={isLoading}
                className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-600 text-xs"
                title="Tải lại danh sách tệp (Mới nhất → Cũ nhất)"
              >
                <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
              </button>
            </div>

            <p className="text-xs text-slate-600 leading-relaxed">
              Kết nối &amp; hiển thị hình ảnh, văn bản và tệp JSON trên Google Drive sắp xếp{' '}
              <strong>từ mới nhất đến cũ nhất</strong>.
            </p>

            {/* Drive Files List */}
            <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
              {orderedDriveFiles.length === 0 ? (
                <div className="p-6 text-center text-xs text-slate-400 bg-slate-50 rounded-2xl border border-slate-100">
                  {isLoading
                    ? 'Đang tải danh sách tệp từ Google Drive...'
                    : 'Chưa tìm thấy tệp nào khớp bộ lọc trên Google Drive.'}
                </div>
              ) : (
                orderedDriveFiles.map((file) => {
                  const isJson = file.mimeType === 'application/json' || file.name.endsWith('.json');
                  const isImage = file.mimeType?.startsWith('image/');
                  const isText = file.mimeType === 'text/plain' || file.name.endsWith('.txt');
                  return (
                    <div
                      key={file.id}
                      className="p-3 rounded-xl border border-slate-200 bg-slate-50 hover:bg-indigo-50/50 flex items-center justify-between gap-2 transition-all"
                    >
                      <div className="flex items-center gap-2.5 overflow-hidden">
                        {isImage ? (
                          <ImageIcon className="w-4 h-4 text-emerald-600 shrink-0" />
                        ) : isJson ? (
                          <FileJson className="w-4 h-4 text-indigo-600 shrink-0" />
                        ) : (
                          <FileText className="w-4 h-4 text-blue-600 shrink-0" />
                        )}
                        <div className="min-w-0">
                          <div className="truncate text-xs font-semibold text-slate-800">
                            {file.name}
                          </div>
                          <div className="text-[10px] text-slate-400 font-mono">
                            {file.modifiedTime
                              ? new Date(file.modifiedTime).toLocaleString('vi-VN')
                              : 'Mới cập nhật'}
                            {file.size ? ` • ${formatBytesHuman(Number(file.size))}` : ''}
                          </div>
                        </div>
                      </div>
                      {isJson ? (
                        pendingImportFileId === file.id ? (
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => handleImportFile(file)}
                              className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white text-[11px] font-bold"
                            >
                              Xác nhận
                            </button>
                            <button
                              type="button"
                              onClick={() => setPendingImportFileId(null)}
                              className="px-2 py-1 rounded-lg bg-slate-200 text-slate-700 text-[11px]"
                            >
                              Hủy
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setPendingImportFileId(file.id)}
                            disabled={isLoading}
                            className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-[11px] shrink-0"
                          >
                            Nhập đề thi
                          </button>
                        )
                      ) : isImage || isText ? (
                        <button
                          type="button"
                          onClick={() => handlePreviewDriveFile(file)}
                          disabled={isLoading}
                          className="px-2.5 py-1.5 rounded-lg bg-white border border-slate-300 hover:bg-indigo-50 text-slate-800 font-bold text-[11px] flex items-center gap-1 shrink-0"
                        >
                          <Eye className="w-3 h-3" />
                          <span>Xem</span>
                        </button>
                      ) : (
                        <span className="text-[10px] font-bold text-emerald-700 bg-emerald-100 px-2 py-1 rounded-md shrink-0">
                          Đã lưu
                        </span>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}

      {/* Drive Text File Preview Modal */}
      {driveTextPreview && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setDriveTextPreview(null)}
        >
          <div
            className="bg-white rounded-2xl max-w-lg w-full p-5 shadow-2xl space-y-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
              <span className="font-black text-sm text-slate-900 truncate">
                {driveTextPreview.name}
              </span>
              <button
                type="button"
                onClick={() => setDriveTextPreview(null)}
                className="p-1 rounded-lg text-slate-500 hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <pre className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-800 whitespace-pre-wrap max-h-80 overflow-y-auto font-sans">
              {driveTextPreview.content}
            </pre>
          </div>
        </div>
      )}

      {/* Image Lightbox */}
      {lightboxUrl && (
        <div
          className="fixed inset-0 z-50 bg-black/85 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setLightboxUrl(null)}
        >
          <button
            type="button"
            onClick={() => setLightboxUrl(null)}
            className="absolute top-4 right-4 p-2 rounded-full bg-white/15 hover:bg-white/25 text-white"
            aria-label="Đóng ảnh"
          >
            <X className="w-5 h-5" />
          </button>
          <img
            src={lightboxUrl}
            alt="Xem ảnh lớn"
            className="max-w-full max-h-[88vh] rounded-xl object-contain shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          />
        </div>
      )}
    </div>
  );
};
