import React, { useState, useEffect } from 'react';
import {
  History,
  ShieldCheck,
  AlertTriangle,
  RotateCcw,
  ArrowUpCircle,
  Globe2,
  Server,
  KeyRound,
  CheckCircle2,
  Clock,
  RefreshCw,
  Headphones,
  Layers,
  Sparkles,
  FileCheck2,
  ClipboardCheck,
  Gauge,
  Zap,
  HardDrive,
  ArrowRight,
  X,
  Download,
  FolderGit2,
  Copy,
} from 'lucide-react';
import { K1846_BETA_RELEASE } from '../../versions/K1846-BETA/K1846-BETA.release';
import { K2000_UPDATE_1_RELEASE } from '../../versions/K2000-Update-1/K2000-Update-1.release';
import { K2000_UPDATE_2_RELEASE } from '../../versions/K2000-Update-2/K2000-Update-2.release';
import {
  RELEASE_HISTORY,
  ReleaseEntry,
  ReleaseChannel,
  ReleaseStabilityTier,
  RegionKey,
  UpdateConfigState,
  UpdateAuditEntry,
  LATEST_SITE_CODE,
  LATEST_SITE_LABEL,
  LATEST_VERSION_TAG,
  RTM_SITE_CODE,
  OFFICIAL_ONLY_SITE_CODE,
  OFFICIAL_VERSION_TAG,
  PENDING_NEXT_RELEASE_INFO,
  VersionTransitionStep,
  ConfirmedTransitionOutcome,
  getStoredUpdateConfig,
  saveStoredUpdateConfig,
  getUpdateAuditLogs,
  appendUpdateAuditLog,
  checkVersionStatusOnly,
  applyInstantDeltaUpgrade,
  applyAutoDowngradeReduceMb,
  measureLiveMemoryAndStorage,
  getReleaseMemoryMetrics,
  resolveReleaseByCode,
  getOrderedVersionPath,
  executeConfirmedVersionTransition,
  isEligibleForPendingNextUpdate,
  queuePendingNextUpdate,
  cancelPendingNextUpdate,
  toggleAutoUpdateWhenReady,
  LiveMemoryStats,
  VersionCheckResult,
} from '../data/updateReleases';

interface UpdateHistoryHubProps {
  onOpenWordForm120s?: () => void;
  onConfigChanged?: (cfg: UpdateConfigState) => void;
}

const REGION_OPTIONS: { id: RegionKey; label: string; desc: string }[] = [
  { id: 'auto', label: 'Tự động theo khu vực (Auto)', desc: 'Tự dò cụm máy chủ gần nhất tại Việt Nam / Châu Á' },
  { id: 'vn-south', label: 'Miền Nam Việt Nam (TP.HCM)', desc: 'Ưu tiên nút TP.HCM — độ trễ thấp' },
  { id: 'vn-north', label: 'Miền Bắc Việt Nam (Hà Nội)', desc: 'Ưu tiên nút Hà Nội — độ trễ thấp' },
  { id: 'asia-se1', label: 'Đông Nam Á (Singapore)', desc: 'Cụm dự phòng khu vực ASEAN' },
  { id: 'global', label: 'Toàn cầu (Global Edge)', desc: 'Mạng phân phối quốc tế' },
];

const OLD_K_CODES = [
  'K1350',
  'K1340',
  'K1320',
  'K1300',
  'K1200',
  'K1192',
  'K1190',
  'K1190.3000',
  'K1190.5873',
  'K1190.5877',
  'K1190.5927',
  'K1189.000',
  'K1187.3375',
  'K1187.1696',
  'K1187.1024',
  'K1187',
  'K1186',
  'K1184.3017',
  'K1183',
];

type TierFilter = 'all' | ReleaseStabilityTier;

