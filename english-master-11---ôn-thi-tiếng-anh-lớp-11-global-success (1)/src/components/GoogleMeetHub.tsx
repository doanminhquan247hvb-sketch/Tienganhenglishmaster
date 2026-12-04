import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Video,
  Mic,
  MicOff,
  PhoneOff,
  UserPlus,
  Users,
  Clock,
  ShieldCheck,
  Sparkles,
  Volume2,
  Copy,
  Check,
  HeartHandshake,
  GraduationCap,
  Send,
  ExternalLink,
  AlertTriangle,
  Crown,
  RefreshCw,
  LogIn,
  VideoOff,
  MonitorUp,
  MonitorOff,
  Presentation,
  Lock,
  Radio,
  MessageSquare,
  Hand,
  X,
  Keyboard,
  CheckCircle2,
} from 'lucide-react';
import { StudentProfile } from '../types';
import {
  ProMembershipState,
  EDUCATION_PRICE_VND,
  EDUCATION_SEMESTER_DAYS,
  DEFAULT_MEET_LIMIT_MINUTES,
  EDUCATION_MEET_LIMIT_MINUTES,
  hasActiveProTier,
  hasActiveEducationTier,
  getEducationRemainingDays,
  getDailyMeetLimitSeconds,
} from './EnglishMasterProHub';
import {
  authorizeGoogleMeetAccess,
  getGoogleMeetAccessToken,
  subscribeMeetTokenChange,
} from '../services/firebaseAuthService';
import { createGoogleMeetSpace, GoogleMeetSpace } from '../services/googleMeetService';
import { detectCrackCommand, triggerAntiCrackViolation } from '../utils/antiCrackGuard';

interface GoogleMeetHubProps {
  profile: StudentProfile;
  proMembership: ProMembershipState;
  initialJoinRoomCode?: string;
  onClearInitialRoomCode?: () => void;
  onNavigateEducationUpgrade: () => void;
}

interface MeetUsageRecord {
  dateKey: string;
  usedSeconds: number;
}

interface MeetParticipantView {
  participantId: string;
  accountKey: string;
  displayName: string;
  role: 'host' | 'relative';
  micOn: boolean;
  isSpeaking: boolean;
  kickedOut: boolean;
}

interface MeetMessageView {
  id: string;
  senderName: string;
  senderRole: 'host' | 'relative' | 'system';
  kind: 'voice' | 'greeting' | 'english_lesson' | 'system';
  textVi: string;
  textEn?: string;
  phoneticVi?: string;
  timestamp: number;
}

interface MeetRoomView {
  roomCode: string;
  topic: string;
  mode: 'hoi_tham' | 'day_tieng_anh';
  hostAccountKey: string;
  hostName: string;
  hostTier: 'thuong' | 'pro' | 'education';
  maxDailySeconds: number;
  usedSecondsToday: number;
  googleMeetUri?: string;
  googleMeetCode?: string;
  status: 'active' | 'ended_quota';
  endedReason?: string;
  participants: MeetParticipantView[];
  messages: MeetMessageView[];
}

interface TeachGuide {
  textEn: string;
  phoneticVi: string;
  textVi: string;
  stepByStepVi: string;
}

const MEET_USAGE_STORAGE_KEY = 'em_meet_daily_usage_v1';

function getTodayDateKey(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function loadUsageForAccount(accountKey: string): number {
  const today = getTodayDateKey();
  try {
    const raw = localStorage.getItem(MEET_USAGE_STORAGE_KEY);
    if (!raw) return 0;
    const map = JSON.parse(raw) as Record<string, MeetUsageRecord>;
    const rec = map[accountKey];
    if (rec && rec.dateKey === today && typeof rec.usedSeconds === 'number') {
      return Math.max(0, Math.floor(rec.usedSeconds));
    }
  } catch {
    // ignore
  }
  return 0;
}

function saveUsageForAccount(accountKey: string, usedSeconds: number): void {
  const today = getTodayDateKey();
  try {
    const raw = localStorage.getItem(MEET_USAGE_STORAGE_KEY);
    const map: Record<string, MeetUsageRecord> = raw ? JSON.parse(raw) : {};
    map[accountKey] = { dateKey: today, usedSeconds: Math.max(0, Math.floor(usedSeconds)) };
    localStorage.setItem(MEET_USAGE_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // ignore
  }
}

function formatClockSeconds(totalSec: number): string {
  const safe = Math.max(0, Math.floor(totalSec));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function playQuotaKickBeep(): void {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    [660, 520, 390].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.12, ctx.currentTime + idx * 0.16);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + idx * 0.16 + 0.2);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(ctx.currentTime + idx * 0.16);
      osc.stop(ctx.currentTime + idx * 0.16 + 0.22);
    });
  } catch {
    // ignore audio restrictions
  }
}

function speakBilingualPhrase(text: string, lang: 'en-US' | 'vi-VN', rate = 0.95): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  try {
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = lang;
    utter.rate = rate;
    window.speechSynthesis.speak(utter);
  } catch {
    // ignore TTS errors
  }
}

const FAMILY_CHECKIN_TEMPLATES = [
  {
    id: 'greet-1',
    title: 'Hỏi thăm sức khỏe ông bà / bố mẹ',
    textEn: 'How are you feeling today? I hope you are healthy and happy.',
    phoneticVi: 'Hao a diu phi-linh tu-đây? Ai hốp diu a heo-thi en hép-pi.',
    textVi: 'Hôm nay ông bà / bố mẹ thấy trong người khỏe không ạ? Con mong cả nhà luôn vui khỏe.',
  },
  {
    id: 'greet-2',
    title: 'Hỏi bữa ăn & nghỉ ngơi',
    textEn: 'Have you had dinner yet? Please remember to rest early.',
    phoneticVi: 'Hép diu hét đin-nơ dét? Pờ-li ri-mem-bơ tu rét ơ-li.',
    textVi: 'Bố mẹ / người thân đã ăn cơm chưa ạ? Nhớ nghỉ ngơi sớm giữ sức khỏe nhé.',
  },
  {
    id: 'greet-3',
    title: 'Động viên & gửi lời yêu thương',
    textEn: 'I miss you all so much. Take care and talk soon!',
    phoneticVi: 'Ai mít diu ôn sâu mắt. Tếch ke en thóc sun!',
    textVi: 'Con/cháu nhớ mọi người rất nhiều. Cả nhà giữ gìn sức khỏe nhé, mình nói chuyện tiếp sau nha!',
  },
];

const QUICK_TEACH_LESSONS: TeachGuide[] = [
  {
    textEn: 'Good morning! Have a nice day.',
    phoneticVi: 'Gút mo-ninh! Hép ơ nai đây.',
    textVi: 'Chào buổi sáng! Chúc một ngày tốt lành.',
    stepByStepVi:
      'Giải thích từng cụm: "Good morning" = Chào buổi sáng; "Have a nice day" = Chúc ngày vui. Cho người thân đọc chậm 2 lần rồi khen ngợi.',
  },
  {
    textEn: 'Thank you very much for helping me.',
    phoneticVi: 'Thênh kiu ve-ri mắt pho héo-ping mi.',
    textVi: 'Cảm ơn rất nhiều vì đã giúp đỡ tôi.',
    stepByStepVi:
      'Chỉ cần nhớ "Thank you" = Cảm ơn, thêm "very much" để nhấn mạnh rất nhiều. Rất dễ dùng khi hỏi thăm hàng xóm hoặc đi siêu thị.',
  },
  {
    textEn: 'I am learning English with my family.',
    phoneticVi: 'Ai em lơn-ninh Inh-lít uých mai phe-mơ-li.',
    textVi: 'Tôi đang học Tiếng Anh cùng gia đình của mình.',
    stepByStepVi:
      'Từ khóa "family" (phe-mơ-li) = gia đình. Người thân chỉ cần ghép "English" + "with my family" là hiểu ngay ý nghĩa cả câu.',
  },
];