export const UpdateHistoryHub: React.FC<UpdateHistoryHubProps> = ({
  onOpenWordForm120s,
  onConfigChanged,
}) => {
  const [config, setConfig] = useState<UpdateConfigState>(() => getStoredUpdateConfig());
  const [auditLogs, setAuditLogs] = useState<UpdateAuditEntry[]>(() => getUpdateAuditLogs());
  const [filterTier, setFilterTier] = useState<TierFilter>('all');
  const [oldSiteCode, setOldSiteCode] = useState<string>('K1190');
  const resolveHistoryIdx = (code: string): number => {
    const found = RELEASE_HISTORY.findIndex((r) => r.code === code);
    return found !== -1 ? found : 0;
  };

  const activeHistoryIndex = resolveHistoryIdx(config.activeCode);
  const olderReleaseOptions = RELEASE_HISTORY.slice(activeHistoryIndex + 1);
  const nextOlderDefaultCode = olderReleaseOptions[0]?.code || RELEASE_HISTORY[RELEASE_HISTORY.length - 1].code;

  const [downgradeTargetCode, setDowngradeTargetCode] = useState<string>(() => {
    const idx = resolveHistoryIdx(getStoredUpdateConfig().activeCode);
    return RELEASE_HISTORY[idx + 1]?.code || 'K1183';
  });
  const [downgradeReason, setDowngradeReason] = useState<string>(
    `Hạ cấp từ ${LATEST_SITE_CODE} xuống phiên bản cũ (đến K1183) để giảm MB hoặc đối chiếu, vẫn giữ nguyên 100% dữ liệu & tài liệu DOCX`
  );
  const [preCheckEntry, setPreCheckEntry] = useState<ReleaseEntry>(
    () => resolveReleaseByCode(getStoredUpdateConfig().activeCode) || RELEASE_HISTORY[0]
  );
  const [isSyncingApi, setIsSyncingApi] = useState<boolean>(false);
  const [syncNotice, setSyncNotice] = useState<string | null>(null);
  const [isCheckingUpdate, setIsCheckingUpdate] = useState<boolean>(false);
  const [isTrimmingMb, setIsTrimmingMb] = useState<boolean>(false);
  const [checkResult, setCheckResult] = useState<VersionCheckResult | null>(null);
  const [liveMemory, setLiveMemory] = useState<LiveMemoryStats | null>(null);

  const [pendingTransition, setPendingTransition] = useState<{
    fromCode: string;
    toCode: string;
    reason: string;
    direction: 'downgrade' | 'upgrade' | 'same';
    steps: VersionTransitionStep[];
    simulateFailure: boolean;
  } | null>(null);

  const [activeTransition, setActiveTransition] = useState<{
    fromCode: string;
    toCode: string;
    direction: 'downgrade' | 'upgrade' | 'same';
    steps: VersionTransitionStep[];
    currentStepIndex: number;
    inProgress: boolean;
    outcome: ConfirmedTransitionOutcome | null;
  } | null>(null);

  const isOnLatestVersion = config.activeCode === LATEST_SITE_CODE;
  const activeMetrics = getReleaseMemoryMetrics(config.activeCode);
  const latestMetrics = getReleaseMemoryMetrics(LATEST_SITE_CODE);
  const [gitCopied, setGitCopied] = useState<boolean>(false);

  const handleDownloadReleaseJson = (releaseObj: ReleaseEntry, filename: string) => {
    const payload = {
      exportedAt: new Date().toISOString(),
      isolatedReleaseDirectory:
        releaseObj.code === 'K1846'
          ? 'versions/K1846-BETA/'
          : releaseObj.code === 'K2000 (Update 1)'
          ? 'versions/K2000-Update-1/'
          : 'versions/K2000-Update-2/',
      release: releaseObj,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const gitReleaseSnippet = [
    'git init',
    'git add .',
    'git commit -m "Release K2000 (Update 2) + tach rieng K2000 (Update 1) & K1846 (BETA)"',
    'git tag -a v3.7-K1846-BETA -m "Ban cu K1846 (BETA)"',
    'git tag -a v4.0-K2000-Update-1 -m "Ban K2000 (Update 1)"',
    'git tag -a v4.0-K2000-Update-2 -m "Ban moi K2000 (Update 2)"',
    'git branch -M main',
    'git remote add origin https://github.com/<tai-khoan-github>/<ten-repo>.git',
    'git push -u origin main --tags',
  ].join('\n');

  const handleCopyGitCommands = async () => {
    try {
      await navigator.clipboard.writeText(gitReleaseSnippet);
      setGitCopied(true);
      setTimeout(() => setGitCopied(false), 2500);
    } catch {
      setGitCopied(false);
    }
  };

  useEffect(() => {
    if (olderReleaseOptions.length === 0) return;
    const isValidOlder = olderReleaseOptions.some((r) => r.code === downgradeTargetCode);
    if (!isValidOlder) {
      setDowngradeTargetCode(olderReleaseOptions[0].code);
    }
  }, [config.activeCode]);

  const refreshLiveMemory = async (codeOverride?: string) => {
    const stats = await measureLiveMemoryAndStorage(codeOverride || config.activeCode);
    setLiveMemory(stats);
  };

  const rtmCount = RELEASE_HISTORY.filter((r) => r.stabilityTier === 'official_rtm').length;
  const officialCount = RELEASE_HISTORY.filter(
    (r) => r.stabilityTier === 'official_v3_0' || r.stabilityTier === 'official_v2_5'
  ).length;
  const betaStableCount = RELEASE_HISTORY.filter((r) => r.stabilityTier === 'beta_stable').length;
  const betaBuggyCount = RELEASE_HISTORY.filter((r) => r.stabilityTier === 'beta_buggy').length;

  const performRegionalApiSync = async (
    nextRegion: RegionKey,
    targetCode: string,
    fromCode: string,
    channel: ReleaseChannel,
    stabilityTier: ReleaseStabilityTier,
    versionTag: string,
    actionType: UpdateAuditEntry['actionType'],
    reason: string
  ) => {
    setIsSyncingApi(true);
    setSyncNotice(null);
    const nowIso = new Date().toISOString();

    let lastSyncResult = config.lastSyncResult;
    let apiStatusText = 'Đã đối chiếu cấu hình máy chủ khu vực';

    try {
      const resp = await fetch('/api/updates/sync-region-key', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sourceCode: fromCode,
          targetCode,
          targetChannel: channel,
          stabilityTier,
          region: nextRegion,
        }),
      });
      if (resp.ok) {
        const data = await resp.json();
        lastSyncResult = {
          regionLabel: data.regionLabel || nextRegion,
          endpointZone: data.endpointZone || 'vn-hcm-south-01',
          apiConnected: Boolean(data.apiConnected),
          maskedKeyFingerprint: data.maskedKeyFingerprint || 'SERVER-MANAGED',
          syncTimestamp: data.syncTimestamp || nowIso,
          mechanismSteps: Array.isArray(data.mechanismSteps) ? data.mechanismSteps : [],
        };
        apiStatusText = data.apiConnected
          ? `Đã lấy Key API khu vực (${lastSyncResult.regionLabel} · ${lastSyncResult.maskedKeyFingerprint})`
          : `Đã chuyển vùng (${lastSyncResult.regionLabel}) — Chạy chế độ dự phòng an toàn`;
      }
    } catch {
      apiStatusText = 'Đồng bộ cục bộ (mạng máy chủ tạm gián đoạn)';
    } finally {
      const updatedConfig: UpdateConfigState = {
        ...config,
        activeCode: targetCode,
        versionTag,
        channel,
        stabilityTier,
        region: nextRegion,
        pendingNextUpdate: Boolean(config.pendingNextUpdate) && isEligibleForPendingNextUpdate(targetCode),
        autoUpdateWhenReady: config.autoUpdateWhenReady !== false,
        lastUpdatedAt: nowIso,
        lastSyncResult,
      };
      saveStoredUpdateConfig(updatedConfig);
      setConfig(updatedConfig);
      onConfigChanged?.(updatedConfig);

      const nextLogs = appendUpdateAuditLog({
        id: `audit-${Date.now()}`,
        timestamp: nowIso,
        fromCode,
        toCode: targetCode,
        channel,
        stabilityTier,
        actionType,
        reason,
        region: nextRegion,
        apiSyncStatus: apiStatusText,
      });
      setAuditLogs(nextLogs);
      setSyncNotice(apiStatusText);
      setIsSyncingApi(false);
    }
  };

  useEffect(() => {
    refreshLiveMemory();
    const onExternalConfigChange = (e: Event) => {
      const detail = (e as CustomEvent<UpdateConfigState>).detail;
      if (detail) {
        setConfig(detail);
        setAuditLogs(getUpdateAuditLogs());
        refreshLiveMemory(detail.activeCode);
      }
    };
    window.addEventListener('em11_update_config_changed', onExternalConfigChange);
    return () => window.removeEventListener('em11_update_config_changed', onExternalConfigChange);
  }, []);

  useEffect(() => {
    if (!config.lastSyncResult) {
      performRegionalApiSync(
        config.region,
        config.activeCode,
        oldSiteCode,
        config.channel,
        config.stabilityTier,
        config.versionTag,
        'region_sync',
        `Xét trước & đồng bộ Key API tự động cho ${config.activeCode} (${config.versionTag})`
      );
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const openConfirmedTransition = (targetCode: string, customReason?: string) => {
    const fromCode = config.activeCode || LATEST_SITE_CODE;
    if (fromCode === targetCode) {
      setSyncNotice(`Bạn đang sử dụng đúng phiên bản ${targetCode}.`);
      return;
    }
    const { direction, steps } = getOrderedVersionPath(fromCode, targetCode);
    const targetRel = resolveReleaseByCode(targetCode);
    const reason =
      customReason ||
      (direction === 'downgrade'
        ? `Hạ cấp từ ${fromCode} xuống ${targetCode} (${targetRel?.versionTag || ''}): ${downgradeReason}`
        : `Nâng cấp từ ${fromCode} lên ${targetCode} (${targetRel?.versionTag || ''})`);
    setPendingTransition({
      fromCode,
      toCode: targetCode,
      reason,
      direction,
      steps,
      simulateFailure: false,
    });
  };

  const confirmAndRunTransition = async () => {
    if (!pendingTransition) return;
    const req = pendingTransition;
    setPendingTransition(null);
    setIsSyncingApi(true);
    setActiveTransition({
      fromCode: req.fromCode,
      toCode: req.toCode,
      direction: req.direction,
      steps: req.steps,
      currentStepIndex: 0,
      inProgress: true,
      outcome: null,
    });

    const outcome = await executeConfirmedVersionTransition({
      fromCode: req.fromCode,
      toCode: req.toCode,
      reason: req.reason,
      stepDelayMs: 260,
      simulateFailure: req.simulateFailure,
      onStepProgress: (stepIndex) => {
        setActiveTransition((prev) =>
          prev ? { ...prev, currentStepIndex: stepIndex } : prev
        );
      },
    });

    setActiveTransition((prev) =>
      prev
        ? {
            ...prev,
            inProgress: false,
            currentStepIndex: Math.max(0, outcome.stepsCompleted - 1),
            outcome,
          }
        : null
    );

    setConfig(outcome.finalConfig);
    const matched = resolveReleaseByCode(outcome.finalConfig.activeCode);
    if (matched) setPreCheckEntry(matched);
    setAuditLogs(getUpdateAuditLogs());
    onConfigChanged?.(outcome.finalConfig);
    await refreshLiveMemory(outcome.finalConfig.activeCode);

    if (outcome.success) {
      setSyncNotice(
        `Đã chuyển đổi thành công từ ${req.fromCode} sang ${outcome.finalConfig.activeCode} (${outcome.finalConfig.versionTag}) — bảo toàn 100% tài khoản, điểm số & file DOCX.`
      );
    } else {
      setSyncNotice(
        `Chuyển đổi gặp sự cố nên hệ thống đã tự động khôi phục về ${outcome.finalConfig.activeCode} (${outcome.finalConfig.versionTag}) — không mất dữ liệu.`
      );
    }
    setIsSyncingApi(false);
  };

  const handleSwitchTierQuick = (tier: ReleaseStabilityTier) => {
    const targetEntry =
      tier === 'official_rtm'
        ? RELEASE_HISTORY.find((r) => r.stabilityTier === 'official_rtm') || RELEASE_HISTORY[0]
        : tier === 'official_v3_0'
        ? RELEASE_HISTORY.find((r) => r.stabilityTier === 'official_v3_0') || RELEASE_HISTORY[0]
        : tier === 'official_v2_5'
        ? RELEASE_HISTORY.find((r) => r.code === OFFICIAL_ONLY_SITE_CODE)!
        : tier === 'beta_stable'
        ? RELEASE_HISTORY.find((r) => r.stabilityTier === 'beta_stable')!
        : RELEASE_HISTORY.find((r) => r.stabilityTier === 'beta_buggy') ||
          RELEASE_HISTORY.find((r) => r.code === 'K1189.000-beta')!;

    setPreCheckEntry(targetEntry);
    const reason =
      tier === 'official_rtm'
        ? `Chuyển sang Bản RTM Chính thức (${targetEntry.code} • ${targetEntry.versionTag})`
        : tier === 'official_v3_0'
        ? `Chuyển về Bản Chính thức (${targetEntry.code} — tách riêng khỏi nhánh RTM)`
        : tier === 'official_v2_5'
        ? `Chuyển về Bản Chính thức cũ ${OFFICIAL_ONLY_SITE_CODE} (${OFFICIAL_VERSION_TAG})`
        : tier === 'beta_stable'
        ? `Chuyển sang Bản Beta Ổn định ${targetEntry.code} (${targetEntry.versionTag})`
        : `Chuyển sang Bản Beta Có lỗi ${targetEntry.code} để kiểm thử`;

    openConfirmedTransition(targetEntry.code, reason);
  };

  const handleSelectRelease = (rel: ReleaseEntry, isDowngrade: boolean) => {
    setPreCheckEntry(rel);
    const tierText =
      rel.stabilityTier === 'official_rtm'
        ? `Bản RTM (${rel.code} • ${rel.versionTag})`
        : rel.stabilityTier === 'official_v3_0'
        ? 'Bản Chính thức (Official)'
        : rel.stabilityTier === 'official_v2_5'
        ? 'Bản Chính thức cũ V2.5'
        : rel.stabilityTier === 'beta_buggy'
        ? 'Bản Beta Có lỗi'
        : 'Bản Beta Ổn định';
    const reason = isDowngrade
      ? `Hạ cấp có xác nhận từ ${config.activeCode} về ${rel.code} (${tierText}): ${downgradeReason}`
      : `Cập nhật có xác nhận từ ${config.activeCode} lên ${rel.code} (${tierText})`;
    openConfirmedTransition(rel.code, reason);
  };

  const handleManualRegionSync = () => {
    performRegionalApiSync(
      config.region,
      config.activeCode,
      oldSiteCode,
      config.channel,
      config.stabilityTier,
      config.versionTag,
      'region_sync',
      `Tự động lấy Key API cập nhật từ trang cũ ${oldSiteCode} sang ${config.activeCode}`
    );
  };

  // BƯỚC 1: Chỉ kiểm tra xem có phiên bản K mới hơn không (tải <1 KB JSON, không chờ MB)
  const handleCheckVersionOnly = async (overrideCode?: string) => {
    setIsCheckingUpdate(true);
    setCheckResult(null);
    try {
      const result = await checkVersionStatusOnly(overrideCode ?? config.activeCode);
      setCheckResult(result);
    } finally {
      setIsCheckingUpdate(false);
    }
  };

  // BƯỚC 2: Bấm nút Cập nhật tức thì không chờ MB (Delta Patch ~14 KB + Tăng bộ nhớ)
  const handleApplyInstantUpgrade = async (fromCodeOverride?: string) => {
    setIsCheckingUpdate(true);
    try {
      const result = await applyInstantDeltaUpgrade(fromCodeOverride ?? config.activeCode);
      setCheckResult(result);
      if (result.updatedConfig) {
        setConfig(result.updatedConfig);
        setPreCheckEntry(RELEASE_HISTORY[0]);
        setAuditLogs(getUpdateAuditLogs());
        onConfigChanged?.(result.updatedConfig);
        setSyncNotice(
          `Đã cập nhật không chờ MB lên ${result.latestCode} (Delta ${result.deltaPatchKb} KB • +${result.memoryDeltaMb} MB bộ nhớ)`
        );
        await refreshLiveMemory(result.latestCode);
      }
    } finally {
      setIsCheckingUpdate(false);
    }
  };

  // TỰ HẠ CẤP GIẢM MB (Về K1190 / K1189.000 / K1183 & dọn bộ nhớ đệm thừa)
  const handleAutoDowngradeReduceMb = async (targetCode: string = downgradeTargetCode) => {
    setIsTrimmingMb(true);
    try {
      const res = await applyAutoDowngradeReduceMb(targetCode, downgradeReason);
      setCheckResult(res.result);
      if (res.result.updatedConfig) {
        setConfig(res.result.updatedConfig);
        const matched = RELEASE_HISTORY.find((r) => r.code === targetCode);
        if (matched) setPreCheckEntry(matched);
        setAuditLogs(getUpdateAuditLogs());
        onConfigChanged?.(res.result.updatedConfig);
        setSyncNotice(
          `Đã hạ cấp về ${targetCode} và giảm -${res.freedTotalMb} MB bộ nhớ (giữ nguyên 100% điểm & ELO)`
        );
        await refreshLiveMemory(targetCode);
      }
    } finally {
      setIsTrimmingMb(false);
    }
  };

  const handleToggleAutoReduceMb = () => {
    const nextVal = !config.autoDowngradeToReduceMb;
    const nextCfg: UpdateConfigState = {
      ...config,
      autoDowngradeToReduceMb: nextVal,
    };
    saveStoredUpdateConfig(nextCfg);
    setConfig(nextCfg);
    onConfigChanged?.(nextCfg);
    setSyncNotice(
      nextVal
        ? 'Đã bật chế độ Tự động hạ cấp giảm MB khi bộ nhớ đầy hoặc mạng chậm.'
        : 'Đã tắt chế độ Tự động hạ cấp giảm MB (giữ cố định phiên bản đang dùng).'
    );
  };

  const isPendingEligible = isEligibleForPendingNextUpdate(config.activeCode);

  const handleTogglePendingNextUpdate = () => {
    if (!isPendingEligible) {
      setSyncNotice(
        `Chức năng thêm lên phiên bản mới đang chờ cập nhật áp dụng cho K1200, K1300, K1320, K1340, K1350 và K1360 (BETA). Bạn đang ở ${config.activeCode}.`
      );
      return;
    }
    const nextCfg = config.pendingNextUpdate
      ? cancelPendingNextUpdate()
      : queuePendingNextUpdate(config.activeCode);
    setConfig(nextCfg);
    setAuditLogs(getUpdateAuditLogs());
    onConfigChanged?.(nextCfg);
    setSyncNotice(
      nextCfg.pendingNextUpdate
        ? `Đã thêm ${config.activeCode} vào hàng chờ "${PENDING_NEXT_RELEASE_INFO.displayLabel}" (hiện chưa có bản mới nhất — sẽ tự động cập nhật khi code xong!).`
        : `Đã tạm rời hàng chờ phiên bản mới đang chờ cập nhật (giữ nguyên ${config.activeCode}).`
    );
  };

  const handleToggleAutoUpdateReady = () => {
    const nextCfg = toggleAutoUpdateWhenReady();
    setConfig(nextCfg);
    onConfigChanged?.(nextCfg);
    setSyncNotice(
      nextCfg.autoUpdateWhenReady
        ? 'Đã BẬT Tự động cập nhật ngay khi code phiên bản mới hoàn tất.'
        : 'Đã TẮT Tự động cập nhật tự động (chỉ cập nhật khi bạn bấm tay).'
    );
  };

  const filteredReleases = RELEASE_HISTORY.filter((r) =>
    filterTier === 'all' ? true : r.stabilityTier === filterTier
  );

  const activeIndex = RELEASE_HISTORY.findIndex((r) => r.code === config.activeCode);

  const getTierBadgeMeta = (tier: ReleaseStabilityTier, code?: string) => {
    if (tier === 'official_rtm') {
      return {
        label: `Bản RTM Chính thức (${code || LATEST_SITE_CODE} • Release To Manufacturing)`,
        cls: 'bg-teal-100 text-teal-950 border-teal-300',
        Icon: ShieldCheck,
      };
    }
    if (tier === 'official_v3_0') {
      return {
        label: `Bản Chính thức Official (${code || OFFICIAL_ONLY_SITE_CODE} · Tách riêng với RTM)`,
        cls: 'bg-emerald-100 text-emerald-900 border-emerald-300',
        Icon: ShieldCheck,
      };
    }
    if (tier === 'official_v2_5') {
      return {
        label: 'Bản Chính thức cũ (K1189.000 · V2.5)',
        cls: 'bg-emerald-100 text-emerald-900 border-emerald-300',
        Icon: ShieldCheck,
      };
    }
    if (tier === 'beta_stable') {
      return {
        label: `Bản Beta Ổn định (${code ? `${code} · ` : ''}Chưa chính thức)`,
        cls: 'bg-sky-100 text-sky-900 border-sky-300',
        Icon: CheckCircle2,
      };
    }
    return {
      label: `Bản Beta Có lỗi (${code ? `${code} · ` : ''}Chưa chính thức)`,
      cls: 'bg-amber-100 text-amber-900 border-amber-300',
      Icon: AlertTriangle,
    };
  };

  const activeBadge = getTierBadgeMeta(config.stabilityTier, config.activeCode);
  const ActiveIcon = activeBadge.Icon;

  return (
    <div className="max-w-7xl mx-auto py-8 px-4 sm:px-6 lg:px-8 space-y-8">
      {/* Top Active Build & 4-Tier Classification Header */}
      <div className="rounded-3xl bg-slate-900 text-white p-6 sm:p-8 shadow-xl space-y-6 border border-slate-800">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-3 max-w-2xl">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-300">
              <span className="inline-flex items-center gap-1.5 font-bold text-amber-300">
                <History className="w-3.5 h-3.5" />
                Lịch sử cập nhật K1183 → {LATEST_SITE_CODE}
              </span>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1.5 font-semibold text-teal-300">
                <ActiveIcon className="w-3.5 h-3.5" />
                {activeBadge.label}
              </span>
            </div>

            <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-balance">
              Đang sử dụng:{' '}
              <span className="text-amber-300">
                {config.activeCode === LATEST_SITE_CODE ? LATEST_SITE_LABEL : config.activeCode}
              </span>{' '}
              <span className="text-sky-300 text-xl sm:text-2xl">
                (Phiên bản {config.versionTag})
              </span>
            </h1>

            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
              Hệ thống đang chạy bản dựng mới nhất <strong className="text-teal-300">{LATEST_SITE_LABEL}</strong>{' '}
              (Phiên bản <strong className="text-sky-300">{LATEST_VERSION_TAG}</strong> · <strong className="text-amber-300">Bản chính thức đang cập nhật</strong>): bổ sung{' '}
              <strong>Lịch sử giáo viên vi phạm đạo đức (dữ liệu Word gốc)</strong>, <strong>Lịch sử điểm Tiếng Anh thực tế (RBAC)</strong>, áp dụng{' '}
              <strong>Lịch mở khóa tháng 12/2026 – 01/2027</strong>, tách{' '}
              <strong>Bản Chính thức ({OFFICIAL_ONLY_SITE_CODE})</strong> và <strong>Bản RTM ({RTM_SITE_CODE})</strong>, trang chủ tinh gọn còn đúng <strong>12 mục chọn</strong>.
            </p>
          </div>

          {/* 3-Tier Quick Switcher + 2-Step Zero-Wait Delta Check & Update */}
          <div className="bg-slate-800/80 p-4 rounded-2xl border border-slate-700 space-y-3 min-w-[320px]">
            <div className="flex flex-col sm:flex-row gap-2">
              <button
                type="button"
                disabled={isCheckingUpdate || isSyncingApi || isTrimmingMb}
                onClick={() => handleCheckVersionOnly()}
                className="flex-1 py-2.5 px-3.5 rounded-xl font-black text-xs flex items-center justify-center gap-2 transition-all shadow-sm bg-sky-500 hover:bg-sky-400 text-slate-950"
              >
                {isCheckingUpdate ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span>Đang kiểm tra (~0.4 KB)...</span>
                  </>
                ) : (
                  <>
                    <RefreshCw className="w-4 h-4" />
                    <span>Kiểm tra cập nhật (Không chờ MB)</span>
                  </>
                )}
              </button>

              {!isOnLatestVersion && (
                <button
                  type="button"
                  disabled={isCheckingUpdate || isSyncingApi || isTrimmingMb}
                  onClick={() => handleApplyInstantUpgrade()}
                  className="py-2.5 px-3.5 rounded-xl font-black text-xs flex items-center justify-center gap-1.5 transition-all shadow-sm bg-gradient-to-r from-amber-400 to-emerald-400 hover:from-amber-300 hover:to-emerald-300 text-slate-950 shrink-0"
                >
                  <Zap className="w-4 h-4" />
                  <span>Cập nhật lên {LATEST_SITE_CODE}</span>
                </button>
              )}
            </div>

            {checkResult && (
              <div
                className={`p-3 rounded-xl border text-xs space-y-2 ${
                  checkResult.status === 'already_latest' || checkResult.status === 'upgraded'
                    ? 'bg-emerald-950/90 border-emerald-400/70 text-emerald-100'
                    : checkResult.status === 'downgraded_mb'
                    ? 'bg-amber-950/90 border-amber-400/70 text-amber-100'
                    : 'bg-sky-950/90 border-sky-400/70 text-sky-100'
                }`}
              >
                <div className="font-black flex items-center gap-1.5 text-emerald-300">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>{checkResult.headline}</span>
                </div>
                <p className="text-[11px] leading-relaxed text-slate-200">
                  {checkResult.detail}
                </p>
                {checkResult.status === 'update_available' && (
                  <button
                    type="button"
                    disabled={isCheckingUpdate}
                    onClick={() => handleApplyInstantUpgrade(checkResult.currentCode)}
                    className="w-full py-2 px-3 rounded-lg bg-emerald-400 hover:bg-emerald-300 text-emerald-950 font-black text-xs flex items-center justify-center gap-1.5 transition-colors"
                  >
                    <ArrowUpCircle className="w-4 h-4" />
                    <span>
                      Bấm Cập nhật ngay lên {LATEST_SITE_CODE} (Tải {checkResult.deltaPatchKb} KB • Không chờ MB • +{checkResult.memoryDeltaMb} MB bộ nhớ)
                    </span>
                  </button>
                )}
              </div>
            )}

            <div className="text-xs font-bold text-slate-300">
              Chọn nhanh theo kênh phát hành (Tách riêng Chính thức &amp; RTM)
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={isSyncingApi}
                onClick={() => handleSwitchTierQuick('official_rtm')}
                className={`py-2 px-3 rounded-xl text-xs font-bold transition-colors flex items-center justify-center gap-1.5 whitespace-nowrap ${
                  config.stabilityTier === 'official_rtm'
                    ? 'bg-teal-400 text-teal-950 shadow-sm'
                    : 'bg-slate-700 hover:bg-slate-600 text-white'
                }`}
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>Bản RTM ({RTM_SITE_CODE})</span>
              </button>

              <button
                type="button"
                disabled={isSyncingApi}
                onClick={() => handleSwitchTierQuick('official_v3_0')}
                className={`py-2 px-3 rounded-xl text-xs font-bold transition-colors flex items-center justify-center gap-1.5 whitespace-nowrap ${
                  config.stabilityTier === 'official_v3_0'
                    ? 'bg-emerald-400 text-emerald-950 shadow-sm'
                    : 'bg-slate-700 hover:bg-slate-600 text-white'
                }`}
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>Bản Chính thức ({OFFICIAL_ONLY_SITE_CODE})</span>
              </button>

              <button
                type="button"
                disabled={isSyncingApi}
                onClick={() => handleSwitchTierQuick('beta_stable')}
                className={`py-2 px-3 rounded-xl text-xs font-bold transition-colors flex items-center justify-center gap-1.5 whitespace-nowrap ${
                  config.stabilityTier === 'beta_stable'
                    ? 'bg-sky-400 text-sky-950 shadow-sm'
                    : 'bg-slate-700 hover:bg-slate-600 text-white'
                }`}
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>Beta Ổn định</span>
              </button>

              <button
                type="button"
                disabled={isSyncingApi}
                onClick={() => handleSwitchTierQuick('beta_buggy')}
                className={`py-2 px-3 rounded-xl text-xs font-bold transition-colors flex items-center justify-center gap-1.5 whitespace-nowrap ${
                  config.stabilityTier === 'beta_buggy'
                    ? 'bg-amber-400 text-amber-950 shadow-sm'
                    : 'bg-slate-700 hover:bg-slate-600 text-white'
                }`}
              >
                <AlertTriangle className="w-3.5 h-3.5" />
                <span>Beta Có lỗi</span>
              </button>
            </div>

            {config.activeCode !== LATEST_SITE_CODE && (
              <button
                type="button"
                disabled={isSyncingApi}
                onClick={() =>
                  openConfirmedTransition(
                    LATEST_SITE_CODE,
                    `Chuyển về bản Chính thức mới nhất ${LATEST_SITE_LABEL}`
                  )
                }
                className="w-full py-2 px-3 rounded-xl bg-teal-400 hover:bg-teal-300 text-slate-950 font-black text-xs flex items-center justify-center gap-1.5 transition-colors"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Chuyển về {LATEST_SITE_LABEL} ({LATEST_VERSION_TAG})</span>
              </button>
            )}

            {onOpenWordForm120s && (
              <button
                type="button"
                onClick={onOpenWordForm120s}
                className="w-full py-2.5 px-3 rounded-xl bg-indigo-500 hover:bg-indigo-400 text-white font-bold text-xs flex items-center justify-center gap-1.5 transition-colors"
              >
                <Headphones className="w-4 h-4 text-amber-300" />
                <span>Nghe giảng 8 câu Word Form K1183 (≤ 120s)</span>
              </button>
            )}
          </div>
        </div>

        {/* 4 Clear Classification Pillars (Official vs RTM separated) */}
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4 pt-2 border-t border-slate-800 text-xs">
          <div className="p-4 rounded-2xl bg-teal-950/70 border border-teal-600/60 space-y-1.5">
            <div className="font-bold text-teal-300 flex items-center justify-between gap-2">
              <span className="flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4" />
                <span>Bản RTM (Release To Manufacturing)</span>
              </span>
              <span className="font-mono tabular-nums text-teal-200">{rtmCount} bản</span>
            </div>
            <p className="text-slate-300 leading-relaxed text-[11px]">
              Kênh RTM tách riêng: <strong>K1999.5678 (RTM)</strong>, <strong>K1999.4122 (RTM)</strong>, <strong>K1999.3372 (RTM)</strong>, <strong>K1999.2318 (RTM)</strong> &amp; <strong>K1999.1472 (RTM)</strong> (đều giữ Phiên bản 4.0) — Nhạc nền Pro/Thường tách biệt, Help /help, Thử thách số Mùa 3 (12 thầy cô), Kênh chính thống Marble Race.
            </p>
          </div>

          <div className="p-4 rounded-2xl bg-emerald-950/60 border border-emerald-700/60 space-y-1.5">
            <div className="font-bold text-emerald-300 flex items-center justify-between gap-2">
              <span className="flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4" />
                <span>Bản Chính thức (Official)</span>
              </span>
              <span className="font-mono tabular-nums text-emerald-200">{officialCount} bản</span>
            </div>
            <p className="text-slate-300 leading-relaxed text-[11px]">
              Gồm <strong>K2000 (Update 2) • Bản chính thức đang cập nhật</strong>, <strong>K2000 (Update 1)</strong>, <strong>K2000 (Chính thức • 4.0)</strong>, <strong>K1800 (3.7), K1725 (3.5), K1500 (3.5), K1200 (3.0), K1192 (3.0)</strong> và <strong>K1189.000 (V2.5)</strong>. Tách biệt với kênh RTM.
            </p>
          </div>

          <div className="p-4 rounded-2xl bg-sky-950/60 border border-sky-700/60 space-y-1.5">
            <div className="font-bold text-sky-300 flex items-center justify-between gap-2">
              <span className="flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4" />
                <span>Bản Beta Ổn định</span>
              </span>
              <span className="font-mono tabular-nums text-sky-200">{betaStableCount} bản</span>
            </div>
            <p className="text-slate-300 leading-relaxed text-[11px]">
              Gồm <strong>K1980, K1950, K1900, K1867, K1846, K1834, K1782, K1775, K1750, K1400, K1362–K1320, K1190.x</strong>.
            </p>
          </div>

          <div className="p-4 rounded-2xl bg-amber-950/50 border border-amber-700/60 space-y-1.5">
            <div className="font-bold text-amber-300 flex items-center justify-between gap-2">
              <span className="flex items-center gap-1.5">
                <AlertTriangle className="w-4 h-4" />
                <span>Bản Beta Có lỗi</span>
              </span>
              <span className="font-mono tabular-nums text-amber-200">{betaBuggyCount} bản</span>
            </div>
            <p className="text-slate-300 leading-relaxed text-[11px]">
              Gồm <strong>K1363 (BETA lỗi logon), K1300 (BETA thiếu âm thanh Startup), K1187, K1187.1024, K1189.000-beta</strong>. Nâng cấp lên <strong>{LATEST_SITE_LABEL}</strong> để ổn định hoàn toàn.
            </p>
          </div>
        </div>
      </div>

      {/* Kho Tệp Phiên Bản Tách Riêng (K1846 BETA vs K2000 Update 1 vs K2000 Update 2) & Hướng Dẫn Đăng GitHub */}
      <section className="rounded-3xl bg-white border-2 border-emerald-200 p-6 shadow-xs space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-4">
          <div className="space-y-1 max-w-4xl">
            <div className="text-xs font-black text-emerald-700 flex items-center gap-1.5 uppercase">
              <FolderGit2 className="w-4 h-4" />
              <span>Tách Riêng Thư Mục Phiên Bản Cũ &amp; Mới (Không Gộp Chung) + Đăng GitHub</span>
            </div>
            <h2 className="text-base sm:text-lg font-black text-slate-900 flex flex-wrap items-center gap-1.5">
              <span>Thư mục riêng:</span>
              <code className="px-2 py-0.5 rounded bg-sky-100 text-sky-900">versions/K1846-BETA/</code>
              <code className="px-2 py-0.5 rounded bg-teal-100 text-teal-900">versions/K2000-Update-1/</code>
              <code className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-900">versions/K2000-Update-2/</code>
            </h2>
            <p className="text-xs text-slate-600 leading-relaxed">
              Các mốc phiên bản được tách thành <strong>3 thư mục &amp; tệp riêng biệt hoàn toàn</strong> ngay trong cây thư mục dự án (<code className="font-bold">versions/</code>) để đảm bảo nâng cấp lên <strong>K2000 (Update 2)</strong> không làm lỗi hay mất dữ liệu bản cũ <strong>K1846 (BETA)</strong> và <strong>K2000 (Update 1)</strong>.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {/* Card 1: K1846 BETA */}
          <div className="p-4 rounded-2xl bg-sky-50/70 border border-sky-200 space-y-3 flex flex-col justify-between">
            <div className="space-y-2.5">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="text-[11px] font-black text-sky-800 uppercase">Bản Cũ (Riêng)</div>
                  <div className="text-sm font-black text-slate-900">
                    {K1846_BETA_RELEASE.code} (BETA · {K1846_BETA_RELEASE.versionTag})
                  </div>
                </div>
                <span className="px-2 py-0.5 rounded-full bg-sky-200 text-sky-950 text-[10px] font-black shrink-0">
                  K1846-BETA
                </span>
              </div>
              <p className="text-xs text-slate-700 leading-relaxed">
                Lưu riêng hệ thống Độ hiếm 7 cấp &amp; tải file dữ liệu Unit 4 (<code>K1846-BETA.release.ts</code>).
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => handleDownloadReleaseJson(K1846_BETA_RELEASE, 'K1846-BETA-v3.7.json')}
                className="px-3 py-1.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-black inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Tải JSON</span>
              </button>
              <button
                type="button"
                disabled={isSyncingApi || config.activeCode === 'K1846'}
                onClick={() => openConfirmedTransition('K1846', 'Chuyển sang xem/chạy bản cũ K1846 (BETA) tách riêng')}
                className="px-3 py-1.5 rounded-xl bg-white hover:bg-sky-100 text-sky-900 border border-sky-300 text-xs font-bold disabled:opacity-50 cursor-pointer"
              >
                {config.activeCode === 'K1846' ? 'Đang chạy' : 'Chạy thử K1846'}
              </button>
            </div>
          </div>

          {/* Card 2: K2000 Update 1 */}
          <div className="p-4 rounded-2xl bg-teal-50/70 border border-teal-200 space-y-3 flex flex-col justify-between">
            <div className="space-y-2.5">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="text-[11px] font-black text-teal-800 uppercase">Bản Tiền Nhiệm (Riêng)</div>
                  <div className="text-sm font-black text-slate-900">
                    {K2000_UPDATE_1_RELEASE.code} · v{K2000_UPDATE_1_RELEASE.versionTag}
                  </div>
                </div>
                <span className="px-2 py-0.5 rounded-full bg-teal-200 text-teal-950 text-[10px] font-black shrink-0">
                  Update-1
                </span>
              </div>
              <p className="text-xs text-slate-700 leading-relaxed">
                Lưu riêng Lịch sử giáo viên Word, điểm Tiếng Anh thực tế &amp; Word Form 9+12 (<code>K2000-Update-1.release.ts</code>).
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() =>
                  handleDownloadReleaseJson(K2000_UPDATE_1_RELEASE, 'K2000-Update-1-v4.0.json')
                }
                className="px-3 py-1.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-black inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Tải JSON</span>
              </button>
              <button
                type="button"
                disabled={isSyncingApi || config.activeCode === 'K2000 (Update 1)'}
                onClick={() =>
                  openConfirmedTransition('K2000 (Update 1)', 'Chuyển sang xem bản K2000 (Update 1) tách riêng')
                }
                className="px-3 py-1.5 rounded-xl bg-white hover:bg-teal-100 text-teal-900 border border-teal-300 text-xs font-bold disabled:opacity-50 cursor-pointer"
              >
                {config.activeCode === 'K2000 (Update 1)' ? 'Đang chạy' : 'Chạy Update 1'}
              </button>
            </div>
          </div>

          {/* Card 3: K2000 Update 2 */}
          <div className="p-4 rounded-2xl bg-emerald-50/80 border-2 border-emerald-400 space-y-3 flex flex-col justify-between">
            <div className="space-y-2.5">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="text-[11px] font-black text-emerald-800 uppercase">Bản Mới Hiện Tại (Riêng)</div>
                  <div className="text-sm font-black text-slate-900">
                    {K2000_UPDATE_2_RELEASE.code} · v{K2000_UPDATE_2_RELEASE.versionTag}
                  </div>
                </div>
                <span className="px-2 py-0.5 rounded-full bg-emerald-600 text-white text-[10px] font-black shrink-0">
                  Update-2
                </span>
              </div>
              <p className="text-xs text-slate-700 leading-relaxed">
                Logo Win 10 sáng tâm điểm, Google Meet chân thực, Tuần 11 (Vòng 11 → chuyển Vòng 12), Segoe UI &amp; Thời gian hoạt động web.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() =>
                  handleDownloadReleaseJson(K2000_UPDATE_2_RELEASE, 'K2000-Update-2-v4.0.json')
                }
                className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Tải JSON</span>
              </button>
              {config.activeCode !== LATEST_SITE_CODE && (
                <button
                  type="button"
                  disabled={isSyncingApi}
                  onClick={() =>
                    openConfirmedTransition(LATEST_SITE_CODE, `Chuyển về bản mới ${LATEST_SITE_CODE}`)
                  }
                  className="px-3 py-1.5 rounded-xl bg-white hover:bg-emerald-100 text-emerald-900 border border-emerald-300 text-xs font-bold cursor-pointer"
                >
                  Chuyển về {LATEST_SITE_CODE}
                </button>
              )}
            </div>
          </div>
        </div>

        {/* GitHub Export & Split K Build Guide */}
        <div className="p-4 rounded-2xl bg-slate-900 text-slate-100 space-y-3 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="font-black text-amber-300 flex items-center gap-2">
              <FolderGit2 className="w-4 h-4" />
              <span>Chia phần Build K (<code>dist-k/</code>), sửa lỗi Root Directory &amp; đăng GitHub:</span>
            </div>
            <button
              type="button"
              onClick={handleCopyGitCommands}
              className="px-3 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-600 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Copy className="w-3.5 h-3.5 text-emerald-400" />
              <span>{gitCopied ? 'Đã sao chép lệnh Git!' : 'Sao chép lệnh Git gắn Tag 3 bản'}</span>
            </button>
          </div>
          <ol className="list-decimal list-inside space-y-1 text-slate-200 leading-relaxed">
            <li>
              <strong>Chia phần build theo từng mã K:</strong> Chạy <code>npm run build:k</code> để build tách riêng ra <code>dist-k/K1846-BETA/</code>, <code>dist-k/K1999.5678-RTM/</code>, <code>dist-k/K2000-Official/</code>, <code>dist-k/K2000-Update-1/</code> và <code>dist-k/K2000-Update-2/</code> (hoặc build lẻ bằng <code>npm run build:k1846</code>, <code>npm run build:k2000-u1</code>, <code>npm run build:k2000-u2</code>).
            </li>
            <li>
              <strong>Sửa lỗi Vercel Root Directory:</strong> Nếu gặp lỗi <code>The specified Root Directory &quot;english-master-11---...&quot; does not exist</code>, hãy vào <strong>Project Settings → Root Directory</strong> trên Vercel, xóa tên thư mục ZIP đó để trống (gốc <code>.</code> chứa <code>vercel.json</code> và <code>package.json</code>), sau đó bấm <strong>Redeploy</strong>.
            </li>
            <li>
              <strong>Đăng lên GitHub:</strong> Bấm <strong className="text-white">Export ⌄ → Save to GitHub</strong> hoặc chạy bộ lệnh gắn tag bên dưới để tạo riêng tag <code>v3.7-K1846-BETA</code>, <code>v4.0-K2000-Update-1</code> và <code>v4.0-K2000-Update-2</code>.
            </li>
          </ol>
          <pre className="p-3 rounded-xl bg-slate-950 border border-slate-800 text-[11px] font-mono text-emerald-300 overflow-x-auto">
            {gitReleaseSnippet}
          </pre>
        </div>
      </section>

      {/* Smart Zero-Wait Delta Update + Auto-Downgrade Reduce MB + Memory Boost Panel */}
      <div className="bg-white rounded-3xl border-2 border-indigo-200 p-6 shadow-xs space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-slate-100 pb-4">
          <div className="space-y-1">
            <div className="text-xs font-bold text-indigo-700 flex items-center gap-1.5">
              <Zap className="w-4 h-4 text-amber-500" />
              <span>Cập Nhật Không Chờ MB • Tự Hạ Cấp Giảm MB • Nâng Cấp Tăng Bộ Nhớ</span>
            </div>
            <h2 className="text-base sm:text-lg font-black text-slate-900">
              Kiểm tra bản mới từ trang cũ (VD: K1190 → {LATEST_SITE_CODE}) &amp; Tối ưu MB bộ nhớ
            </h2>
            <p className="text-xs text-slate-600 leading-relaxed">
              Trang dùng cơ chế <strong>Delta Patch (~14 KB)</strong>: kiểm tra và cập nhật tức thì không phải chờ tải lại nhiều MB. Khi <strong>tự hạ cấp giảm MB</strong>, hệ thống dọn cache thừa để nhẹ máy; khi <strong>cập nhật lên {LATEST_SITE_CODE}</strong>, bộ nhớ tính năng được mở rộng thêm <strong>+{Math.max(0.5, Number((latestMetrics.memoryAllocationMb - activeMetrics.memoryAllocationMb).toFixed(2)))} MB</strong> (hoặc +3.0 MB từ K1190).
            </p>
          </div>

          <button
            type="button"
            onClick={handleToggleAutoReduceMb}
            className={`px-4 py-2.5 rounded-2xl border text-xs font-black flex items-center gap-2 shrink-0 transition-all ${
              config.autoDowngradeToReduceMb
                ? 'bg-emerald-600 border-emerald-700 text-white shadow-xs'
                : 'bg-slate-100 border-slate-300 text-slate-800 hover:bg-slate-200'
            }`}
          >
            <Gauge className="w-4 h-4" />
            <span>
              Tự hạ cấp giảm MB: {config.autoDowngradeToReduceMb ? 'ĐANG BẬT' : 'ĐANG TẮT'}
            </span>
          </button>
        </div>

        {/* Live Memory Metrics Grid */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
          <div className="p-3.5 rounded-2xl bg-indigo-50/70 border border-indigo-200 space-y-1">
            <div className="text-[11px] font-bold text-indigo-700">Bản đang chạy &amp; Cỡ gói</div>
            <div className="text-base font-black text-slate-900 font-mono">
              {config.activeCode} · {activeMetrics.bundleSizeMb} MB
            </div>
            <div className="text-[11px] text-slate-600">{activeMetrics.tierDesc}</div>
          </div>

          <div className="p-3.5 rounded-2xl bg-emerald-50/70 border border-emerald-200 space-y-1">
            <div className="text-[11px] font-bold text-emerald-700">Tải cập nhật Delta (Không chờ MB)</div>
            <div className="text-base font-black text-emerald-900 font-mono">
              {isOnLatestVersion ? '0 KB (Mới nhất)' : `${activeMetrics.deltaPatchKb} KB (~0.15s)`}
            </div>
            <div className="text-[11px] text-emerald-800">
              Thay vì tải {latestMetrics.bundleSizeMb} MB, chỉ tải gói vá siêu nhẹ
            </div>
          </div>

          <div className="p-3.5 rounded-2xl bg-amber-50/70 border border-amber-200 space-y-1">
            <div className="text-[11px] font-bold text-amber-800">Bộ nhớ tính năng (RAM / Cache)</div>
            <div className="text-base font-black text-amber-950 font-mono">
              {activeMetrics.memoryAllocationMb} MB{' '}
              <span className="text-xs font-bold">
                ({config.memoryMode === 'compact' ? 'Đang tiết kiệm MB' : 'Đầy đủ'})
              </span>
            </div>
            <div className="text-[11px] text-amber-900">
              {config.lastTrimmedMb
                ? `Lần hạ cấp gần nhất giảm -${config.lastTrimmedMb} MB`
                : `Nâng cấp mở rộng lên ${latestMetrics.memoryAllocationMb} MB`}
            </div>
          </div>

          <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-1">
            <div className="text-[11px] font-bold text-slate-700 flex items-center gap-1">
              <HardDrive className="w-3.5 h-3.5 text-slate-600" />
              <span>Bộ nhớ trình duyệt thực tế</span>
            </div>
            <div className="text-base font-black text-slate-900 font-mono">
              {liveMemory ? `${liveMemory.localStorageKb} KB` : '...'}
              {liveMemory?.jsHeapUsedMb ? ` · ${liveMemory.jsHeapUsedMb} MB Heap` : ''}
            </div>
            <div className="text-[11px] text-slate-500">
              {liveMemory?.browserStorageUsageMb !== null && liveMemory?.browserStorageUsageMb !== undefined
                ? `Cache Storage: ${liveMemory.browserStorageUsageMb} MB`
                : 'Điểm số & ELO được bảo vệ 100%'}
            </div>
          </div>
        </div>

        {/* Interactive K1190 -> Check -> Update & Downgrade Controls */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 text-xs">
          {/* Left: Confirmed Step-by-Step Downgrade K1200 -> K1183 */}
          <div className="p-4 rounded-2xl bg-amber-50/60 border border-amber-200 space-y-3">
            <div className="font-black text-amber-950 flex items-center justify-between gap-2">
              <span className="flex items-center gap-1.5">
                <RotateCcw className="w-4 h-4 text-amber-700" />
                <span>Bước A: Hạ cấp có xác nhận (K1200 ➔ K1183 • Hiện tại: {config.activeCode})</span>
              </span>
              <span className="text-[10px] px-2 py-0.5 rounded-md bg-amber-200 text-amber-950 font-bold">
                Giữ 100% DOCX &amp; Dữ liệu
              </span>
            </div>
            <p className="text-[11px] text-amber-900 leading-relaxed">
              Chọn bất kỳ phiên bản nào từ <strong>{LATEST_SITE_CODE}</strong> xuống <strong>K1183</strong>. Trước khi thực hiện sẽ có bước xác nhận phiên bản hiện tại/đích và chạy hiệu ứng chuyển đổi tuần tự theo từng mốc (các mốc trung gian chỉ là hiệu ứng giao diện, tự khôi phục nếu thất bại).
            </p>
            {olderReleaseOptions.length === 0 ? (
              <div className="p-3 rounded-xl bg-white border border-amber-200 text-[11px] font-bold text-amber-900">
                Bạn đang ở bản K nền tảng cũ nhất ({config.activeCode} · {activeMetrics.bundleSizeMb} MB). Hãy bấm Kiểm tra cập nhật ở Bước B để nâng cấp lại bất kỳ lúc nào.
              </div>
            ) : (
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={downgradeTargetCode}
                    onChange={(e) => setDowngradeTargetCode(e.target.value)}
                    aria-label="Chọn phiên bản cần hạ cấp từ K1200 đến K1183"
                    className="px-3 py-2 rounded-xl border border-amber-300 bg-white font-bold text-xs text-slate-800 max-w-full"
                  >
                    {olderReleaseOptions.map((rel) => {
                      const meta = getReleaseMemoryMetrics(rel.code);
                      const mbDiff = Math.max(0.1, Number((activeMetrics.memoryAllocationMb - meta.memoryAllocationMb).toFixed(1)));
                      return (
                        <option key={rel.code} value={rel.code}>
                          {rel.code} ({rel.versionTag} • {meta.bundleSizeMb} MB · Giảm -{mbDiff} MB)
                        </option>
                      );
                    })}
                  </select>

                  <button
                    type="button"
                    disabled={isTrimmingMb || isCheckingUpdate || isSyncingApi}
                    onClick={() => openConfirmedTransition(downgradeTargetCode)}
                    className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs flex items-center gap-1.5 shadow-xs"
                  >
                    <RotateCcw className={`w-3.5 h-3.5 ${isSyncingApi ? 'animate-spin' : ''}`} />
                    <span>Hạ cấp xuống {downgradeTargetCode}</span>
                  </button>

                  {config.activeCode !== 'K1183' && downgradeTargetCode !== 'K1183' && (
                    <button
                      type="button"
                      disabled={isTrimmingMb || isCheckingUpdate || isSyncingApi}
                      onClick={() => openConfirmedTransition('K1183', `Hạ cấp toàn chuỗi từ ${config.activeCode} xuống K1183`)}
                      className="px-3 py-2 rounded-xl bg-white hover:bg-amber-100 text-amber-950 border border-amber-300 font-bold text-xs flex items-center gap-1"
                    >
                      <span>Hạ xuống K1183</span>
                    </button>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={isTrimmingMb || isCheckingUpdate || isSyncingApi}
                    onClick={() => handleAutoDowngradeReduceMb(downgradeTargetCode)}
                    className="px-3 py-1.5 rounded-lg bg-amber-100 hover:bg-amber-200 text-amber-900 font-bold text-[11px] border border-amber-300"
                  >
                    Dọn nhanh cache RAM &amp; giảm -{Math.max(0.4, Number((activeMetrics.memoryAllocationMb - getReleaseMemoryMetrics(downgradeTargetCode).memoryAllocationMb).toFixed(1)))} MB
                  </button>
                  {nextOlderDefaultCode !== downgradeTargetCode && (
                    <button
                      type="button"
                      disabled={isTrimmingMb || isCheckingUpdate || isSyncingApi}
                      onClick={() => openConfirmedTransition(nextOlderDefaultCode)}
                      className="px-3 py-1.5 rounded-lg bg-white hover:bg-amber-100 text-amber-900 border border-amber-300 font-bold text-[11px]"
                    >
                      Lùi 1 nấc ➔ {nextOlderDefaultCode}
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Right: 2-Step Check & Instant Update without waiting MB */}
          <div className="p-4 rounded-2xl bg-emerald-50/60 border border-emerald-200 space-y-3">
            <div className="font-black text-emerald-950 flex items-center gap-1.5">
              <ArrowUpCircle className="w-4 h-4 text-emerald-700" />
              <span>Bước B: Kiểm tra bản mới → Bấm Cập nhật (0s chờ MB, tăng bộ nhớ)</span>
            </div>
            <p className="text-[11px] text-emerald-900 leading-relaxed">
              Nếu trang đang ở <strong>{config.activeCode}</strong> (VD: <strong>K1190</strong>), bấm <strong>Kiểm tra cập nhật</strong> sẽ dò bản K mới nhất rồi hiện nút <strong>Cập nhật</strong> tức thì (tải ~14–16 KB thay vì chờ cả gói nhiều MB).
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={isCheckingUpdate || isTrimmingMb}
                onClick={() => handleCheckVersionOnly(config.activeCode)}
                className="px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white font-bold text-xs flex items-center gap-1.5"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isCheckingUpdate ? 'animate-spin' : ''}`} />
                <span>1. Kiểm tra cập nhật ({config.activeCode})</span>
              </button>

              {!isOnLatestVersion && (
                <button
                  type="button"
                  disabled={isCheckingUpdate || isTrimmingMb}
                  onClick={() => handleApplyInstantUpgrade(config.activeCode)}
                  className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs flex items-center gap-1.5 shadow-xs"
                >
                  <Zap className="w-3.5 h-3.5" />
                  <span>
                    2. Bấm Cập nhật lên {LATEST_SITE_CODE} (+{Math.max(0.5, Number((latestMetrics.memoryAllocationMb - activeMetrics.memoryAllocationMb).toFixed(2)))} MB bộ nhớ)
                  </span>
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Hàng chờ Phiên bản mới (Đang chờ cập nhật — Chưa có phiên bản chính thức mới nhất) cho K1200, K1300, K1320, K1340, K1350 & K1360 */}
        <div className="p-4 sm:p-5 rounded-2xl bg-gradient-to-r from-indigo-950 via-slate-900 to-purple-950 text-white border border-indigo-400/50 space-y-3">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="inline-flex items-center gap-1.5 font-black text-amber-300">
                  <Clock className="w-4 h-4" />
                  <span>{PENDING_NEXT_RELEASE_INFO.displayLabel}</span>
                </span>
                <span className="px-2 py-0.5 rounded-md bg-amber-400/20 text-amber-200 border border-amber-400/40 font-bold text-[10px]">
                  Chưa có bản chính thức sau nhánh Beta • Đang chờ hoàn tất code
                </span>
                {config.pendingNextUpdate && isPendingEligible && (
                  <span className="px-2 py-0.5 rounded-md bg-emerald-400 text-emerald-950 font-black text-[10px]">
                    Đang chờ cập nhật ({config.activeCode} → Tự động khi code xong)
                  </span>
                )}
              </div>
              <p className="text-[11px] sm:text-xs text-slate-200 leading-relaxed">
                Dành cho trang đang dùng <strong>K1200</strong>, <strong>K1300</strong>, <strong>K1320</strong> hoặc <strong>{LATEST_SITE_CODE} (BETA)</strong>: cho phép thêm sẵn lên phiên bản mới ở trạng thái <strong>Đang chờ cập nhật</strong> (hiện <strong>chưa có bản chính thức mới nhất</strong> sau {LATEST_SITE_CODE}). Ngay khi code hoàn tất và phát hành, hệ thống sẽ <strong>tự động cập nhật</strong> mà không mất dữ liệu học tập.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {isPendingEligible ? (
                <button
                  type="button"
                  onClick={handleTogglePendingNextUpdate}
                  className={`px-4 py-2 rounded-xl font-black text-xs flex items-center gap-1.5 transition-all ${
                    config.pendingNextUpdate
                      ? 'bg-emerald-400 hover:bg-emerald-300 text-emerald-950 shadow-sm'
                      : 'bg-amber-400 hover:bg-amber-300 text-slate-950 shadow-sm'
                  }`}
                >
                  <Clock className="w-3.5 h-3.5" />
                  <span>
                    {config.pendingNextUpdate
                      ? `Đã bật hàng chờ (${config.activeCode}) • Bấm để tắt`
                      : `Thêm ${config.activeCode} lên phiên bản mới (Đang chờ cập nhật)`}
                  </span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => openConfirmedTransition(LATEST_SITE_CODE, `Chuyển từ ${config.activeCode} lên ${LATEST_SITE_CODE} để dùng hàng chờ phiên bản mới`)}
                  className="px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs flex items-center gap-1.5"
                >
                  <ArrowUpCircle className="w-3.5 h-3.5" />
                  <span>Lên {LATEST_SITE_CODE} / K1200 để bật chờ bản mới</span>
                </button>
              )}

              <button
                type="button"
                onClick={handleToggleAutoUpdateReady}
                className={`px-3.5 py-2 rounded-xl border text-xs font-bold transition-colors ${
                  config.autoUpdateWhenReady !== false
                    ? 'bg-indigo-500/30 border-indigo-300 text-indigo-100 hover:bg-indigo-500/45'
                    : 'bg-slate-800 border-slate-600 text-slate-300 hover:bg-slate-700'
                }`}
              >
                Tự động cập nhật khi code xong: {config.autoUpdateWhenReady !== false ? 'ĐANG BẬT' : 'ĐANG TẮT'}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Interactive Pre-Check ("Xét trước đi") Inspector */}
      <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
          <div className="space-y-1">
            <div className="text-xs font-bold text-indigo-700 flex items-center gap-1.5">
              <ClipboardCheck className="w-4 h-4" />
              <span>Xét trước phiên bản trước khi áp dụng</span>
            </div>
            <h2 className="text-base sm:text-lg font-black text-slate-900">
              {preCheckEntry.code} · {preCheckEntry.versionTag} — {preCheckEntry.stabilityScore}
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {preCheckEntry.code !== config.activeCode && (
              <button
                type="button"
                disabled={isSyncingApi}
                onClick={() => {
                  const targetIdx = RELEASE_HISTORY.findIndex((x) => x.code === preCheckEntry.code);
                  const isOlder = activeIndex !== -1 && targetIdx > activeIndex;
                  handleSelectRelease(preCheckEntry, isOlder);
                }}
                className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold flex items-center gap-1.5 transition-colors"
              >
                <ArrowUpCircle className="w-3.5 h-3.5" />
                <span>Áp dụng bản {preCheckEntry.code}</span>
              </button>
            )}
            {config.activeCode !== LATEST_SITE_CODE && (
              <button
                type="button"
                disabled={isSyncingApi}
                onClick={() =>
                  openConfirmedTransition(
                    LATEST_SITE_CODE,
                    `Chuyển về bản Beta mới nhất ${LATEST_SITE_LABEL}`
                  )
                }
                className="px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold flex items-center gap-1.5 transition-colors"
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>Chuyển về {LATEST_SITE_LABEL}</span>
              </button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 text-xs">
          <div
            className={`p-4 rounded-2xl border space-y-1.5 ${
              preCheckEntry.stabilityTier === 'official_rtm'
                ? 'bg-teal-50 border-teal-200 text-teal-950'
                : preCheckEntry.stabilityTier === 'official_v3_0' || preCheckEntry.stabilityTier === 'official_v2_5'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-950'
                : preCheckEntry.stabilityTier === 'beta_stable'
                ? 'bg-sky-50 border-sky-200 text-sky-950'
                : 'bg-amber-50 border-amber-300 text-amber-950'
            }`}
          >
            <div className="font-bold">Kết luận xét trước:</div>
            <p className="leading-relaxed">{preCheckEntry.preCheckVerdict}</p>
          </div>

          <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-1.5">
            <div className="font-bold text-slate-900">Ngày thay đổi & Cơ chế:</div>
            <div className="text-slate-600 font-mono tabular-nums">{preCheckEntry.releaseDate}</div>
            <p className="text-slate-700 leading-relaxed">{preCheckEntry.updateMechanism}</p>
          </div>

          <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-1.5">
            <div className="font-bold text-slate-900">
              {preCheckEntry.stabilityTier === 'beta_buggy'
                ? 'Lỗi đã ghi nhận cần lưu ý:'
                : 'Độ ổn định & Điểm đã vá:'}
            </div>
            <ul className="space-y-1 list-disc list-inside text-slate-700">
              {(preCheckEntry.knownBetaIssues || preCheckEntry.officialFixes || preCheckEntry.changes)
                .slice(0, 2)
                .map((item, i) => (
                  <li key={i}>{item}</li>
                ))}
            </ul>
          </div>
        </div>
      </div>

      {/* Regional Auto API Key Sync & Migration Mechanism */}
      <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-xs space-y-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-100 pb-4">
          <div className="space-y-1">
            <div className="text-xs font-bold text-indigo-700 flex items-center gap-1.5">
              <Globe2 className="w-3.5 h-3.5" />
              <span>Cơ chế cập nhật theo khu vực & Mã trang web cũ (K)</span>
            </div>
            <h2 className="text-base sm:text-lg font-black text-slate-900">
              Tự động lấy Key API máy chủ theo từng khu vực khi nâng cấp từ trang K cũ
            </h2>
            <p className="text-xs text-slate-600">
              Khi mở từ các bản cũ (K1183 → K1190.5927), máy chủ tự đối chiếu khu vực gần nhất để cấp phát &amp; đồng bộ khóa API an toàn lên {LATEST_SITE_LABEL} ({LATEST_VERSION_TAG}).
            </p>
          </div>

          <button
            type="button"
            disabled={isSyncingApi}
            onClick={handleManualRegionSync}
            className="px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white font-bold text-xs flex items-center gap-2 shadow-sm shrink-0 transition-colors"
          >
            <RefreshCw className={`w-4 h-4 ${isSyncingApi ? 'animate-spin' : ''}`} />
            <span>{isSyncingApi ? 'Đang lấy Key API...' : 'Tự động lấy Key API & Đồng bộ'}</span>
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
          {/* Select Old K Code */}
          <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2.5">
            <label className="font-bold text-slate-800 flex items-center gap-1.5">
              <Layers className="w-4 h-4 text-indigo-600" />
              <span>1. Trang web cũ bạn đang nâng cấp từ (Mã K mấy):</span>
            </label>
            <div className="flex flex-wrap gap-1.5">
              {OLD_K_CODES.map((code) => (
                <button
                  key={code}
                  type="button"
                  onClick={() => {
                    setOldSiteCode(code);
                    performRegionalApiSync(
                      config.region,
                      config.activeCode,
                      code,
                      config.channel,
                      config.stabilityTier,
                      config.versionTag,
                      'region_sync',
                      `Chuyển đổi từ trang cũ ${code} sang ${config.activeCode} (tự động lấy Key API)`
                    );
                  }}
                  className={`px-2.5 py-1.5 rounded-xl font-bold text-xs border transition-colors ${
                    oldSiteCode === code
                      ? 'bg-indigo-600 text-white border-indigo-600'
                      : 'bg-white text-slate-700 border-slate-200 hover:border-indigo-300'
                  }`}
                >
                  {code}
                </button>
              ))}
            </div>
            <p className="text-[11px] text-slate-500">
              Đang đối chiếu chuyển tiếp dữ liệu từ <strong>{oldSiteCode}</strong> → <strong>{config.activeCode}</strong> ({config.versionTag}).
            </p>
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <button
                type="button"
                disabled={isSyncingApi || isCheckingUpdate || isTrimmingMb}
                onClick={() => handleAutoDowngradeReduceMb(oldSiteCode)}
                className="px-3 py-1.5 rounded-xl bg-amber-100 hover:bg-amber-200 text-amber-950 font-bold text-[11px] border border-amber-300 flex items-center gap-1 transition-colors"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Chuyển về {oldSiteCode} (Giảm MB)</span>
              </button>
              <button
                type="button"
                disabled={isSyncingApi || isCheckingUpdate || isTrimmingMb}
                onClick={() => handleCheckVersionOnly(oldSiteCode)}
                className="px-3 py-1.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white font-bold text-[11px] flex items-center gap-1 transition-colors"
              >
                <RefreshCw className="w-3 h-3" />
                <span>Kiểm tra từ {oldSiteCode}</span>
              </button>
              <button
                type="button"
                disabled={isSyncingApi || isCheckingUpdate || isTrimmingMb}
                onClick={() => handleApplyInstantUpgrade(oldSiteCode)}
                className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[11px] flex items-center gap-1 transition-colors"
              >
                <ArrowUpCircle className="w-3 h-3" />
                <span>Cập nhật từ {oldSiteCode} lên {LATEST_SITE_CODE}</span>
              </button>
            </div>
          </div>

          {/* Select Region */}
          <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2.5">
            <label className="font-bold text-slate-800 flex items-center gap-1.5">
              <Server className="w-4 h-4 text-emerald-600" />
              <span>2. Khu vực tự động lấy Key API cập nhật:</span>
            </label>
            <select
              value={config.region}
              onChange={(e) => {
                const nextReg = e.target.value as RegionKey;
                performRegionalApiSync(
                  nextReg,
                  config.activeCode,
                  oldSiteCode,
                  config.channel,
                  config.stabilityTier,
                  config.versionTag,
                  'region_sync',
                  `Đổi khu vực lấy Key API sang ${nextReg}`
                );
              }}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white font-semibold text-slate-800 text-xs focus:ring-2 focus:ring-indigo-500"
            >
              {REGION_OPTIONS.map((reg) => (
                <option key={reg.id} value={reg.id}>
                  {reg.label} — {reg.desc}
                </option>
              ))}
            </select>

            {config.lastSyncResult && (
              <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px] text-slate-600">
                <span className="inline-flex items-center gap-1 font-bold text-emerald-700">
                  <KeyRound className="w-3.5 h-3.5" />
                  Key máy chủ: <span className="font-mono">{config.lastSyncResult.maskedKeyFingerprint}</span>
                </span>
                <span>
                  Cụm: <strong className="font-mono">{config.lastSyncResult.endpointZone}</strong>
                </span>
              </div>
            )}
          </div>
        </div>

        {/* Mechanism steps & notice */}
        {(syncNotice || config.lastSyncResult?.mechanismSteps?.length) && (
          <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2.5 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-bold text-slate-900 flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                <span>{syncNotice || 'Cơ chế đồng bộ Key API tự động đang hoạt động'}</span>
              </span>
              {config.lastSyncResult?.syncTimestamp && (
                <span className="text-[11px] text-slate-500 font-mono tabular-nums">
                  Cập nhật lúc: {new Date(config.lastSyncResult.syncTimestamp).toLocaleString('vi-VN')}
                </span>
              )}
            </div>
            {config.lastSyncResult?.mechanismSteps && config.lastSyncResult.mechanismSteps.length > 0 && (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2 pt-1">
                {config.lastSyncResult.mechanismSteps.map((step, i) => (
                  <div
                    key={i}
                    className="p-2.5 rounded-xl bg-white border border-slate-200 text-[11px] font-medium text-slate-700"
                  >
                    {step}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Filter Segmented Control + Downgrade Reason Selector */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs">
        <div className="flex flex-wrap items-center gap-1.5 bg-slate-100 p-1 rounded-xl">
          {([
            { id: 'all' as const, label: `Tất cả (${RELEASE_HISTORY.length})` },
            {
              id: 'official_rtm' as const,
              label: `Bản RTM (${rtmCount}) — ${RTM_SITE_CODE}`,
            },
            {
              id: 'official_v3_0' as const,
              label: 'Chính thức Official — K2000 (Update 2) / Update 1 / K2000 / K1800',
            },
            {
              id: 'official_v2_5' as const,
              label: 'Chính thức V2.5 — K1189',
            },
            {
              id: 'beta_stable' as const,
              label: `Beta Ổn định (${betaStableCount})`,
            },
            {
              id: 'beta_buggy' as const,
              label: `Beta Có lỗi (${betaBuggyCount})`,
            },
          ]).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilterTier(tab.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors whitespace-nowrap ${
                filterTier === tab.id
                  ? 'bg-white text-indigo-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="font-bold text-slate-600">Lý do khi hạ cấp:</span>
          <select
            value={downgradeReason}
            onChange={(e) => setDowngradeReason(e.target.value)}
            className="px-3 py-1.5 rounded-xl border border-slate-300 bg-slate-50 font-semibold text-slate-800 text-xs"
          >
            <option value="Bản hiện tại phát sinh lỗi cần phục hồi về bản ổn định trước">
              Gặp lỗi bản hiện tại cần phục hồi
            </option>
            <option value="Đạt yêu cầu, cần hạ cấp về Beta Ổn định để đối chiếu dữ liệu cũ">
              Đạt yêu cầu, muốn đối chiếu bản Beta Ổn định
            </option>
            <option value="Chuyển giữa Chính thức K1189 V2.5 và bản Beta">
              Chuyển đổi giữa Chính thức K1189 V2.5 & Beta
            </option>
          </select>
        </div>
      </div>

      {/* Release History Timeline (Pending -> K1360 -> K1183) */}
      <div className="space-y-4">
        {/* Upcoming / Pending Slot Card (Chưa phát hành bản mới nhất) */}
        <div className="rounded-3xl border-2 border-dashed border-amber-400 bg-amber-50/60 p-5 sm:p-6 space-y-3">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="font-mono font-black text-amber-950">PHIÊN BẢN MỚI</span>
                <span aria-hidden="true">·</span>
                <span className="font-black text-amber-800 inline-flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5" />
                  Đang chờ cập nhật (Chưa có bản chính thức mới nhất)
                </span>
                <span aria-hidden="true">·</span>
                <span className="font-bold text-slate-700">Áp dụng cho: K1200, K1300, K1320, K1340, K1350 &amp; K1360</span>
              </div>
              <h3 className="text-base sm:text-lg font-black text-slate-900">
                {PENDING_NEXT_RELEASE_INFO.displayLabel} — Chờ hoàn tất code &amp; Tự động cập nhật
              </h3>
            </div>
            {isPendingEligible && (
              <button
                type="button"
                onClick={handleTogglePendingNextUpdate}
                className={`px-4 py-2 rounded-xl font-black text-xs flex items-center gap-1.5 shrink-0 transition-colors ${
                  config.pendingNextUpdate
                    ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                    : 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                }`}
              >
                <Clock className="w-3.5 h-3.5" />
                <span>
                  {config.pendingNextUpdate
                    ? `Đang chờ cập nhật (${config.activeCode})`
                    : `Thêm ${config.activeCode} lên chờ bản mới`}
                </span>
              </button>
            )}
          </div>
          <p className="text-xs text-slate-700 leading-relaxed">
            {PENDING_NEXT_RELEASE_INFO.statusText}
          </p>
        </div>

        {filteredReleases.map((rel) => {
          const isCurrent = config.activeCode === rel.code;
          const relIndex = RELEASE_HISTORY.findIndex((x) => x.code === rel.code);
          const isOlderThanActive = activeIndex !== -1 && relIndex > activeIndex;
          const badgeMeta = getTierBadgeMeta(rel.stabilityTier, rel.code);
          const TierIcon = badgeMeta.Icon;

          return (
            <div
              key={rel.id}
              className={`rounded-3xl border p-6 transition-all space-y-4 ${
                isCurrent
                  ? 'bg-indigo-50/40 border-indigo-400 shadow-sm'
                  : 'bg-white border-slate-200 hover:border-indigo-300'
              }`}
            >
              {/* Release Header: unboxed metadata + title */}
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-100 pb-4">
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600">
                    <span className="font-mono font-black text-slate-900">{rel.code}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-bold text-indigo-700">{rel.versionTag}</span>
                    <span aria-hidden="true">·</span>
                    <span
                      className={`inline-flex items-center gap-1 font-bold ${
                        rel.stabilityTier === 'official_rtm'
                          ? 'text-teal-700'
                          : rel.stabilityTier === 'official_v3_0' || rel.stabilityTier === 'official_v2_5'
                          ? 'text-emerald-700'
                          : rel.stabilityTier === 'beta_stable'
                          ? 'text-sky-700'
                          : 'text-amber-700'
                      }`}
                    >
                      <TierIcon className="w-3.5 h-3.5" />
                      {badgeMeta.label}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-1 text-slate-500 font-mono tabular-nums">
                      <Clock className="w-3.5 h-3.5" />
                      {rel.releaseDate}
                    </span>
                    {isCurrent && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-black text-indigo-700">Đang sử dụng</span>
                      </>
                    )}
                  </div>
                  <h3 className="text-base sm:text-lg font-black text-slate-900">
                    {rel.title}
                  </h3>
                </div>

                {/* Action buttons: Pre-check / Upgrade / Downgrade / Open WF 120s */}
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      setPreCheckEntry(rel);
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                    className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-xs flex items-center gap-1.5 transition-colors whitespace-nowrap"
                  >
                    <ClipboardCheck className="w-3.5 h-3.5 text-indigo-600" />
                    <span>Xét trước</span>
                  </button>

                  {rel.code === LATEST_SITE_CODE && onOpenWordForm120s && (
                    <button
                      type="button"
                      onClick={onOpenWordForm120s}
                      className="px-3.5 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-bold text-xs flex items-center gap-1.5 whitespace-nowrap"
                    >
                      <Headphones className="w-3.5 h-3.5" />
                      <span>Nghe 8 câu WF K1183 (≤ 120s)</span>
                    </button>
                  )}

                  {!isCurrent && (
                    <button
                      type="button"
                      disabled={isSyncingApi}
                      onClick={() => handleSelectRelease(rel, isOlderThanActive)}
                      className={`px-4 py-2 rounded-xl font-bold text-xs flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                        isOlderThanActive
                          ? 'bg-amber-100 hover:bg-amber-200 text-amber-950 border border-amber-300'
                          : 'bg-indigo-600 hover:bg-indigo-700 text-white'
                      }`}
                    >
                      {isOlderThanActive ? (
                        <>
                          <RotateCcw className="w-3.5 h-3.5" />
                          <span>Hạ cấp về {rel.code}</span>
                        </>
                      ) : (
                        <>
                          <ArrowUpCircle className="w-3.5 h-3.5" />
                          <span>Cập nhật lên {rel.code}</span>
                        </>
                      )}
                    </button>
                  )}
                </div>
              </div>

              <p className="text-xs sm:text-sm text-slate-700 leading-relaxed">{rel.summary}</p>

              {/* Changes + Mechanism + Beta Warnings / Official Fixes */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 text-xs">
                <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-2">
                  <div className="font-bold text-slate-900 flex items-center gap-1.5">
                    <Sparkles className="w-4 h-4 text-indigo-600" />
                    <span>Nội dung thay đổi chính:</span>
                  </div>
                  <ul className="space-y-1.5 list-disc list-inside text-slate-700 leading-relaxed">
                    {rel.changes.map((c, idx) => (
                      <li key={idx}>{c}</li>
                    ))}
                  </ul>
                </div>

                <div className="space-y-3">
                  <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-1">
                    <div className="font-bold text-slate-900">Cơ chế cập nhật:</div>
                    <p className="text-slate-700 leading-relaxed">{rel.updateMechanism}</p>
                    {rel.supportedOldCodes.length > 0 && (
                      <div className="pt-1 text-[11px] text-indigo-700 font-semibold">
                        Hỗ trợ lấy Key API tự động từ bản cũ: {rel.supportedOldCodes.join(', ')}
                      </div>
                    )}
                  </div>

                  {rel.knownBetaIssues && rel.knownBetaIssues.length > 0 && (
                    <div className="p-4 rounded-2xl bg-amber-50 border border-amber-300 space-y-1.5">
                      <div className="font-bold text-amber-950 flex items-center gap-1.5">
                        <AlertTriangle className="w-4 h-4 text-amber-600" />
                        <span>Lỗi đã ghi nhận ở Bản Beta Có lỗi (có thể hạ cấp phục hồi):</span>
                      </div>
                      <ul className="space-y-1 list-disc list-inside text-amber-900">
                        {rel.knownBetaIssues.map((issue, idx) => (
                          <li key={idx}>{issue}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {rel.officialFixes && rel.officialFixes.length > 0 && (
                    <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 space-y-1.5">
                      <div className="font-bold text-emerald-950 flex items-center gap-1.5">
                        <ShieldCheck className="w-4 h-4 text-emerald-600" />
                        <span>
                          {rel.stabilityTier === 'official_rtm'
                            ? `Nâng cấp & Đóng gói RTM (${rel.code}):`
                            : rel.code === LATEST_SITE_CODE
                            ? `Nâng cấp & Điểm mới ở ${LATEST_SITE_LABEL}:`
                            : rel.stabilityTier === 'official_v3_0'
                            ? `Khắc phục & Nâng cấp ở Bản Chính thức (${rel.code}):`
                            : rel.stabilityTier === 'official_v2_5'
                            ? 'Khắc phục & Ổn định ở Bản Chính thức V2.5:'
                            : 'Điểm ổn định của Bản Beta Ổn định:'}
                        </span>
                      </div>
                      <ul className="space-y-1 list-disc list-inside text-emerald-900">
                        {rel.officialFixes.map((fix, idx) => (
                          <li key={idx}>{fix}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Audit Log of Updates / Downgrades / Regional Syncs */}
      <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-xs space-y-4">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <h3 className="text-sm sm:text-base font-black text-slate-900 flex items-center gap-2">
            <FileCheck2 className="w-5 h-5 text-indigo-600" />
            <span>Nhật ký xét duyệt, Hạ cấp & Đồng bộ API theo ngày</span>
          </h3>
          <span className="text-xs font-bold text-slate-500 font-mono tabular-nums">
            {auditLogs.length} bản ghi
          </span>
        </div>

        <div className="space-y-2.5 max-h-80 overflow-y-auto pr-1">
          {auditLogs.map((log) => (
            <div
              key={log.id}
              className="p-3.5 rounded-2xl border border-slate-200 bg-slate-50/70 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2"
            >
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2 text-slate-600">
                  <span
                    className={`font-bold ${
                      log.actionType === 'downgrade'
                        ? 'text-amber-800'
                        : log.actionType === 'rollback'
                        ? 'text-rose-700'
                        : log.actionType === 'upgrade' || log.actionType === 'auto_upgrade'
                        ? 'text-emerald-800'
                        : log.actionType === 'pending_queue'
                        ? 'text-amber-700'
                        : 'text-indigo-800'
                    }`}
                  >
                    {log.actionType === 'downgrade'
                      ? 'Hạ cấp phục hồi'
                      : log.actionType === 'rollback'
                      ? 'Tự khôi phục (Auto-Rollback)'
                      : log.actionType === 'auto_upgrade'
                      ? 'Tự động cập nhật (Code xong)'
                      : log.actionType === 'upgrade'
                      ? 'Nâng cấp'
                      : log.actionType === 'pending_queue'
                      ? 'Chờ bản mới (Chưa phát hành)'
                      : log.actionType === 'channel_switch'
                      ? 'Đổi nhánh'
                      : 'Đồng bộ API khu vực'}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono font-black text-slate-900">
                    {log.fromCode} ➔ {log.toCode}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums text-slate-500">
                    {new Date(log.timestamp).toLocaleString('vi-VN')}
                  </span>
                </div>
                <p className="text-slate-700">{log.reason}</p>
              </div>
              <div className="text-[11px] font-semibold text-emerald-700 shrink-0">
                {log.apiSyncStatus}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Confirmation Modal Before Version Transition */}
      {pendingTransition && (
        <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-xl w-full p-6 sm:p-7 shadow-2xl border border-indigo-200 space-y-5">
            <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-4">
              <div className="space-y-1">
                <span className="inline-flex items-center gap-1.5 text-xs font-black text-indigo-700">
                  <ShieldCheck className="w-4 h-4 text-emerald-600" />
                  Xác nhận chuyển đổi phiên bản ({pendingTransition.direction === 'downgrade' ? 'Hạ cấp' : 'Nâng cấp'})
                </span>
                <h3 className="text-lg font-black text-slate-900">
                  {pendingTransition.fromCode} ➔ {pendingTransition.toCode}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setPendingTransition(null)}
                className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500"
                aria-label="Đóng hộp thoại xác nhận"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-1">
                <div className="text-[11px] font-bold text-slate-500">Phiên bản hiện tại</div>
                <div className="font-black text-slate-900 text-sm">{pendingTransition.fromCode}</div>
                <div className="text-[11px] text-slate-600">
                  {resolveReleaseByCode(pendingTransition.fromCode)?.versionTag || ''}
                </div>
              </div>
              <div className="p-3.5 rounded-2xl bg-indigo-50 border border-indigo-200 space-y-1">
                <div className="text-[11px] font-bold text-indigo-700">Phiên bản đích</div>
                <div className="font-black text-indigo-950 text-sm">{pendingTransition.toCode}</div>
                <div className="text-[11px] text-indigo-800">
                  {resolveReleaseByCode(pendingTransition.toCode)?.versionTag || ''}
                </div>
              </div>
            </div>

            <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200 space-y-2 text-xs">
              <div className="font-bold text-amber-950">
                Hiệu ứng chuyển đổi tuần tự ({pendingTransition.steps.length} mốc):
              </div>
              <div className="flex flex-wrap items-center gap-1.5 font-mono text-[11px]">
                {pendingTransition.steps.map((st, idx) => (
                  <React.Fragment key={st.code}>
                    <span
                      className={`px-2 py-0.5 rounded-md font-bold ${
                        st.isSource
                          ? 'bg-slate-800 text-white'
                          : st.isTarget
                          ? 'bg-emerald-600 text-white'
                          : 'bg-white border border-amber-300 text-amber-900'
                      }`}
                    >
                      {st.code}
                    </span>
                    {idx < pendingTransition.steps.length - 1 && (
                      <ArrowRight className="w-3 h-3 text-amber-700" />
                    )}
                  </React.Fragment>
                ))}
              </div>
              <p className="text-[11px] text-amber-900 leading-relaxed">
                Lưu ý minh bạch: Các mốc trung gian là <strong>hiệu ứng chuyển tiếp giao diện &amp; đối chiếu tương thích</strong> — hệ thống không cài đè hay giả lập gói trung gian khi chưa có dữ liệu.
              </p>
            </div>

            <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-950 space-y-1">
              <div className="font-bold flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>Cam kết bảo vệ dữ liệu &amp; Auto-Rollback:</span>
              </div>
              <p className="text-[11px] text-emerald-900 leading-relaxed">
                Giữ nguyên 100% tài khoản, điểm ELO, lịch sử bài thi, tài liệu DOCX và Bingo 3x3. Nếu có lỗi trong quá trình chuyển đổi, hệ thống tự động khôi phục lại phiên bản <strong>{pendingTransition.fromCode}</strong>.
              </p>
            </div>

            <label className="flex items-center gap-2 text-[11px] font-semibold text-slate-600 cursor-pointer">
              <input
                type="checkbox"
                checked={pendingTransition.simulateFailure}
                onChange={(e) =>
                  setPendingTransition((prev) =>
                    prev ? { ...prev, simulateFailure: e.target.checked } : prev
                  )
                }
                className="w-4 h-4 rounded accent-amber-600"
              />
              <span>Thử nghiệm mô phỏng lỗi giữa chừng để kiểm chứng Tự động khôi phục (Auto-Rollback)</span>
            </label>

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setPendingTransition(null)}
                className="px-4 py-2.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 font-bold text-xs"
              >
                Hủy bỏ
              </button>
              <button
                type="button"
                onClick={confirmAndRunTransition}
                className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-black text-xs flex items-center gap-1.5 shadow-sm"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>Xác nhận chuyển phiên bản</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Step-by-Step Transition Effect Progress Modal */}
      {activeTransition && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-2xl w-full p-6 sm:p-7 shadow-2xl border border-slate-200 space-y-5">
            <div className="flex items-center justify-between gap-3 border-b border-slate-100 pb-4">
              <div className="space-y-1">
                <div className="text-xs font-black text-indigo-700 flex items-center gap-1.5">
                  <RefreshCw className={`w-4 h-4 ${activeTransition.inProgress ? 'animate-spin' : ''}`} />
                  <span>
                    {activeTransition.inProgress
                      ? 'Đang chạy hiệu ứng chuyển phiên bản tuần tự...'
                      : activeTransition.outcome?.rolledBack
                      ? 'Đã tự động khôi phục phiên bản trước (Auto-Rollback)'
                      : 'Chuyển phiên bản hoàn tất!'}
                  </span>
                </div>
                <h3 className="text-lg font-black text-slate-900">
                  Hiện tại: {activeTransition.fromCode} ➔ Đích: {activeTransition.toCode}
                </h3>
              </div>
              {!activeTransition.inProgress && (
                <button
                  type="button"
                  onClick={() => setActiveTransition(null)}
                  className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500"
                  aria-label="Đóng tiến trình chuyển đổi"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            {/* Progress Bar */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs font-bold text-slate-700">
                <span>
                  Tiến trình bước {Math.min(activeTransition.currentStepIndex + 1, activeTransition.steps.length)} /{' '}
                  {activeTransition.steps.length}
                </span>
                <span className="font-mono text-indigo-700">
                  {Math.round(
                    ((activeTransition.currentStepIndex + 1) / Math.max(1, activeTransition.steps.length)) * 100
                  )}
                  %
                </span>
              </div>
              <div className="w-full h-3 rounded-full bg-slate-100 overflow-hidden border border-slate-200">
                <div
                  className={`h-full transition-all duration-300 ${
                    activeTransition.outcome?.rolledBack
                      ? 'bg-amber-500'
                      : 'bg-gradient-to-r from-indigo-600 via-sky-500 to-emerald-500'
                  }`}
                  style={{
                    width: `${Math.round(
                      ((activeTransition.currentStepIndex + 1) / Math.max(1, activeTransition.steps.length)) * 100
                    )}%`,
                  }}
                />
              </div>
            </div>

            {/* Ordered Step Timeline */}
            <div className="max-h-64 overflow-y-auto space-y-2 pr-1">
              {activeTransition.steps.map((step, idx) => {
                const isDone = idx < activeTransition.currentStepIndex || (!activeTransition.inProgress && activeTransition.outcome?.success);
                const isCurrentStep = idx === activeTransition.currentStepIndex && activeTransition.inProgress;
                return (
                  <div
                    key={step.code}
                    className={`p-3 rounded-2xl border text-xs flex items-center justify-between gap-3 transition-all ${
                      isCurrentStep
                        ? 'bg-indigo-50 border-indigo-400 shadow-xs'
                        : isDone
                        ? 'bg-emerald-50/70 border-emerald-200'
                        : 'bg-slate-50 border-slate-200 opacity-70'
                    }`}
                  >
                    <div className="space-y-0.5 min-w-0">
                      <div className="flex items-center gap-2 font-black text-slate-900">
                        <span className="font-mono">{step.code}</span>
                        <span className="text-[11px] font-bold text-indigo-700">({step.versionTag})</span>
                        {step.isUiTransitionOnly && (
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-100 text-amber-900 font-bold">
                            Chuyển tiếp giao diện
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-slate-600 truncate">{step.statusLabel}</div>
                    </div>
                    <div className="shrink-0 font-mono text-[11px] font-bold">
                      {isCurrentStep ? (
                        <span className="text-indigo-700">Đang xử lý...</span>
                      ) : isDone ? (
                        <span className="text-emerald-700 flex items-center gap-1">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Xong
                        </span>
                      ) : (
                        <span className="text-slate-400">Chờ</span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {activeTransition.outcome && (
              <div
                className={`p-4 rounded-2xl border text-xs space-y-1.5 ${
                  activeTransition.outcome.success
                    ? 'bg-emerald-50 border-emerald-300 text-emerald-950'
                    : 'bg-amber-50 border-amber-300 text-amber-950'
                }`}
              >
                <div className="font-black text-sm">
                  {activeTransition.outcome.success
                    ? `Đã chuyển thành công sang ${activeTransition.outcome.finalConfig.activeCode} (${activeTransition.outcome.finalConfig.versionTag})`
                    : `Đã tự động khôi phục về ${activeTransition.outcome.finalConfig.activeCode} (${activeTransition.outcome.finalConfig.versionTag})`}
                </div>
                {activeTransition.outcome.errorMessage && (
                  <p className="text-rose-700 font-semibold">
                    Nguyên nhân: {activeTransition.outcome.errorMessage}
                  </p>
                )}
                <p className="text-[11px]">
                  Dữ liệu được bảo toàn: {activeTransition.outcome.snapshot.preservedDataSummary.submissionCount} bài thi,{' '}
                  {activeTransition.outcome.snapshot.preservedDataSummary.questionBankCount} câu hỏi ngân hàng, hồ sơ học sinh &amp; Bingo 3x3 nguyên vẹn.
                </p>
              </div>
            )}

            {!activeTransition.inProgress && (
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => setActiveTransition(null)}
                  className="px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-black text-xs"
                >
                  Hoàn tất &amp; Đóng
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