export const GoogleMeetHub: React.FC<GoogleMeetHubProps> = ({
  profile,
  proMembership,
  initialJoinRoomCode,
  onClearInitialRoomCode,
  onNavigateEducationUpgrade,
}) => {
  const defaultAccountKey = profile.email || profile.id || profile.name || 'ADMIN';
  const [speakerIdentityMode, setSpeakerIdentityMode] = useState<'primary' | 'relative_1' | 'relative_2'>('primary');
  const [customSpeakerName, setCustomSpeakerName] = useState<string>('');

  const activeSpeakerName = useMemo(() => {
    if (customSpeakerName.trim()) return customSpeakerName.trim();
    if (speakerIdentityMode === 'relative_1') return 'Người thân (Bố / Mẹ)';
    if (speakerIdentityMode === 'relative_2') return 'Người thân (Anh / Chị / Em)';
    return profile.name || 'ADMIN';
  }, [customSpeakerName, speakerIdentityMode, profile.name]);

  const activeAccountKey = useMemo(() => {
    if (speakerIdentityMode === 'primary') return defaultAccountKey;
    return `${defaultAccountKey}::${speakerIdentityMode}`;
  }, [defaultAccountKey, speakerIdentityMode]);

  // Only primary account carries the active Pro/Eduction badge/plan; separate accounts get independent 15m/day allowance
  const isProActive = speakerIdentityMode === 'primary' && hasActiveProTier(proMembership);
  const isEduActive = speakerIdentityMode === 'primary' && hasActiveEducationTier(proMembership);
  const effectiveHostTier: 'thuong' | 'pro' | 'education' = isProActive
    ? 'pro'
    : isEduActive
    ? 'education'
    : 'thuong';
  const eduRemainingDays = isEduActive ? getEducationRemainingDays(proMembership) : 0;
  const dailyLimitSeconds =
    speakerIdentityMode === 'primary'
      ? getDailyMeetLimitSeconds(proMembership)
      : DEFAULT_MEET_LIMIT_MINUTES * 60;
  const dailyLimitMinutes = Math.round(dailyLimitSeconds / 60);

  const [usedSecondsToday, setUsedSecondsToday] = useState<number>(() =>
    loadUsageForAccount(activeAccountKey)
  );
  const [meetMode, setMeetMode] = useState<'hoi_tham' | 'day_tieng_anh'>('hoi_tham');
  const [roomTopic, setRoomTopic] = useState<string>(
    'Hỏi thăm sức khỏe người thân & Cùng nói Tiếng Anh'
  );
  const [joinCodeInput, setJoinCodeInput] = useState<string>(initialJoinRoomCode || '');
  const [activeRoom, setActiveRoom] = useState<MeetRoomView | null>(null);
  const [isInCall, setIsInCall] = useState<boolean>(false);
  const [micOn, setMicOn] = useState<boolean>(true);
  const [isListeningVoice, setIsListeningVoice] = useState<boolean>(false);
  const [liveTranscript, setLiveTranscript] = useState<string>('');
  const [kickedBanner, setKickedBanner] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Google Meet Workspace OAuth + Space state
  const [meetAccessToken, setMeetAccessToken] = useState<string | null>(() =>
    getGoogleMeetAccessToken()
  );
  const [isConnectingGoogleMeet, setIsConnectingGoogleMeet] = useState<boolean>(false);
  const [googleMeetSpace, setGoogleMeetSpace] = useState<GoogleMeetSpace | null>(null);

  // Google Meet-style Dark Stage: Camera, Screen Share, Lesson Slide Presentation & Speaker Focus
  const [cameraOn, setCameraOn] = useState<boolean>(false);
  const [presentationMode, setPresentationMode] = useState<'none' | 'screen' | 'lesson_board'>('none');
  const [pinnedParticipantId, setPinnedParticipantId] = useState<string | null>(null);
  const [stageNotice, setStageNotice] = useState<string | null>(null);
  const [isReadingRoomCode, setIsReadingRoomCode] = useState<boolean>(false);

  // Authentic Google Meet UI states (clock, call duration, CC captions, side drawer, quick reactions)
  const [liveClockMs, setLiveClockMs] = useState<number>(() => Date.now());
  const [callElapsedSeconds, setCallElapsedSeconds] = useState<number>(0);
  const [captionsEnabled, setCaptionsEnabled] = useState<boolean>(true);
  const [activeDrawerTab, setActiveDrawerTab] = useState<'people' | 'chat' | 'teach' | null>('chat');
  const [quickReactionToast, setQuickReactionToast] = useState<string | null>(null);

  // AI Relative English Teacher helper (Locked unless Eduction or Pro, since Pro > Eduction)
  const [teachTopicInput, setTeachTopicInput] = useState<string>('Hỏi thăm sức khỏe buổi tối');
  const [learnerRelation, setLearnerRelation] = useState<string>('Bố mẹ / Ông bà');
  const [isLoadingTeachGuide, setIsLoadingTeachGuide] = useState<boolean>(false);
  const [activeTeachGuide, setActiveTeachGuide] = useState<TeachGuide>(QUICK_TEACH_LESSONS[0]);
  const [customMessageInput, setCustomMessageInput] = useState<string>('');
  const [voiceLang, setVoiceLang] = useState<'vi-VN' | 'en-US'>('vi-VN');

  const participantIdRef = useRef<string>(`speaker-${Math.random().toString(36).slice(2, 9)}`);
  const recognitionRef = useRef<any>(null);
  const cameraStreamRef = useRef<MediaStream | null>(null);
  const screenStreamRef = useRef<MediaStream | null>(null);
  const cameraVideoRef = useRef<HTMLVideoElement | null>(null);
  const screenVideoRef = useRef<HTMLVideoElement | null>(null);
  const usedSecondsRef = useRef<number>(usedSecondsToday);
  usedSecondsRef.current = usedSecondsToday;

  useEffect(() => {
    const unsub = subscribeMeetTokenChange((token) => {
      setMeetAccessToken(token);
    });
    return () => unsub();
  }, []);

  // Ensure non-Eduction accounts cannot remain in Eduction-only teaching mode
  useEffect(() => {
    if (!isEduActive && meetMode === 'day_tieng_anh') {
      setMeetMode('hoi_tham');
    }
  }, [isEduActive, meetMode]);

  // Attach active streams to <video> elements when stage mounts/updates
  useEffect(() => {
    if (cameraVideoRef.current && cameraStreamRef.current) {
      cameraVideoRef.current.srcObject = cameraStreamRef.current;
    }
  }, [cameraOn, isInCall, presentationMode, pinnedParticipantId]);

  useEffect(() => {
    if (screenVideoRef.current && screenStreamRef.current) {
      screenVideoRef.current.srcObject = screenStreamRef.current;
    }
  }, [presentationMode, isInCall]);

  // Stop media streams on unmount
  useEffect(() => {
    return () => {
      cameraStreamRef.current?.getTracks().forEach((t) => t.stop());
      screenStreamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  // Update Google Meet header clock every 15s
  useEffect(() => {
    const id = window.setInterval(() => setLiveClockMs(Date.now()), 15000);
    return () => window.clearInterval(id);
  }, []);

  // Track active call duration for the current session
  useEffect(() => {
    if (!isInCall) {
      setCallElapsedSeconds(0);
      return;
    }
    const id = window.setInterval(() => setCallElapsedSeconds((prev) => prev + 1), 1000);
    return () => window.clearInterval(id);
  }, [isInCall]);

  // Reload independent usage whenever user switches speaker account
  useEffect(() => {
    const loaded = loadUsageForAccount(activeAccountKey);
    setUsedSecondsToday(loaded);
    if (loaded >= dailyLimitSeconds) {
      setIsInCall(false);
      setKickedBanner(
        `Tài khoản "${activeSpeakerName}" đã dùng hết ${dailyLimitMinutes} phút/ngày hôm nay — người nói đã bị văng ra khỏi phòng!`
      );
    } else {
      setKickedBanner(null);
    }
  }, [activeAccountKey, dailyLimitSeconds, dailyLimitMinutes, activeSpeakerName]);

  // Auto-join room from URL ?meet_room=...
  useEffect(() => {
    if (initialJoinRoomCode && initialJoinRoomCode.trim()) {
      const code = initialJoinRoomCode.trim().toUpperCase();
      setJoinCodeInput(code);
      handleJoinRoom(code, 'relative');
      onClearInitialRoomCode?.();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialJoinRoomCode]);

  const stopSpeechRecognition = () => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // ignore
      }
      recognitionRef.current = null;
    }
    setIsListeningVoice(false);
  };

  const stopCameraAndScreen = () => {
    if (cameraStreamRef.current) {
      cameraStreamRef.current.getTracks().forEach((t) => t.stop());
      cameraStreamRef.current = null;
    }
    if (screenStreamRef.current) {
      screenStreamRef.current.getTracks().forEach((t) => t.stop());
      screenStreamRef.current = null;
    }
    setCameraOn(false);
    setPresentationMode('none');
  };

  const handleReadRoomCodeAloud = (codeToRead?: string) => {
    const clean = (codeToRead || activeRoom?.roomCode || joinCodeInput || '').trim().toUpperCase();
    if (!clean) {
      setStageNotice('Chưa có mã phòng để đọc. Hãy mở phòng hoặc nhập mã phòng trước.');
      return;
    }
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      setStageNotice(`Mã phòng hiện tại: ${clean}`);
      return;
    }
    try {
      window.speechSynthesis.cancel();
      const spelled = clean
        .split('')
        .map((ch) => (ch === '-' ? 'gạch ngang' : ch))
        .join(', ');
      const utter = new SpeechSynthesisUtterance(
        `Mã phòng Master Meet của bạn là: ${spelled}. Đọc lại: ${spelled}.`
      );
      utter.lang = 'vi-VN';
      utter.rate = 0.85;
      utter.onstart = () => setIsReadingRoomCode(true);
      utter.onend = () => setIsReadingRoomCode(false);
      utter.onerror = () => setIsReadingRoomCode(false);
      window.speechSynthesis.speak(utter);
      setStageNotice(`Đang đọc to mã phòng: ${clean}`);
    } catch {
      setIsReadingRoomCode(false);
    }
  };

  const handleToggleCamera = async () => {
    setStageNotice(null);
    if (cameraOn && cameraStreamRef.current) {
      cameraStreamRef.current.getTracks().forEach((t) => t.stop());
      cameraStreamRef.current = null;
      setCameraOn(false);
      return;
    }
    if (!navigator.mediaDevices?.getUserMedia) {
      setStageNotice('Trình duyệt hiện tại chưa bật quyền Camera — đang dùng khung đại diện Người nói.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
      cameraStreamRef.current = stream;
      setCameraOn(true);
      if (cameraVideoRef.current) {
        cameraVideoRef.current.srcObject = stream;
      }
    } catch {
      setStageNotice('Không thể truy cập Camera (chưa cấp quyền hoặc không có webcam). Hệ thống vẫn giữ màn hình Người nói chuẩn.');
      setCameraOn(false);
    }
  };

  const handleToggleScreenShare = async () => {
    setStageNotice(null);
    if (presentationMode === 'screen') {
      if (screenStreamRef.current) {
        screenStreamRef.current.getTracks().forEach((t) => t.stop());
        screenStreamRef.current = null;
      }
      setPresentationMode('none');
      return;
    }
    if (!navigator.mediaDevices?.getDisplayMedia) {
      setPresentationMode('lesson_board');
      setStageNotice('Môi trường iframe chặn chia sẻ màn hình hệ thống — đã chuyển sang Bảng Trình Bày trực tiếp trong Meet!');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: false });
      const track = stream.getVideoTracks()[0];
      if (track) {
        track.onended = () => {
          screenStreamRef.current = null;
          setPresentationMode('none');
        };
      }
      screenStreamRef.current = stream;
      setPresentationMode('screen');
      if (screenVideoRef.current) {
        screenVideoRef.current.srcObject = stream;
      }
    } catch {
      setStageNotice('Bạn đã hủy chia sẻ màn hình hoặc trình duyệt chặn chọn màn hình — hãy thử Bảng Trình Bày Bài Giảng!');
    }
  };

  const triggerQuotaKickOut = async (roomCode?: string) => {
    setIsInCall(false);
    setMicOn(false);
    stopSpeechRecognition();
    stopCameraAndScreen();
    playQuotaKickBeep();
    const msg = isEduActive
      ? `Đã hết thời lượng 120 phút/ngày (Tài khoản Eduction)! Tất cả người nói đã tự động văng ra khỏi phòng Google Meet.`
      : `Đã hết tối đa 15 phút/ngày của tài khoản "${activeSpeakerName}"! Tất cả người nói đã văng ra ngoài. Nâng cấp Tài khoản Eduction (240.000đ/130 ngày) để tăng lên 120 phút/ngày.`;
    setKickedBanner(msg);
    if (roomCode) {
      try {
        const res = await fetch(`/api/meet/rooms/${encodeURIComponent(roomCode)}/kick-all`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ reason: msg }),
        });
        const data = await res.json();
        if (data?.room) setActiveRoom(data.room);
      } catch {
        // ignore network error
      }
    }
  };

  // Live 1-second quota timer + 3-second server room sync when call is active
  useEffect(() => {
    if (!isInCall) return;
    const roomCode = activeRoom?.roomCode;

    const secTimer = window.setInterval(() => {
      setUsedSecondsToday((prev) => {
        const next = prev + 1;
        saveUsageForAccount(activeAccountKey, next);
        if (next >= dailyLimitSeconds) {
          void triggerQuotaKickOut(roomCode);
          return dailyLimitSeconds;
        }
        return next;
      });
    }, 1000);

    const syncTimer = window.setInterval(async () => {
      if (!roomCode) return;
      try {
        const res = await fetch(`/api/meet/rooms/${encodeURIComponent(roomCode)}/sync`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            participantId: participantIdRef.current,
            isSpeaking: micOn && isListeningVoice,
            micOn,
            usedSecondsToday: usedSecondsRef.current,
            maxDailySeconds: dailyLimitSeconds,
            hostTier: effectiveHostTier,
          }),
        });
        const data = await res.json();
        if (data?.room) {
          setActiveRoom(data.room);
          if (data.kickedOut || data.room.status === 'ended_quota') {
            setIsInCall(false);
            stopSpeechRecognition();
            playQuotaKickBeep();
            setKickedBanner(data.room.endedReason || 'Phòng đã hết thời gian và văng hết người nói!');
          }
        }
      } catch {
        // ignore transient sync error
      }
    }, 3000);

    return () => {
      window.clearInterval(secTimer);
      window.clearInterval(syncTimer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isInCall, activeRoom?.roomCode, activeAccountKey, dailyLimitSeconds, micOn, isListeningVoice, isEduActive]);

  const handleConnectGoogleMeet = async () => {
    setIsConnectingGoogleMeet(true);
    setStatusMsg(null);
    try {
      const res = await authorizeGoogleMeetAccess();
      if (res?.accessToken) {
        setMeetAccessToken(res.accessToken);
        const space = await createGoogleMeetSpace(res.accessToken);
        setGoogleMeetSpace(space);
        setStatusMsg(`Đã tạo phòng Google Meet chính thức: ${space.meetingUri}`);
      } else {
        setStatusMsg('Đã kết nối Google. Bạn có thể tạo phòng Nghe Nói Hỏi Thăm ngay bên dưới.');
      }
    } catch (err: any) {
      setStatusMsg(
        err?.message ||
          'Google Meet API cần tài khoản được duyệt; bạn vẫn dùng đầy đủ phòng Google Meet Hỏi Thăm & Nghe Nói trong app không bị gián đoạn!'
      );
    } finally {
      setIsConnectingGoogleMeet(false);
    }
  };

  const handleStartCallRoom = async () => {
    const crack = detectCrackCommand(roomTopic) || detectCrackCommand(customSpeakerName);
    if (crack) {
      triggerAntiCrackViolation(crack);
      return;
    }

    if (usedSecondsToday >= dailyLimitSeconds) {
      await triggerQuotaKickOut(activeRoom?.roomCode);
      return;
    }

    setKickedBanner(null);
    setStatusMsg(null);

    let createdSpace = googleMeetSpace;
    if (!createdSpace && meetAccessToken) {
      try {
        createdSpace = await createGoogleMeetSpace(meetAccessToken);
        setGoogleMeetSpace(createdSpace);
      } catch {
        // fallback cleanly to in-app room
      }
    }

    const generatedCode = `MEET-${Math.floor(1000 + Math.random() * 9000)}`;
    try {
      const res = await fetch('/api/meet/rooms', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          roomCode: generatedCode,
          topic: roomTopic,
          mode: meetMode,
          hostAccountKey: activeAccountKey,
          hostName: activeSpeakerName,
          hostTier: effectiveHostTier,
          maxDailySeconds: dailyLimitSeconds,
          usedSecondsToday,
          googleMeetUri: createdSpace?.meetingUri,
          googleMeetCode: createdSpace?.meetingCode,
        }),
      });
      const data = await res.json();
      if (data?.room) {
        setActiveRoom(data.room);
        setIsInCall(true);
        setMicOn(true);
        setStatusMsg(
          `Phòng ${data.room.roomCode} đã bật! Hạn mức tài khoản "${activeSpeakerName}": ${dailyLimitMinutes} phút/ngày.`
        );
        handleReadRoomCodeAloud(data.room.roomCode);
      }
    } catch {
      setStatusMsg('Không thể kết nối máy chủ phòng Meet. Vui lòng thử lại.');
    }
  };

  const handleJoinRoom = async (codeOverride?: string, role: 'host' | 'relative' = 'relative') => {
    const code = (codeOverride || joinCodeInput).trim().toUpperCase();
    if (!code) return;
    if (usedSecondsToday >= dailyLimitSeconds) {
      await triggerQuotaKickOut(code);
      return;
    }
    try {
      const res = await fetch(`/api/meet/rooms/${encodeURIComponent(code)}/join`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          participantId: participantIdRef.current,
          accountKey: activeAccountKey,
          displayName: activeSpeakerName,
          role,
        }),
      });
      const data = await res.json();
      if (!res.ok || data?.kickedOut) {
        setKickedBanner(data?.error || 'Phòng Meet đã hết thời gian và văng hết người nói.');
        if (data?.room) setActiveRoom(data.room);
        setIsInCall(false);
        return;
      }
      if (data?.room) {
        setActiveRoom(data.room);
        setIsInCall(true);
        setKickedBanner(null);
        setStatusMsg(`Đã vào phòng ${data.room.roomCode} để nghe nói cùng mọi người!`);
      }
    } catch {
      setStatusMsg('Không tìm thấy phòng Meet này.');
    }
  };

  const handleHangUp = async () => {
    setIsInCall(false);
    stopSpeechRecognition();
    stopCameraAndScreen();
    setStatusMsg(`Đã rời cuộc gọi. Thời lượng đã dùng hôm nay: ${formatClockSeconds(usedSecondsToday)} / ${dailyLimitMinutes} phút.`);
  };

  const postRoomMessage = async (payload: {
    kind: 'voice' | 'greeting' | 'english_lesson';
    textVi: string;
    textEn?: string;
    phoneticVi?: string;
    senderNameOverride?: string;
    senderRoleOverride?: 'host' | 'relative';
  }) => {
    const crack = detectCrackCommand(payload.textVi) || detectCrackCommand(payload.textEn || '');
    if (crack) {
      triggerAntiCrackViolation(crack);
      return;
    }

    if (payload.textEn) {
      speakBilingualPhrase(payload.textEn, 'en-US', 0.9);
    } else if (payload.textVi) {
      speakBilingualPhrase(payload.textVi, 'vi-VN', 0.98);
    }

    if (!activeRoom) return;
    try {
      const res = await fetch(`/api/meet/rooms/${encodeURIComponent(activeRoom.roomCode)}/message`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          senderName: payload.senderNameOverride || activeSpeakerName,
          senderRole:
            payload.senderRoleOverride ||
            (speakerIdentityMode === 'primary' ? 'host' : 'relative'),
          kind: payload.kind,
          textVi: payload.textVi,
          textEn: payload.textEn,
          phoneticVi: payload.phoneticVi,
        }),
      });
      const data = await res.json();
      if (data?.room) setActiveRoom(data.room);
      if (data?.kickedOut) {
        setIsInCall(false);
        setKickedBanner(data.error || 'Hết giờ, tất cả người nói đã văng ra ngoài!');
      }
    } catch {
      // ignore
    }
  };

  const handleToggleSpeechMic = () => {
    if (!isInCall) return;
    if (isListeningVoice) {
      stopSpeechRecognition();
      return;
    }

    const SpeechRec =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRec) {
      setStatusMsg(
        'Trình duyệt chưa hỗ trợ thu âm giọng nói trực tiếp — hãy dùng ô gõ/chọn mẫu hỏi thăm bên dưới để phát âm thanh!'
      );
      return;
    }

    try {
      const rec = new SpeechRec();
      rec.lang = voiceLang;
      rec.continuous = true;
      rec.interimResults = true;
      rec.onresult = (event: any) => {
        let interim = '';
        let finalText = '';
        for (let i = event.resultIndex; i < event.results.length; i++) {
          const transcript = event.results[i][0]?.transcript || '';
          if (event.results[i].isFinal) finalText += transcript + ' ';
          else interim += transcript;
        }
        setLiveTranscript(interim || finalText);
        if (finalText.trim()) {
          void postRoomMessage({
            kind: 'voice',
            textVi: voiceLang === 'vi-VN' ? finalText.trim() : `(Nói Tiếng Anh) ${finalText.trim()}`,
            textEn: voiceLang === 'en-US' ? finalText.trim() : undefined,
          });
          setLiveTranscript('');
        }
      };
      rec.onerror = () => {
        setIsListeningVoice(false);
      };
      rec.onend = () => {
        setIsListeningVoice(false);
      };
      rec.start();
      recognitionRef.current = rec;
      setIsListeningVoice(true);
      setMicOn(true);
    } catch {
      setIsListeningVoice(false);
    }
  };

  const handleSimulateRelativeJoinAndReply = async () => {
    if (!activeRoom || !isInCall) return;
    try {
      await fetch(`/api/meet/rooms/${encodeURIComponent(activeRoom.roomCode)}/join`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          participantId: 'relative-invited-1',
          accountKey: 'relative-family-guest',
          displayName: 'Người Thân (Được mời)',
          role: 'relative',
        }),
      });
      await postRoomMessage({
        kind: 'greeting',
        senderNameOverride: 'Người Thân (Được mời)',
        senderRoleOverride: 'relative',
        textEn: 'Hello! I can hear you clearly. Teach me a new English sentence!',
        phoneticVi: 'Hê-lô! Ai ken hia diu cờ-lia-li. Tít mi ơ niu Inh-lít xen-tần!',
        textVi: 'A lô, cô/bác nghe rõ rồi nè! Hôm nay con khỏe không, dạy cô/bác một câu Tiếng Anh dễ nhớ nhé!',
      });
    } catch {
      // ignore
    }
  };

  const handleGenerateAiTeachGuide = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isEduActive) {
      setStatusMsg('Tính năng Dạy người thân Tiếng Anh yêu cầu Tài khoản Eduction (hoặc Pro, vì Pro > Eduction).');
      return;
    }
    const crack = detectCrackCommand(teachTopicInput);
    if (crack) {
      triggerAntiCrackViolation(crack);
      return;
    }
    setIsLoadingTeachGuide(true);
    try {
      const res = await fetch('/api/meet/ai-teach-helper', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          phraseOrTopic: teachTopicInput,
          learnerRelation,
        }),
      });
      const data = await res.json();
      if (data?.guide) {
        setActiveTeachGuide(data.guide);
        if (data.guide.textEn) {
          speakBilingualPhrase(data.guide.textEn, 'en-US', 0.85);
        }
      }
    } finally {
      setIsLoadingTeachGuide(false);
    }
  };

  const handleCopyText = (key: string, value: string) => {
    navigator.clipboard?.writeText(value).catch(() => {});
    setCopiedKey(key);
    window.setTimeout(() => setCopiedKey(null), 1800);
  };

  const remainingSeconds = Math.max(0, dailyLimitSeconds - usedSecondsToday);
  const usagePercent = Math.min(100, Math.round((usedSecondsToday / dailyLimitSeconds) * 100));
  const inviteUrl =
    typeof window !== 'undefined' && activeRoom
      ? `${window.location.origin}/?meet_room=${activeRoom.roomCode}`
      : '';

  const stageParticipants = activeRoom?.participants || [];
  const featuredSpeaker =
    stageParticipants.find((p) => p.participantId === pinnedParticipantId) ||
    stageParticipants.find((p) => p.isSpeaking && !p.kickedOut) ||
    stageParticipants[0] || {
      participantId: participantIdRef.current,
      accountKey: activeAccountKey,
      displayName: activeSpeakerName,
      role: speakerIdentityMode === 'primary' ? ('host' as const) : ('relative' as const),
      micOn,
      isSpeaking: isListeningVoice,
      kickedOut: false,
    };
  const isFeaturedLocal =
    featuredSpeaker.participantId === participantIdRef.current ||
    featuredSpeaker.accountKey === activeAccountKey;

  const meetClockText = useMemo(() => {
    const d = new Date(liveClockMs);
    const hh = String(d.getHours()).padStart(2, '0');
    const mm = String(d.getMinutes()).padStart(2, '0');
    const weekdays = ['CN', 'Th 2', 'Th 3', 'Th 4', 'Th 5', 'Th 6', 'Th 7'];
    const dayName = weekdays[d.getDay()];
    const dd = String(d.getDate()).padStart(2, '0');
    const mo = String(d.getMonth() + 1).padStart(2, '0');
    return `${hh}:${mm} • ${dayName}, ${dd}/${mo}`;
  }, [liveClockMs]);

  const meetShortClock = useMemo(() => {
    const d = new Date(liveClockMs);
    return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  }, [liveClockMs]);

  const latestRoomMessage =
    activeRoom && activeRoom.messages.length > 0
      ? activeRoom.messages[activeRoom.messages.length - 1]
      : null;

  const triggerQuickReaction = (label: string) => {
    setQuickReactionToast(label);
    window.setTimeout(() => {
      setQuickReactionToast((prev) => (prev === label ? null : prev));
    }, 2400);
  };

  return (
    <div className="max-w-7xl mx-auto py-6 px-4 sm:px-6 lg:px-8 space-y-5 font-segoe">
      {/* Authentic Google Meet White Top Bar */}
      <div className="bg-white rounded-2xl border border-[#dadce0] px-4 sm:px-6 py-3.5 shadow-2xs flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          {/* Classic 4-Color Google Meet Camera Vector Mark */}
          <div className="w-9 h-9 rounded-xl bg-[#f8f9fa] border border-[#dadce0] flex items-center justify-center shrink-0">
            <svg viewBox="0 0 36 30" className="w-6 h-5" aria-hidden="true">
              <path fill="#00832d" d="M21 15l4.2 4.8L31 23V7l-5.8 3.2z" />
              <path fill="#0066da" d="M3 9v12c0 1.66 1.34 3 3 3h15v-6H9V9H3z" />
              <path fill="#e94235" d="M21 6H9L3 0v9h12v6h6V6z" transform="translate(0 3) scale(1 0.85)" opacity="0" />
              <path fill="#ffba00" d="M3 9h6v6H3z" />
              <path fill="#00ac47" d="M21 6H9v6h12v12h3c1.66 0 3-1.34 3-3V9c0-1.66-1.34-3-3-3h-3z" />
              <path fill="#ea4335" d="M9 6L3 12V9c0-1.66 1.34-3 3-3h3z" />
              <path fill="#2684fc" d="M9 15H3v6h6z" />
            </svg>
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[19px] font-normal tracking-tight text-[#5f6368]">
                <strong className="font-semibold text-[#202124]">Google</strong> Meet
              </span>
              <span className="text-xs font-semibold text-[#137333] bg-[#e6f4ea] px-2.5 py-0.5 rounded-md border border-[#ceead6]">
                English Master • Hỏi thăm &amp; Dạy Tiếng Anh
              </span>
              {isEduActive && (
                <span className="text-[11px] font-bold text-[#137333] bg-[#e6f4ea] px-2 py-0.5 rounded-md border border-[#a8dab5] flex items-center gap-1">
                  <GraduationCap className="w-3.5 h-3.5" />
                  <span>Eduction ({eduRemainingDays}/130 ngày)</span>
                </span>
              )}
            </div>
            <p className="text-xs text-[#5f6368]">
              Kết nối video, âm thanh song ngữ &amp; đọc mã phòng cho gia đình — Giao diện chuẩn Google Meet
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <span className="text-[13px] font-medium text-[#5f6368] tabular-nums hidden sm:inline">
            {meetClockText}
          </span>
          <span
            className={`px-2.5 py-1 rounded-lg text-xs font-bold tabular-nums border ${
              remainingSeconds <= 60
                ? 'bg-[#fce8e6] text-[#c5221f] border-[#fad2cf]'
                : 'bg-[#f1f3f4] text-[#202124] border-[#dadce0]'
            }`}
          >
            Còn {formatClockSeconds(remainingSeconds)} / {dailyLimitMinutes}p
          </span>
          <button
            type="button"
            onClick={handleConnectGoogleMeet}
            disabled={isConnectingGoogleMeet}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
              meetAccessToken
                ? 'bg-[#e6f4ea] hover:bg-[#ceead6] text-[#137333] border border-[#a8dab5]'
                : 'bg-[#1a73e8] hover:bg-[#1765cc] text-white shadow-2xs'
            }`}
          >
            {isConnectingGoogleMeet ? (
              <RefreshCw className="w-3.5 h-3.5 animate-spin" />
            ) : meetAccessToken ? (
              <CheckCircle2 className="w-3.5 h-3.5" />
            ) : (
              <LogIn className="w-3.5 h-3.5" />
            )}
            <span>
              {meetAccessToken ? 'Đã xác thực Google Meet ✓' : 'Kết nối Google Meet API'}
            </span>
          </button>
        </div>
      </div>

      {/* Kicked-Out / Status Alerts */}
      {kickedBanner && (
        <div className="rounded-2xl bg-[#fce8e6] border border-[#f28b82] p-4 flex flex-wrap items-center justify-between gap-3 text-[#a50e0e] shadow-2xs">
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-[#d93025] shrink-0 mt-0.5" />
            <div className="text-xs space-y-1">
              <div className="font-bold text-sm text-[#a50e0e]">
                Đã kết thúc thời lượng hôm nay ({dailyLimitMinutes} phút/ngày)
              </div>
              <p>{kickedBanner}</p>
            </div>
          </div>
          {!isEduActive && (
            <button
              type="button"
              onClick={onNavigateEducationUpgrade}
              className="px-4 py-2 rounded-lg bg-[#137333] hover:bg-[#0d652d] text-white text-xs font-bold cursor-pointer shrink-0"
            >
              Nâng Eduction (15p → 120p/ngày)
            </button>
          )}
        </div>
      )}

      {statusMsg && (
        <div className="rounded-xl bg-[#e8f0fe] border border-[#d2e3fc] px-4 py-3 text-xs font-medium text-[#174ea6] flex flex-wrap items-center justify-between gap-2">
          <span className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-[#1a73e8] shrink-0" />
            <span>{statusMsg}</span>
          </span>
          {googleMeetSpace?.meetingUri && (
            <a
              href={googleMeetSpace.meetingUri}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#1a73e8] hover:bg-[#1765cc] text-white font-semibold"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>Mở meet.google.com ({googleMeetSpace.meetingCode})</span>
            </a>
          )}
        </div>
      )}

      {/* ACTIVE CALL: Authentic #202124 Google Meet Theater + Toggleable Side Drawer */}
      {isInCall && activeRoom ? (
        <section
          aria-label="Phòng họp Google Meet trực tuyến"
          className="rounded-2xl bg-[#202124] text-white border border-[#3c4043] shadow-2xl overflow-hidden flex flex-col"
        >
          {/* Active Top Info Strip */}
          <div className="px-4 sm:px-5 py-2.5 bg-[#202124] border-b border-[#3c4043] flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex flex-wrap items-center gap-2.5 min-w-0">
              <span
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#1e8e3e]/20 text-[#81c995] border border-[#81c995]/30 font-semibold"
                title="Phòng họp có mã mời riêng & kiểm soát quỹ giờ"
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>Bảo mật Meet</span>
              </span>
              <span className="font-semibold text-[#e8eaed] truncate max-w-[260px] sm:max-w-md">
                {activeRoom.topic}
              </span>
              <code className="px-2 py-0.5 rounded bg-[#3c4043] text-[#8ab4f8] font-mono tabular-nums font-bold">
                {activeRoom.roomCode}
              </code>
              <button
                type="button"
                onClick={() => handleReadRoomCodeAloud(activeRoom.roomCode)}
                className={`px-2.5 py-1 rounded-md font-semibold flex items-center gap-1 transition-colors cursor-pointer ${
                  isReadingRoomCode
                    ? 'bg-[#8ab4f8] text-[#202124]'
                    : 'bg-[#3c4043] hover:bg-[#4d5156] text-[#e8eaed]'
                }`}
                title="Đọc to từng ký tự mã phòng cho người lớn tuổi"
              >
                <Volume2 className="w-3.5 h-3.5" />
                <span>{isReadingRoomCode ? 'Đang đọc mã...' : 'Đọc mã'}</span>
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {activeRoom.googleMeetUri && (
                <a
                  href={activeRoom.googleMeetUri}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-2.5 py-1 rounded-md bg-[#1a73e8] hover:bg-[#1765cc] text-white font-semibold flex items-center gap-1"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>meet.google.com/{activeRoom.googleMeetCode}</span>
                </a>
              )}
              <span className="px-2.5 py-1 rounded-md bg-[#2d2e31] border border-[#3c4043] font-mono tabular-nums text-[#e8eaed]">
                Gọi: {formatClockSeconds(callElapsedSeconds)} • Còn {formatClockSeconds(remainingSeconds)}
              </span>
              {inviteUrl && (
                <button
                  type="button"
                  onClick={() => handleCopyText('stage-invite', inviteUrl)}
                  className="px-2.5 py-1 rounded-md bg-[#3c4043] hover:bg-[#4d5156] text-white font-semibold flex items-center gap-1 cursor-pointer"
                >
                  {copiedKey === 'stage-invite' ? (
                    <Check className="w-3.5 h-3.5 text-[#81c995]" />
                  ) : (
                    <Copy className="w-3.5 h-3.5 text-[#8ab4f8]" />
                  )}
                  <span>{copiedKey === 'stage-invite' ? 'Đã chép link' : 'Chép link mời'}</span>
                </button>
              )}
            </div>
          </div>

          {stageNotice && (
            <div className="px-5 py-2 bg-[#2d2e31] border-b border-[#3c4043] text-xs text-[#8ab4f8] flex items-center justify-between gap-2">
              <span>{stageNotice}</span>
              <button
                type="button"
                onClick={() => setStageNotice(null)}
                className="text-[#9aa0a6] hover:text-white font-semibold cursor-pointer"
              >
                Đóng
              </button>
            </div>
          )}

          {/* Main Theater + Toggleable Google Meet Side Drawer */}
          <div className="p-3 sm:p-4 flex flex-col lg:flex-row gap-3.5">
            {/* Primary Meet Stage */}
            <div className="flex-1 min-w-0 flex flex-col gap-3">
              <div className="flex flex-col xl:flex-row gap-3">
                {/* Main Video / Presentation Viewport */}
                <div className="flex-1 min-w-0 relative rounded-xl bg-[#292a2d] border border-[#3c4043] overflow-hidden min-h-[360px] flex flex-col justify-center">
                  {quickReactionToast && (
                    <div className="absolute top-3 left-1/2 -translate-x-1/2 z-20 px-4 py-1.5 rounded-full bg-[#202124]/90 border border-[#8ab4f8]/50 text-sm font-semibold text-white shadow-lg">
                      {activeSpeakerName}: {quickReactionToast}
                    </div>
                  )}

                  {presentationMode === 'screen' ? (
                    <div className="relative w-full h-full min-h-[360px] bg-black flex items-center justify-center">
                      <video
                        ref={screenVideoRef}
                        autoPlay
                        playsInline
                        muted
                        className="w-full h-[380px] object-contain"
                      />
                      <div className="absolute top-3 left-3 px-3 py-1.5 rounded-lg bg-[#202124]/85 border border-[#8ab4f8]/40 text-xs font-semibold text-[#8ab4f8] flex items-center gap-1.5">
                        <MonitorUp className="w-4 h-4" />
                        <span>Bạn đang trình bày màn hình</span>
                      </div>
                      <button
                        type="button"
                        onClick={handleToggleScreenShare}
                        className="absolute top-3 right-3 px-3 py-1.5 rounded-lg bg-[#ea4335] hover:bg-[#d93025] text-white text-xs font-semibold cursor-pointer"
                      >
                        Dừng trình bày
                      </button>
                    </div>
                  ) : presentationMode === 'lesson_board' ? (
                    <div className="p-6 sm:p-8 min-h-[360px] flex flex-col justify-between bg-gradient-to-br from-[#1f2937] via-[#202124] to-[#172554]">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="px-3 py-1 rounded-md bg-[#8ab4f8]/15 border border-[#8ab4f8]/30 text-[#8ab4f8] text-xs font-semibold flex items-center gap-1.5">
                          <Presentation className="w-4 h-4" />
                          <span>Bảng bài giảng Tiếng Anh cho người thân</span>
                        </span>
                        <button
                          type="button"
                          onClick={() => setPresentationMode('none')}
                          className="px-3 py-1 rounded-md bg-[#3c4043] hover:bg-[#4d5156] text-xs font-semibold text-white cursor-pointer"
                        >
                          Thu gọn
                        </button>
                      </div>
                      <div className="my-5 space-y-3 text-center max-w-2xl mx-auto">
                        <div className="text-xs text-[#9aa0a6]">Chủ đề: {activeRoom.topic}</div>
                        <div className="text-2xl sm:text-3xl font-bold text-white tracking-tight">
                          &ldquo;{activeTeachGuide.textEn}&rdquo;
                        </div>
                        <div className="inline-block px-4 py-1.5 rounded-lg bg-[#fdd663]/15 border border-[#fdd663]/40 text-[#fdd663] text-sm font-bold">
                          Đọc dễ: {activeTeachGuide.phoneticVi}
                        </div>
                        <p className="text-sm text-[#e8eaed]">{activeTeachGuide.textVi}</p>
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-white/10 text-xs">
                        <span className="text-[#9aa0a6]">Người trình bày: {featuredSpeaker.displayName}</span>
                        <button
                          type="button"
                          onClick={() => speakBilingualPhrase(activeTeachGuide.textEn, 'en-US', 0.78)}
                          className="px-3.5 py-1.5 rounded-lg bg-[#8ab4f8] hover:bg-[#aecbfa] text-[#202124] font-bold cursor-pointer"
                        >
                          🔊 Phát loa câu đang chiếu
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="relative w-full min-h-[360px] flex flex-col items-center justify-center p-6">
                      {cameraOn && isFeaturedLocal ? (
                        <video
                          ref={cameraVideoRef}
                          autoPlay
                          muted
                          playsInline
                          className="w-full h-[360px] object-cover rounded-lg scale-x-[-1]"
                        />
                      ) : (
                        <div className="flex flex-col items-center space-y-3 py-6">
                          <div
                            className={`w-28 h-28 rounded-full flex items-center justify-center text-4xl font-semibold transition-all ${
                              featuredSpeaker.isSpeaking || isListeningVoice
                                ? 'bg-[#1a73e8] text-white ring-4 ring-[#8ab4f8]/60 scale-105'
                                : 'bg-[#3c4043] text-[#e8eaed] border border-[#5f6368]'
                            }`}
                          >
                            {featuredSpeaker.displayName.charAt(0).toUpperCase()}
                          </div>
                          <div className="text-center">
                            <div className="text-lg font-semibold text-white">
                              {featuredSpeaker.displayName}
                            </div>
                            <div className="text-xs text-[#9aa0a6]">
                              {featuredSpeaker.role === 'host' ? 'Chủ phòng • Đang hiển thị chính' : 'Người thân đang tham gia'}
                            </div>
                          </div>
                        </div>
                      )}

                      {/* Bottom-left Meet Name Tag */}
                      <div className="absolute bottom-3 left-3 px-3 py-1 rounded-md bg-[#202124]/80 text-xs font-medium text-white flex items-center gap-2">
                        {!micOn ? (
                          <MicOff className="w-3.5 h-3.5 text-[#f28b82]" />
                        ) : (
                          <span className="w-2 h-2 rounded-full bg-[#81c995] animate-pulse" />
                        )}
                        <span>{featuredSpeaker.displayName}</span>
                      </div>
                    </div>
                  )}

                  {/* Live Bilingual Closed Captions (CC) Bar */}
                  {captionsEnabled && (liveTranscript || latestRoomMessage) && (
                    <div className="bg-[#17181b]/95 border-t border-[#3c4043] px-4 py-2.5 text-xs space-y-0.5">
                      <div className="flex items-center justify-between text-[11px] text-[#8ab4f8] font-semibold">
                        <span>
                          CC • Phụ đề trực tiếp ({liveTranscript ? activeSpeakerName : latestRoomMessage?.senderName})
                        </span>
                        {latestRoomMessage?.textEn && !liveTranscript && (
                          <button
                            type="button"
                            onClick={() => speakBilingualPhrase(latestRoomMessage.textEn!, 'en-US', 0.9)}
                            className="text-[#81c995] hover:underline cursor-pointer"
                          >
                            Nghe lại câu này
                          </button>
                        )}
                      </div>
                      {liveTranscript ? (
                        <p className="text-sm text-white font-medium">&ldquo;{liveTranscript}&rdquo;</p>
                      ) : latestRoomMessage ? (
                        <div className="space-y-0.5">
                          {latestRoomMessage.textEn && (
                            <p className="text-sm text-white font-semibold">{latestRoomMessage.textEn}</p>
                          )}
                          {latestRoomMessage.phoneticVi && (
                            <p className="text-xs text-[#fdd663] font-medium">
                              Đọc dễ: {latestRoomMessage.phoneticVi}
                            </p>
                          )}
                          <p className="text-xs text-[#bdc1c6]">{latestRoomMessage.textVi}</p>
                        </div>
                      ) : null}
                    </div>
                  )}
                </div>

                {/* Participant Thumbnails Strip */}
                <div className="xl:w-56 flex xl:flex-col gap-2 overflow-x-auto xl:overflow-y-auto xl:max-h-[420px]">
                  {stageParticipants.map((p) => {
                    const isPinned = featuredSpeaker.participantId === p.participantId;
                    return (
                      <button
                        key={p.participantId}
                        type="button"
                        onClick={() => setPinnedParticipantId(p.participantId)}
                        className={`min-w-[160px] xl:min-w-0 p-3 rounded-xl border text-left transition-all flex items-center justify-between gap-2 cursor-pointer ${
                          p.kickedOut
                            ? 'bg-[#3c1e1e] border-[#f28b82]/60 text-[#f28b82]'
                            : isPinned
                            ? 'bg-[#303134] border-[#8ab4f8]'
                            : 'bg-[#292a2d] border-[#3c4043] hover:border-[#5f6368]'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className="w-9 h-9 rounded-full bg-[#1a73e8] text-white text-sm font-semibold flex items-center justify-center shrink-0">
                            {p.displayName.charAt(0).toUpperCase()}
                          </div>
                          <div className="min-w-0">
                            <div className="text-xs font-semibold text-white truncate">{p.displayName}</div>
                            <div className="text-[11px] text-[#9aa0a6]">
                              {p.role === 'host' ? 'Chủ phòng' : 'Người thân'}
                              {isPinned ? ' • Ghim' : ''}
                            </div>
                          </div>
                        </div>
                        {p.kickedOut ? (
                          <span className="text-[10px] font-bold text-[#f28b82]">Hết giờ</span>
                        ) : p.micOn ? (
                          <Mic className="w-3.5 h-3.5 text-[#81c995] shrink-0" />
                        ) : (
                          <MicOff className="w-3.5 h-3.5 text-[#f28b82] shrink-0" />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Toggleable Authentic White Google Meet Side Drawer */}
            {activeDrawerTab && (
              <aside className="w-full lg:w-[360px] bg-white text-[#202124] rounded-xl border border-[#dadce0] flex flex-col max-h-[490px] overflow-hidden shrink-0">
                <div className="px-3.5 py-2.5 border-b border-[#e8eaed] flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1">
                    {[
                      { id: 'chat' as const, label: 'Tin nhắn' },
                      { id: 'people' as const, label: `Mọi người (${stageParticipants.length})` },
                      { id: 'teach' as const, label: 'Bài giảng' },
                    ].map((tab) => (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setActiveDrawerTab(tab.id)}
                        className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                          activeDrawerTab === tab.id
                            ? 'bg-[#e8f0fe] text-[#1a73e8]'
                            : 'text-[#5f6368] hover:bg-[#f1f3f4]'
                        }`}
                      >
                        {tab.label}
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveDrawerTab(null)}
                    className="p-1 rounded-full hover:bg-[#f1f3f4] text-[#5f6368] cursor-pointer"
                    aria-label="Đóng bảng bên"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="flex-1 overflow-y-auto p-3.5 space-y-3 text-xs">
                  {activeDrawerTab === 'people' && (
                    <div className="space-y-3">
                      <div className="flex items-center gap-2">
                        {inviteUrl && (
                          <button
                            type="button"
                            onClick={() => handleCopyText('drawer-invite', inviteUrl)}
                            className="flex-1 py-2 px-3 rounded-lg bg-[#e8f0fe] hover:bg-[#d2e3fc] text-[#1967d2] font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                          >
                            <UserPlus className="w-3.5 h-3.5" />
                            <span>{copiedKey === 'drawer-invite' ? 'Đã chép Link!' : 'Copy link mời'}</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={handleSimulateRelativeJoinAndReply}
                          className="py-2 px-3 rounded-lg bg-[#137333] hover:bg-[#0d652d] text-white font-semibold cursor-pointer"
                        >
                          + Người thân vào
                        </button>
                      </div>

                      <div className="space-y-2">
                        {stageParticipants.map((p) => (
                          <div
                            key={p.participantId}
                            className="p-2.5 rounded-lg border border-[#e8eaed] bg-[#f8f9fa] flex items-center justify-between gap-2"
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <div className="w-8 h-8 rounded-full bg-[#1a73e8] text-white font-semibold flex items-center justify-center shrink-0">
                                {p.displayName.charAt(0).toUpperCase()}
                              </div>
                              <div className="min-w-0">
                                <div className="font-semibold text-[#202124] truncate">{p.displayName}</div>
                                <div className="text-[11px] text-[#5f6368]">
                                  {p.role === 'host' ? 'Người tổ chức' : 'Người thân'}
                                </div>
                              </div>
                            </div>
                            <span
                              className={`text-[11px] font-semibold ${
                                p.kickedOut ? 'text-[#d93025]' : p.micOn ? 'text-[#137333]' : 'text-[#5f6368]'
                              }`}
                            >
                              {p.kickedOut ? 'Hết giờ' : p.micOn ? 'Mic bật' : 'Mic tắt'}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {activeDrawerTab === 'chat' && (
                    <div className="flex flex-col h-full justify-between gap-3">
                      <div className="space-y-2 max-h-[250px] overflow-y-auto pr-1">
                        {(activeRoom.messages || []).length === 0 ? (
                          <p className="text-center text-[#5f6368] py-6">
                            Chưa có tin nhắn. Chọn mẫu hỏi thăm bên dưới hoặc bấm Mic để nói trực tiếp.
                          </p>
                        ) : (
                          activeRoom.messages.map((msg) => (
                            <div
                              key={msg.id}
                              className={`p-2.5 rounded-xl border space-y-1 ${
                                msg.senderRole === 'relative'
                                  ? 'bg-[#e6f4ea] border-[#ceead6]'
                                  : msg.senderRole === 'system'
                                  ? 'bg-[#f8f9fa] border-[#e8eaed]'
                                  : 'bg-[#e8f0fe] border-[#d2e3fc]'
                              }`}
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="font-bold text-[#202124]">{msg.senderName}</span>
                                {msg.textEn && (
                                  <button
                                    type="button"
                                    onClick={() => speakBilingualPhrase(msg.textEn!, 'en-US', 0.92)}
                                    className="text-[10px] font-semibold text-[#1a73e8] hover:underline cursor-pointer"
                                  >
                                    🔊 Nghe lại
                                  </button>
                                )}
                              </div>
                              {msg.textEn && <div className="font-semibold text-[#174ea6]">{msg.textEn}</div>}
                              {msg.phoneticVi && (
                                <div className="text-[11px] text-[#b06000] font-medium">
                                  Đọc dễ: {msg.phoneticVi}
                                </div>
                              )}
                              <div className="text-[#3c4043]">{msg.textVi}</div>
                            </div>
                          ))
                        )}
                      </div>

                      <div className="space-y-2 border-t border-[#e8eaed] pt-2.5">
                        <div className="flex items-center gap-1.5">
                          <select
                            value={voiceLang}
                            onChange={(e) => setVoiceLang(e.target.value as 'vi-VN' | 'en-US')}
                            className="px-2 py-1.5 rounded-lg border border-[#dadce0] text-[11px] font-medium text-[#202124] bg-white"
                          >
                            <option value="vi-VN">Nói Việt</option>
                            <option value="en-US">Nói Anh</option>
                          </select>
                          <form
                            onSubmit={(e) => {
                              e.preventDefault();
                              if (!customMessageInput.trim()) return;
                              const txt = customMessageInput.trim();
                              setCustomMessageInput('');
                              void postRoomMessage({ kind: 'greeting', textVi: txt });
                            }}
                            className="flex-1 flex gap-1.5"
                          >
                            <input
                              type="text"
                              value={customMessageInput}
                              onChange={(e) => setCustomMessageInput(e.target.value)}
                              placeholder="Gửi lời hỏi thăm..."
                              className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg border border-[#dadce0] text-xs text-[#202124]"
                            />
                            <button
                              type="submit"
                              className="px-2.5 py-1.5 rounded-lg bg-[#1a73e8] hover:bg-[#1765cc] text-white cursor-pointer"
                              aria-label="Gửi tin nhắn"
                            >
                              <Send className="w-3.5 h-3.5" />
                            </button>
                          </form>
                        </div>
                        <div className="flex flex-wrap gap-1">
                          {FAMILY_CHECKIN_TEMPLATES.map((tpl) => (
                            <button
                              key={tpl.id}
                              type="button"
                              onClick={() =>
                                postRoomMessage({
                                  kind: 'greeting',
                                  textVi: tpl.textVi,
                                  textEn: tpl.textEn,
                                  phoneticVi: tpl.phoneticVi,
                                })
                              }
                              className="px-2 py-1 rounded-md bg-[#f1f3f4] hover:bg-[#e8f0fe] text-[11px] font-medium text-[#3c4043] hover:text-[#1a73e8] cursor-pointer truncate max-w-full"
                            >
                              {tpl.title}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                  )}

                  {activeDrawerTab === 'teach' && (
                    <div className="space-y-3">
                      {!isEduActive ? (
                        <div className="p-3.5 rounded-xl bg-[#f8f9fa] border border-[#dadce0] space-y-2.5">
                          <div className="font-bold text-[#202124] flex items-center gap-1.5">
                            <Lock className="w-4 h-4 text-[#b06000]" />
                            <span>Cần Eduction hoặc Pro</span>
                          </div>
                          <p className="text-[#5f6368] leading-relaxed">
                            Nâng cấp Eduction (240.000đ/130 ngày) hoặc Pro để mở trợ lý soạn bài dạy Tiếng Anh dễ hiểu cho bố mẹ, ông bà (kèm phát âm bồi Tiếng Việt) và tăng giới hạn lên 120 phút/ngày.
                          </p>
                          <button
                            type="button"
                            onClick={onNavigateEducationUpgrade}
                            className="w-full py-2 px-3 rounded-lg bg-[#137333] hover:bg-[#0d652d] text-white font-semibold cursor-pointer"
                          >
                            Mở khóa Eduction / Pro
                          </button>
                        </div>
                      ) : (
                        <>
                          <form onSubmit={handleGenerateAiTeachGuide} className="space-y-2">
                            <input
                              type="text"
                              value={teachTopicInput}
                              onChange={(e) => setTeachTopicInput(e.target.value)}
                              placeholder="Chủ đề dạy (VD: Hỏi đường, Chào buổi sáng)..."
                              className="w-full px-2.5 py-2 rounded-lg border border-[#dadce0] text-xs"
                            />
                            <div className="flex gap-1.5">
                              <select
                                value={learnerRelation}
                                onChange={(e) => setLearnerRelation(e.target.value)}
                                className="flex-1 px-2 py-1.5 rounded-lg border border-[#dadce0] text-xs bg-white"
                              >
                                <option value="Bố mẹ / Ông bà">Bố mẹ / Ông bà</option>
                                <option value="Em nhỏ">Em nhỏ</option>
                                <option value="Cô chú / Người thân">Cô chú / Người thân</option>
                              </select>
                              <button
                                type="submit"
                                disabled={isLoadingTeachGuide}
                                className="px-3 py-1.5 rounded-lg bg-[#1a73e8] hover:bg-[#1765cc] text-white font-semibold cursor-pointer"
                              >
                                {isLoadingTeachGuide ? 'Đang soạn...' : 'Soạn bài'}
                              </button>
                            </div>
                          </form>
                          <div className="p-3 rounded-xl bg-[#e8f0fe] border border-[#d2e3fc] space-y-2">
                            <div className="font-bold text-[#174ea6]">{activeTeachGuide.textEn}</div>
                            <div className="text-[#b06000] font-semibold">
                              Đọc dễ: {activeTeachGuide.phoneticVi}
                            </div>
                            <div className="text-[#202124]">{activeTeachGuide.textVi}</div>
                            <div className="flex flex-wrap gap-1.5 pt-1">
                              <button
                                type="button"
                                onClick={() => speakBilingualPhrase(activeTeachGuide.textEn, 'en-US', 0.72)}
                                className="px-2 py-1 rounded bg-white border border-[#dadce0] font-semibold cursor-pointer"
                              >
                                🐢 Chậm
                              </button>
                              <button
                                type="button"
                                onClick={() => speakBilingualPhrase(activeTeachGuide.textEn, 'en-US', 0.98)}
                                className="px-2 py-1 rounded bg-[#1a73e8] text-white font-semibold cursor-pointer"
                              >
                                🔊 Chuẩn
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setPresentationMode('lesson_board');
                                  void postRoomMessage({
                                    kind: 'english_lesson',
                                    textEn: activeTeachGuide.textEn,
                                    phoneticVi: activeTeachGuide.phoneticVi,
                                    textVi: `${activeTeachGuide.textVi} — ${activeTeachGuide.stepByStepVi}`,
                                  });
                                }}
                                className="px-2 py-1 rounded bg-[#137333] text-white font-semibold cursor-pointer"
                              >
                                Chiếu lên bảng
                              </button>
                            </div>
                          </div>
                        </>
                      )}
                    </div>
                  )}
                </div>
              </aside>
            )}
          </div>

          {/* Authentic Bottom Google Meet Control Bar */}
          <div className="px-4 sm:px-6 py-3 bg-[#202124] border-t border-[#3c4043] flex flex-wrap items-center justify-between gap-3">
            {/* Left Info */}
            <div className="hidden md:flex items-center gap-2 text-[13px] font-medium text-[#e8eaed] tabular-nums">
              <span>{meetShortClock}</span>
              <span className="text-[#5f6368]">|</span>
              <span className="font-mono">{activeRoom.roomCode}</span>
            </div>

            {/* Center Circular Meet Buttons */}
            <div className="flex flex-wrap items-center justify-center gap-2.5 mx-auto">
              <button
                type="button"
                onClick={() => setMicOn((prev) => !prev)}
                className={`w-11 h-11 rounded-full flex items-center justify-center transition-colors cursor-pointer ${
                  micOn
                    ? 'bg-[#3c4043] hover:bg-[#4d5156] text-white'
                    : 'bg-[#ea4335] hover:bg-[#d93025] text-white'
                }`}
                title={micOn ? 'Tắt micro' : 'Bật micro'}
                aria-label={micOn ? 'Tắt micro' : 'Bật micro'}
              >
                {micOn ? <Mic className="w-5 h-5" /> : <MicOff className="w-5 h-5" />}
              </button>

              <button
                type="button"
                onClick={handleToggleCamera}
                className={`w-11 h-11 rounded-full flex items-center justify-center transition-colors cursor-pointer ${
                  cameraOn
                    ? 'bg-[#8ab4f8] text-[#202124]'
                    : 'bg-[#3c4043] hover:bg-[#4d5156] text-white'
                }`}
                title={cameraOn ? 'Tắt camera' : 'Bật camera'}
                aria-label={cameraOn ? 'Tắt camera' : 'Bật camera'}
              >
                {cameraOn ? <Video className="w-5 h-5" /> : <VideoOff className="w-5 h-5" />}
              </button>

              <button
                type="button"
                onClick={handleToggleSpeechMic}
                className={`h-11 px-3.5 rounded-full flex items-center gap-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                  isListeningVoice
                    ? 'bg-[#1a73e8] text-white ring-2 ring-[#8ab4f8] animate-pulse'
                    : 'bg-[#3c4043] hover:bg-[#4d5156] text-[#e8eaed]'
                }`}
                title="Thu âm giọng nói thành phụ đề & gửi vào phòng"
              >
                <Radio className="w-4 h-4" />
                <span>{isListeningVoice ? 'Đang nghe...' : 'Nói Mic'}</span>
              </button>

              <button
                type="button"
                onClick={() => setCaptionsEnabled((prev) => !prev)}
                className={`w-11 h-11 rounded-full flex items-center justify-center transition-colors cursor-pointer ${
                  captionsEnabled
                    ? 'bg-[#8ab4f8] text-[#202124]'
                    : 'bg-[#3c4043] hover:bg-[#4d5156] text-white'
                }`}
                title={captionsEnabled ? 'Tắt phụ đề CC' : 'Bật phụ đề CC'}
                aria-label="Phụ đề CC"
              >
                <span className="text-[11px] font-black tracking-tight">CC</span>
              </button>

              <button
                type="button"
                onClick={() => triggerQuickReaction('✋ Giơ tay')}
                className="w-11 h-11 rounded-full bg-[#3c4043] hover:bg-[#4d5156] text-white flex items-center justify-center cursor-pointer"
                title="Giơ tay phát biểu"
                aria-label="Giơ tay"
              >
                <Hand className="w-5 h-5" />
              </button>

              <button
                type="button"
                onClick={handleToggleScreenShare}
                className={`w-11 h-11 rounded-full flex items-center justify-center transition-colors cursor-pointer ${
                  presentationMode === 'screen'
                    ? 'bg-[#8ab4f8] text-[#202124]'
                    : 'bg-[#3c4043] hover:bg-[#4d5156] text-white'
                }`}
                title="Trình bày màn hình"
                aria-label="Trình bày màn hình"
              >
                {presentationMode === 'screen' ? (
                  <MonitorOff className="w-5 h-5" />
                ) : (
                  <MonitorUp className="w-5 h-5" />
                )}
              </button>

              <button
                type="button"
                onClick={() =>
                  setPresentationMode((prev) => (prev === 'lesson_board' ? 'none' : 'lesson_board'))
                }
                className={`w-11 h-11 rounded-full flex items-center justify-center transition-colors cursor-pointer ${
                  presentationMode === 'lesson_board'
                    ? 'bg-[#8ab4f8] text-[#202124]'
                    : 'bg-[#3c4043] hover:bg-[#4d5156] text-white'
                }`}
                title="Trình bày bảng bài giảng Tiếng Anh"
                aria-label="Bảng bài giảng"
              >
                <Presentation className="w-5 h-5" />
              </button>

              <button
                type="button"
                onClick={handleHangUp}
                className="h-11 px-5 rounded-full bg-[#ea4335] hover:bg-[#d93025] text-white font-semibold text-xs flex items-center gap-1.5 cursor-pointer"
                title="Rời cuộc gọi"
                aria-label="Rời cuộc gọi"
              >
                <PhoneOff className="w-4 h-4" />
                <span className="hidden sm:inline">Rời phòng</span>
              </button>
            </div>

            {/* Right Drawer Toggles */}
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setActiveDrawerTab((prev) => (prev === 'people' ? null : 'people'))}
                className={`w-10 h-10 rounded-full flex items-center justify-center cursor-pointer relative ${
                  activeDrawerTab === 'people'
                    ? 'bg-[#8ab4f8] text-[#202124]'
                    : 'hover:bg-[#3c4043] text-[#e8eaed]'
                }`}
                title="Người tham gia"
              >
                <Users className="w-4 h-4" />
                <span className="absolute -top-0.5 -right-0.5 w-4 h-4 rounded-full bg-[#1a73e8] text-white text-[10px] font-bold flex items-center justify-center">
                  {stageParticipants.length}
                </span>
              </button>
              <button
                type="button"
                onClick={() => setActiveDrawerTab((prev) => (prev === 'chat' ? null : 'chat'))}
                className={`w-10 h-10 rounded-full flex items-center justify-center cursor-pointer ${
                  activeDrawerTab === 'chat'
                    ? 'bg-[#8ab4f8] text-[#202124]'
                    : 'hover:bg-[#3c4043] text-[#e8eaed]'
                }`}
                title="Tin nhắn trong cuộc gọi"
              >
                <MessageSquare className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setActiveDrawerTab((prev) => (prev === 'teach' ? null : 'teach'))}
                className={`w-10 h-10 rounded-full flex items-center justify-center cursor-pointer ${
                  activeDrawerTab === 'teach'
                    ? 'bg-[#8ab4f8] text-[#202124]'
                    : 'hover:bg-[#3c4043] text-[#e8eaed]'
                }`}
                title="Bài giảng Tiếng Anh người thân"
              >
                <GraduationCap className="w-4 h-4" />
              </button>
            </div>
          </div>
        </section>
      ) : (
        /* PRE-CALL GOOGLE MEET LANDING & HARDWARE PREVIEW */
        <div className="bg-white rounded-3xl border border-[#dadce0] p-6 sm:p-8 shadow-xs grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left Column: Meet Actions, Speaker Account & Trust Assurances */}
          <div className="lg:col-span-6 space-y-6">
            <div className="space-y-2.5">
              <h1 className="text-2xl sm:text-[34px] font-normal text-[#202124] leading-[1.2] tracking-tight">
                Cuộc gọi video &amp; hỏi thăm người thân <span className="font-semibold text-[#1a73e8]">đáng tin cậy</span>
              </h1>
              <p className="text-sm text-[#5f6368] leading-relaxed">
                Kết nối trực tiếp với ông bà, bố mẹ hoặc người thân ngay trên trình duyệt — có đọc to từng ký tự mã phòng, phụ đề song ngữ cỡ lớn và kiểm tra Camera/Mic trước khi gọi.
              </p>
            </div>

            {/* Google Meet Action Row: New Meeting + Enter Code */}
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  disabled={remainingSeconds <= 0}
                  onClick={handleStartCallRoom}
                  className={`px-5 py-3 rounded-lg font-semibold text-sm flex items-center gap-2 shadow-2xs transition-colors cursor-pointer ${
                    remainingSeconds <= 0
                      ? 'bg-slate-300 text-slate-600 cursor-not-allowed'
                      : 'bg-[#1a73e8] hover:bg-[#1765cc] text-white'
                  }`}
                >
                  <Video className="w-4 h-4" />
                  <span>
                    {remainingSeconds <= 0
                      ? 'Hết quỹ hôm nay — Nâng Eduction'
                      : `Cuộc họp mới (${dailyLimitMinutes}p/ngày)`}
                  </span>
                </button>

                <div className="flex-1 min-w-[240px] flex items-center gap-2">
                  <div className="relative flex-1">
                    <Keyboard className="w-4 h-4 text-[#5f6368] absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={joinCodeInput}
                      onChange={(e) => setJoinCodeInput(e.target.value.toUpperCase())}
                      placeholder="Nhập mã phòng (VD: MEET-4821)"
                      className="w-full pl-9 pr-3 py-2.5 rounded-lg border border-[#747775] focus:border-[#1a73e8] focus:ring-2 focus:ring-[#1a73e8]/20 text-sm font-mono uppercase text-[#202124] outline-none"
                    />
                  </div>
                  {joinCodeInput.trim() && (
                    <button
                      type="button"
                      onClick={() => handleReadRoomCodeAloud(joinCodeInput)}
                      className="px-3 py-2.5 rounded-lg bg-[#e8f0fe] hover:bg-[#d2e3fc] text-[#1967d2] text-xs font-semibold flex items-center gap-1 cursor-pointer"
                      title="Đọc to mã phòng đang nhập"
                    >
                      <Volume2 className="w-4 h-4" />
                      <span>Đọc</span>
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={!joinCodeInput.trim()}
                    onClick={() => handleJoinRoom()}
                    className={`px-4 py-2.5 rounded-lg text-sm font-semibold transition-colors ${
                      joinCodeInput.trim()
                        ? 'text-[#1a73e8] hover:bg-[#e8f0fe] cursor-pointer'
                        : 'text-[#9aa0a6] cursor-not-allowed'
                    }`}
                  >
                    Tham gia
                  </button>
                </div>
              </div>

              {/* Topic & Mode Selector */}
              <div className="p-4 rounded-2xl bg-[#f8f9fa] border border-[#e8eaed] space-y-3">
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => setMeetMode('hoi_tham')}
                    className={`flex-1 py-2 px-3 rounded-lg text-xs font-semibold border cursor-pointer ${
                      meetMode === 'hoi_tham'
                        ? 'bg-[#e8f0fe] text-[#1967d2] border-[#1a73e8]'
                        : 'bg-white text-[#5f6368] border-[#dadce0]'
                    }`}
                  >
                    Hỏi thăm người thân
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (!isEduActive) {
                        setStatusMsg(
                          'Chế độ "Dạy người thân Tiếng Anh" yêu cầu Tài khoản Eduction (hoặc Tài khoản Pro).'
                        );
                        return;
                      }
                      setMeetMode('day_tieng_anh');
                    }}
                    className={`flex-1 py-2 px-3 rounded-lg text-xs font-semibold border flex items-center justify-center gap-1.5 cursor-pointer ${
                      !isEduActive
                        ? 'bg-[#f1f3f4] text-[#5f6368] border-[#dadce0]'
                        : meetMode === 'day_tieng_anh'
                        ? 'bg-[#e6f4ea] text-[#137333] border-[#137333]'
                        : 'bg-white text-[#5f6368] border-[#dadce0]'
                    }`}
                  >
                    {!isEduActive && <Lock className="w-3.5 h-3.5 text-[#b06000]" />}
                    <span>Dạy người thân Tiếng Anh</span>
                  </button>
                </div>
                <input
                  type="text"
                  value={roomTopic}
                  onChange={(e) => setRoomTopic(e.target.value)}
                  placeholder="Chủ đề cuộc gọi..."
                  className="w-full px-3 py-2 rounded-lg border border-[#dadce0] bg-white text-xs font-medium text-[#202124]"
                />
                {/* Separate Account Switcher */}
                <div className="space-y-2 pt-1">
                  <div className="flex items-center justify-between text-[11px] font-semibold text-[#5f6368]">
                    <span>Người đang dùng thiết bị (quỹ giờ độc lập):</span>
                    <span>{activeSpeakerName}</span>
                  </div>
                  <div className="grid grid-cols-3 gap-2 text-[11px]">
                    {[
                      { id: 'primary' as const, label: profile.name || 'ADMIN', sub: isEduActive ? '120p Edu' : '15p/ngày' },
                      { id: 'relative_1' as const, label: 'Bố / Mẹ', sub: '15p riêng' },
                      { id: 'relative_2' as const, label: 'Người thân 2', sub: '15p riêng' },
                    ].map((acc) => (
                      <button
                        key={acc.id}
                        type="button"
                        onClick={() => setSpeakerIdentityMode(acc.id)}
                        className={`p-2 rounded-lg border text-left cursor-pointer transition-colors ${
                          speakerIdentityMode === acc.id
                            ? 'border-[#1a73e8] bg-[#e8f0fe] text-[#174ea6] font-bold'
                            : 'border-[#dadce0] bg-white text-[#3c4043] hover:bg-[#f1f3f4]'
                        }`}
                      >
                        <div className="truncate">{acc.label}</div>
                        <div className="text-[10px] text-[#5f6368]">{acc.sub}</div>
                      </button>
                    ))}
                  </div>
                  <input
                    type="text"
                    value={customSpeakerName}
                    onChange={(e) => setCustomSpeakerName(e.target.value)}
                    placeholder="Hoặc nhập tên người nói (VD: Bà Ngoại, Chú Ba)..."
                    className="w-full px-3 py-1.5 rounded-lg border border-[#dadce0] bg-white text-xs text-[#202124]"
                  />
                </div>
              </div>
            </div>

            {/* 3-Point Transparency & Trust Assurances */}
            <div className="border-t border-[#e8eaed] pt-4 space-y-2.5">
              <div className="text-xs font-bold text-[#202124] flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-[#137333]" />
                <span>Cam kết an toàn &amp; minh bạch cho gia đình</span>
              </div>
              <ul className="space-y-2 text-xs text-[#5f6368]">
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-[#1a73e8] shrink-0 mt-0.5" />
                  <span>
                    <strong className="text-[#202124]">Kết nối Google Workspace chính chủ:</strong> Có thể cấp quyền OAuth tạo link <code className="text-[#1a73e8]">meet.google.com</code> thật hoặc họp ngay tại phòng riêng an toàn.
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-[#1a73e8] shrink-0 mt-0.5" />
                  <span>
                    <strong className="text-[#202124]">Thân thiện cho người lớn tuổi:</strong> Có nút đọc to từng chữ mã phòng và phụ đề song ngữ Việt–Anh cỡ lớn ngay dưới video.
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-[#1a73e8] shrink-0 mt-0.5" />
                  <span>
                    <strong className="text-[#202124]">Chủ động thiết bị &amp; quỹ giờ:</strong> Tự kiểm tra Camera/Mic trước khi gọi; minh bạch hạn mức {DEFAULT_MEET_LIMIT_MINUTES}p/ngày (hoặc {EDUCATION_MEET_LIMIT_MINUTES}p/ngày với Eduction).
                  </span>
                </li>
              </ul>
            </div>
          </div>

          {/* Right Column: Authentic Meet Hardware Camera/Mic Preview + Quota Meter */}
          <div className="lg:col-span-6 space-y-4">
            <div className="relative rounded-2xl bg-[#202124] border border-[#3c4043] overflow-hidden aspect-video flex flex-col items-center justify-center shadow-lg">
              {cameraOn ? (
                <video
                  ref={cameraVideoRef}
                  autoPlay
                  muted
                  playsInline
                  className="w-full h-full object-cover scale-x-[-1]"
                />
              ) : (
                <div className="flex flex-col items-center justify-center text-center px-6 space-y-3">
                  <div className="w-20 h-20 rounded-full bg-[#1a73e8] text-white text-3xl font-semibold flex items-center justify-center shadow-md">
                    {activeSpeakerName.charAt(0).toUpperCase()}
                  </div>
                  <div className="space-y-1">
                    <div className="text-sm font-semibold text-white">{activeSpeakerName}</div>
                    <div className="text-xs text-[#9aa0a6]">
                      Camera đang tắt • Bấm nút bên dưới để thử hình ảnh &amp; micro trước khi gọi
                    </div>
                  </div>
                </div>
              )}

              {/* Top-left Hardware Readiness Tag */}
              <div className="absolute top-3 left-3 px-2.5 py-1 rounded-lg bg-[#202124]/80 text-[11px] font-medium text-[#e8eaed] flex items-center gap-2">
                <span className={`w-2 h-2 rounded-full ${micOn ? 'bg-[#81c995]' : 'bg-[#f28b82]'}`} />
                <span>{micOn ? 'Mic sẵn sàng' : 'Mic đang tắt'}</span>
                <span className="text-[#5f6368]">•</span>
                <span>{cameraOn ? 'Cam đang bật' : 'Cam tắt'}</span>
              </div>

              {/* Bottom-center Hardware Test Controls */}
              <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setMicOn((prev) => !prev)}
                  className={`w-11 h-11 rounded-full flex items-center justify-center border transition-colors cursor-pointer ${
                    micOn
                      ? 'bg-[#202124]/80 hover:bg-[#3c4043] border-white/25 text-white'
                      : 'bg-[#ea4335] border-[#ea4335] text-white'
                  }`}
                  title={micOn ? 'Thử tắt mic' : 'Thử bật mic'}
                >
                  {micOn ? <Mic className="w-5 h-5" /> : <MicOff className="w-5 h-5" />}
                </button>
                <button
                  type="button"
                  onClick={handleToggleCamera}
                  className={`w-11 h-11 rounded-full flex items-center justify-center border transition-colors cursor-pointer ${
                    cameraOn
                      ? 'bg-[#8ab4f8] border-[#8ab4f8] text-[#202124]'
                      : 'bg-[#202124]/80 hover:bg-[#3c4043] border-white/25 text-white'
                  }`}
                  title={cameraOn ? 'Tắt thử Camera' : 'Bật thử Camera'}
                >
                  {cameraOn ? <Video className="w-5 h-5" /> : <VideoOff className="w-5 h-5" />}
                </button>
              </div>
            </div>

            {/* Daily Quota Meter */}
            <div className="rounded-2xl bg-[#f8f9fa] border border-[#dadce0] p-4 space-y-2.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-[#202124]">
                  Quỹ gọi hôm nay ({activeSpeakerName})
                </span>
                <span className="font-mono tabular-nums font-bold text-[#1a73e8]">
                  Đã dùng {formatClockSeconds(usedSecondsToday)} / {dailyLimitMinutes} phút
                </span>
              </div>
              <div className="w-full h-2 rounded-full bg-[#e8eaed] overflow-hidden">
                <div
                  className={`h-full transition-all duration-500 ${
                    remainingSeconds <= 60
                      ? 'bg-[#ea4335]'
                      : isEduActive
                      ? 'bg-[#1e8e3e]'
                      : 'bg-[#1a73e8]'
                  }`}
                  style={{ width: `${Math.max(4, 100 - usagePercent)}%` }}
                />
              </div>
              {!isEduActive && (
                <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs">
                  <span className="text-[#5f6368]">
                    Nâng Eduction ({EDUCATION_PRICE_VND.toLocaleString('vi-VN')}đ/{EDUCATION_SEMESTER_DAYS} ngày) để mở khóa dạy Tiếng Anh + 120 phút/ngày.
                  </span>
                  <button
                    type="button"
                    onClick={onNavigateEducationUpgrade}
                    className="px-3 py-1.5 rounded-lg bg-[#137333] hover:bg-[#0d652d] text-white font-semibold flex items-center gap-1 cursor-pointer shrink-0"
                  >
                    <Crown className="w-3.5 h-3.5 text-[#fdd663]" />
                    <span>Mở Eduction</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Always-accessible Family Bilingual Check-In & Eduction Relative English Section */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-6 bg-white rounded-2xl border border-[#dadce0] p-5 shadow-2xs space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-[#202124] flex items-center gap-2">
              <HeartHandshake className="w-4 h-4 text-[#d93025]" />
              <span>Mẫu câu hỏi thăm người thân (Nghe &amp; Nói Song Ngữ)</span>
            </h2>
            <span className="text-[11px] text-[#5f6368]">Bấm để phát loa &amp; gửi</span>
          </div>
          <div className="space-y-2.5">
            {FAMILY_CHECKIN_TEMPLATES.map((tpl) => (
              <button
                key={tpl.id}
                type="button"
                onClick={() =>
                  postRoomMessage({
                    kind: 'greeting',
                    textVi: tpl.textVi,
                    textEn: tpl.textEn,
                    phoneticVi: tpl.phoneticVi,
                  })
                }
                className="w-full text-left p-3 rounded-xl bg-[#f8f9fa] hover:bg-[#e8f0fe] border border-[#e8eaed] hover:border-[#d2e3fc] transition-colors space-y-1 cursor-pointer"
              >
                <div className="font-bold text-xs text-[#202124] flex items-center justify-between">
                  <span>{tpl.title}</span>
                  <Volume2 className="w-3.5 h-3.5 text-[#1a73e8]" />
                </div>
                <div className="text-xs font-semibold text-[#174ea6]">{tpl.textEn}</div>
                <div className="text-[11px] text-[#b06000] font-medium">
                  Đọc bồi: {tpl.phoneticVi}
                </div>
                <div className="text-[11px] text-[#5f6368]">{tpl.textVi}</div>
              </button>
            ))}
          </div>
        </div>

        <div className="lg:col-span-6 bg-white rounded-2xl border border-[#dadce0] p-5 shadow-2xs space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-[#202124] flex items-center gap-2">
              <GraduationCap className="w-4 h-4 text-[#137333]" />
              <span>Dạy người thân hiểu Tiếng Anh (Eduction / Pro)</span>
            </h2>
            {isEduActive ? (
              <span className="px-2.5 py-0.5 rounded-md bg-[#e6f4ea] text-[#137333] text-[11px] font-bold">
                Đã mở khóa • 120p/ngày
              </span>
            ) : (
              <span className="px-2.5 py-0.5 rounded-md bg-[#fef7e0] text-[#b06000] border border-[#fdd663] text-[11px] font-bold flex items-center gap-1">
                <Lock className="w-3 h-3" />
                <span>Yêu cầu Eduction</span>
              </span>
            )}
          </div>

          {!isEduActive ? (
            <div className="p-4 rounded-xl bg-[#f8f9fa] border border-[#dadce0] space-y-3 text-xs">
              <p className="text-[#3c4043] leading-relaxed">
                Tính năng soạn bài giảng theo chủ đề và chiếu bảng học song ngữ cho bố mẹ / ông bà được mở khóa khi nâng cấp <strong>Eduction</strong> ({EDUCATION_PRICE_VND.toLocaleString('vi-VN')}đ / {EDUCATION_SEMESTER_DAYS} ngày) hoặc <strong>Pro</strong>.
              </p>
              <button
                type="button"
                onClick={onNavigateEducationUpgrade}
                className="px-4 py-2 rounded-lg bg-[#137333] hover:bg-[#0d652d] text-white font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Crown className="w-4 h-4 text-[#fdd663]" />
                <span>Mở khóa Eduction / Pro ngay</span>
              </button>
            </div>
          ) : (
            <div className="space-y-3 text-xs">
              <form onSubmit={handleGenerateAiTeachGuide} className="flex flex-wrap gap-2">
                <input
                  type="text"
                  value={teachTopicInput}
                  onChange={(e) => setTeachTopicInput(e.target.value)}
                  placeholder="Nhập chủ đề dạy người thân..."
                  className="flex-1 min-w-[180px] px-3 py-2 rounded-lg border border-[#dadce0]"
                />
                <select
                  value={learnerRelation}
                  onChange={(e) => setLearnerRelation(e.target.value)}
                  className="px-2.5 py-2 rounded-lg border border-[#dadce0] bg-white"
                >
                  <option value="Bố mẹ / Ông bà">Bố mẹ / Ông bà</option>
                  <option value="Em nhỏ">Em nhỏ</option>
                  <option value="Cô chú / Người thân">Cô chú / Người thân</option>
                </select>
                <button
                  type="submit"
                  disabled={isLoadingTeachGuide}
                  className="px-3.5 py-2 rounded-lg bg-[#1a73e8] hover:bg-[#1765cc] text-white font-semibold flex items-center gap-1 cursor-pointer"
                >
                  <Sparkles className={`w-3.5 h-3.5 ${isLoadingTeachGuide ? 'animate-spin' : ''}`} />
                  <span>{isLoadingTeachGuide ? 'Đang soạn...' : 'Soạn bài'}</span>
                </button>
              </form>

              <div className="p-3.5 rounded-xl bg-[#e8f0fe] border border-[#d2e3fc] space-y-2">
                <div className="font-bold text-sm text-[#174ea6]">{activeTeachGuide.textEn}</div>
                <div className="text-[#b06000] font-semibold">
                  Đọc dễ: {activeTeachGuide.phoneticVi}
                </div>
                <div className="text-[#202124] font-medium">{activeTeachGuide.textVi}</div>
                <div className="text-[#5f6368]">{activeTeachGuide.stepByStepVi}</div>
                <div className="flex flex-wrap gap-1.5 pt-1">
                  <button
                    type="button"
                    onClick={() => speakBilingualPhrase(activeTeachGuide.textEn, 'en-US', 0.72)}
                    className="px-2.5 py-1 rounded-md bg-white border border-[#dadce0] font-semibold cursor-pointer"
                  >
                    🐢 Đọc chậm
                  </button>
                  <button
                    type="button"
                    onClick={() => speakBilingualPhrase(activeTeachGuide.textEn, 'en-US', 0.98)}
                    className="px-2.5 py-1 rounded-md bg-[#1a73e8] text-white font-semibold cursor-pointer"
                  >
                    🔊 Đọc chuẩn
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (isInCall) setPresentationMode('lesson_board');
                      void postRoomMessage({
                        kind: 'english_lesson',
                        textEn: activeTeachGuide.textEn,
                        phoneticVi: activeTeachGuide.phoneticVi,
                        textVi: `${activeTeachGuide.textVi} — ${activeTeachGuide.stepByStepVi}`,
                      });
                    }}
                    className="px-2.5 py-1 rounded-md bg-[#137333] text-white font-semibold cursor-pointer"
                  >
                    Chiếu &amp; Dạy trong Meet
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {QUICK_TEACH_LESSONS.map((lesson, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setActiveTeachGuide(lesson)}
                    className="px-2.5 py-1 rounded-md bg-[#f1f3f4] hover:bg-[#e8f0fe] text-[#3c4043] font-medium cursor-pointer"
                  >
                    Mẫu {idx + 1}: {lesson.textEn}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
