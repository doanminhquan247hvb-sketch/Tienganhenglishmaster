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

  return (
    <div className="max-w-7xl mx-auto py-8 px-4 sm:px-6 lg:px-8 space-y-6">
      {/* Header: English Master + Eduction Badge & Google Meet Hỏi thăm */}
      <div className="rounded-3xl bg-gradient-to-br from-slate-900 via-teal-950 to-indigo-950 text-white p-6 sm:p-8 shadow-xl border border-teal-500/30 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-teal-400/20 border border-teal-300/40 text-teal-200 text-xs font-black">
              <Video className="w-4 h-4" />
              <span>GOOGLE MEET • HỎI THĂM &amp; NGHE NÓI NGƯỜI THÂN</span>
            </span>
            {isEduActive ? (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-400 text-emerald-950 text-xs font-black shadow-sm">
                <GraduationCap className="w-4 h-4" />
                <span>English Master • EDUCTION ({eduRemainingDays}/130 ngày)</span>
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-400/20 border border-amber-300/40 text-amber-200 text-xs font-black">
                <Clock className="w-3.5 h-3.5" />
                <span>Giới hạn thường: Tối đa {DEFAULT_MEET_LIMIT_MINUTES} phút/ngày</span>
              </span>
            )}
          </div>

          <button
            type="button"
            onClick={handleConnectGoogleMeet}
            disabled={isConnectingGoogleMeet}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/15 hover:bg-white/25 border border-white/25 text-white text-xs font-black cursor-pointer"
          >
            {isConnectingGoogleMeet ? (
              <RefreshCw className="w-4 h-4 animate-spin" />
            ) : (
              <LogIn className="w-4 h-4 text-emerald-300" />
            )}
            <span>
              {meetAccessToken
                ? 'Đã kết nối Google Meet API ✓'
                : 'Kết nối Google Meet (Lấy link Meet thật)'}
            </span>
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-center">
          <div className="lg:col-span-7 space-y-2">
            <h1 className="text-2xl sm:text-3xl font-black tracking-tight flex flex-wrap items-center gap-2">
              <span>Google Meet Hỏi Thăm &amp; Dạy Tiếng Anh Người Thân</span>
            </h1>
            <p className="text-xs sm:text-sm text-teal-100 leading-relaxed">
              Mỗi tài khoản khác nhau có quỹ thời gian nghe nói riêng biệt:{' '}
              <strong>tối đa 15 phút/ngày</strong> (hết 15 phút sẽ{' '}
              <strong className="text-amber-300">tự động văng ra hết người nói</strong>). Nâng cấp{' '}
              <strong>Tài khoản Eduction (240.000đ / 1 học kì 130 ngày)</strong> giữ nguyên tên{' '}
              <strong>English Master</strong> kèm nhãn <strong>Eduction</strong> và mở rộng lên{' '}
              <strong className="text-emerald-300">120 phút/ngày</strong>!
            </p>
          </div>

          {/* Live Daily Quota Meter Card */}
          <div className="lg:col-span-5 rounded-2xl bg-slate-950/70 border border-white/15 p-4 space-y-3">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-teal-200">
                Quỹ nghe nói hôm nay ({activeSpeakerName}):
              </span>
              <span
                className={`font-black font-mono text-sm ${
                  remainingSeconds <= 60 ? 'text-rose-400' : 'text-emerald-300'
                }`}
              >
                Còn {formatClockSeconds(remainingSeconds)} / {dailyLimitMinutes} phút
              </span>
            </div>
            <div className="w-full h-2.5 rounded-full bg-slate-800 overflow-hidden">
              <div
                className={`h-full transition-all duration-500 ${
                  remainingSeconds <= 60
                    ? 'bg-rose-500'
                    : isEduActive
                    ? 'bg-emerald-400'
                    : 'bg-sky-400'
                }`}
                style={{ width: `${Math.max(4, 100 - usagePercent)}%` }}
              />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-300">
              <span>Đã dùng: {formatClockSeconds(usedSecondsToday)}</span>
              {!isEduActive && (
                <button
                  type="button"
                  onClick={onNavigateEducationUpgrade}
                  className="px-2.5 py-1 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black cursor-pointer"
                >
                  Nâng cấp Eduction 240.000đ (120p/ngày)
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Education 240.000đ / 130 ngày Promo Banner (when not yet Education) */}
      {!isEduActive && (
        <div className="rounded-3xl bg-gradient-to-r from-emerald-50 via-teal-50 to-cyan-50 border-2 border-emerald-400 p-5 flex flex-wrap items-center justify-between gap-4 shadow-sm">
          <div className="space-y-1 max-w-3xl">
            <div className="flex flex-wrap items-center gap-2">
              <span className="px-2.5 py-0.5 rounded-full bg-emerald-600 text-white text-[10px] font-black uppercase">
                EDUCTION • 130 NGÀY
              </span>
              <span className="font-black text-emerald-950 text-sm sm:text-base">
                Tài Khoản English Master [Eduction] — {EDUCATION_PRICE_VND.toLocaleString('vi-VN')}đ / 1 Học Kì ({EDUCATION_SEMESTER_DAYS} Ngày)
              </span>
            </div>
            <p className="text-xs text-emerald-900">
              Vẫn giữ tên trang web <strong>English Master</strong> nhưng dán nhãn{' '}
              <strong>Eduction</strong>, tăng thời lượng Google Meet từ{' '}
              <strong>{DEFAULT_MEET_LIMIT_MINUTES} phút → {EDUCATION_MEET_LIMIT_MINUTES} phút/ngày</strong> để hỏi thăm người thân và dạy người thân hiểu Tiếng Anh thoải mái!
            </p>
          </div>
          <button
            type="button"
            onClick={onNavigateEducationUpgrade}
            className="px-4 py-2.5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black flex items-center gap-2 shadow-sm cursor-pointer shrink-0"
          >
            <Crown className="w-4 h-4 text-amber-300" />
            <span>Mở khóa Eduction 240.000đ (130 ngày)</span>
          </button>
        </div>
      )}

      {/* Kicked-Out / Status Alerts */}
      {kickedBanner && (
        <div className="rounded-2xl bg-rose-50 border-2 border-rose-400 p-4 flex flex-wrap items-center justify-between gap-3 text-rose-950 shadow-sm">
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-6 h-6 text-rose-600 shrink-0 mt-0.5" />
            <div className="text-xs space-y-1">
              <div className="font-black text-sm text-rose-900">
                ĐÃ VĂNG RA HẾT NGƯỜI NÓI (HẾT HẠN MỨC NGÀY)
              </div>
              <p>{kickedBanner}</p>
            </div>
          </div>
          {!isEduActive && (
            <button
              type="button"
              onClick={onNavigateEducationUpgrade}
              className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black cursor-pointer shrink-0"
            >
              Nâng Eduction (15p → 120p/ngày)
            </button>
          )}
        </div>
      )}

      {statusMsg && (
        <div className="rounded-2xl bg-sky-50 border border-sky-200 px-4 py-3 text-xs font-bold text-sky-900 flex flex-wrap items-center justify-between gap-2">
          <span>{statusMsg}</span>
          {googleMeetSpace?.meetingUri && (
            <a
              href={googleMeetSpace.meetingUri}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-sky-600 hover:bg-sky-700 text-white font-black"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>Mở Google Meet ({googleMeetSpace.meetingCode})</span>
            </a>
          )}
        </div>
      )}

      {/* Google Meet Dark Theater Stage (100% Meet UX, 90% Original Master Meet Branding) */}
      {isInCall && activeRoom && (
        <section
          aria-label="Phòng họp Master Meet trực tuyến"
          className="rounded-3xl bg-[#202124] text-white border border-[#3c4043] shadow-2xl overflow-hidden"
        >
          {/* Top Stage Info Bar */}
          <div className="px-4 sm:px-6 py-3 bg-[#18191c] border-b border-[#3c4043] flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-2 font-black tracking-tight text-emerald-300">
                <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-emerald-500 to-teal-600 flex items-center justify-center shadow-xs">
                  <Radio className="w-4 h-4 text-white" />
                </div>
                <span>Master Meet • {activeRoom.mode === 'day_tieng_anh' ? 'Dạy Tiếng Anh' : 'Hỏi thăm'}</span>
              </div>
              <span className="text-[#5f6368]" aria-hidden="true">|</span>
              <div className="flex items-center gap-2">
                <span className="text-[#9aa0a6]">Mã phòng:</span>
                <code className="px-2.5 py-0.5 rounded-lg bg-[#3c4043] text-white font-mono tabular-nums font-black">
                  {activeRoom.roomCode}
                </code>
                <button
                  type="button"
                  onClick={() => handleReadRoomCodeAloud(activeRoom.roomCode)}
                  className={`px-2.5 py-1 rounded-lg font-bold flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap ${
                    isReadingRoomCode
                      ? 'bg-emerald-500 text-slate-950'
                      : 'bg-[#3c4043] hover:bg-[#4d5156] text-emerald-300'
                  }`}
                  title="Đọc to từng ký tự mã phòng bằng giọng nói"
                >
                  <Volume2 className="w-3.5 h-3.5" />
                  <span>{isReadingRoomCode ? 'Đang đọc mã...' : 'Đọc mã phòng'}</span>
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {presentationMode !== 'none' && (
                <span className="px-2.5 py-1 rounded-lg bg-emerald-500/20 border border-emerald-400/50 text-emerald-300 font-black flex items-center gap-1">
                  <Presentation className="w-3.5 h-3.5" />
                  <span>
                    {presentationMode === 'screen' ? 'Đang chia sẻ màn hình' : 'Đang trình bày bảng giảng'}
                  </span>
                </span>
              )}
              <span className="font-mono tabular-nums font-bold text-amber-300 bg-[#2d2e31] px-2.5 py-1 rounded-lg border border-[#3c4043]">
                Còn {formatClockSeconds(remainingSeconds)} / {dailyLimitMinutes}p
              </span>
              {inviteUrl && (
                <button
                  type="button"
                  onClick={() => handleCopyText('stage-invite', inviteUrl)}
                  className="px-3 py-1 rounded-lg bg-[#3c4043] hover:bg-[#4d5156] text-white font-bold flex items-center gap-1 cursor-pointer whitespace-nowrap"
                >
                  {copiedKey === 'stage-invite' ? (
                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                  ) : (
                    <Copy className="w-3.5 h-3.5 text-teal-300" />
                  )}
                  <span>{copiedKey === 'stage-invite' ? 'Đã chép' : 'Chép link mời'}</span>
                </button>
              )}
            </div>
          </div>

          {stageNotice && (
            <div className="px-4 sm:px-6 py-2 bg-[#2d2e31] border-b border-[#3c4043] text-xs text-sky-200 flex items-center justify-between gap-2">
              <span>{stageNotice}</span>
              <button
                type="button"
                onClick={() => setStageNotice(null)}
                className="text-[#9aa0a6] hover:text-white font-bold"
              >
                Đóng
              </button>
            </div>
          )}

          {/* Main Stage Grid: Speaker Focus + Screen Share / Presentation + Participant Strip */}
          <div className="p-4 sm:p-5 grid grid-cols-1 lg:grid-cols-12 gap-4">
            {/* Primary Viewport (9 cols): Presentation Screen Share OR Active Speaker Stage */}
            <div className="lg:col-span-9 space-y-3">
              {presentationMode === 'screen' ? (
                <div className="relative rounded-2xl bg-black border-2 border-emerald-500/70 overflow-hidden aspect-video flex items-center justify-center">
                  <video
                    ref={screenVideoRef}
                    autoPlay
                    playsInline
                    muted
                    className="w-full h-full object-contain"
                  />
                  <div className="absolute top-3 left-3 px-3 py-1.5 rounded-xl bg-black/75 border border-emerald-400/40 text-xs font-black text-emerald-300 flex items-center gap-1.5">
                    <MonitorUp className="w-4 h-4" />
                    <span>Bạn đang chia sẻ màn hình trình bày • Master Meet</span>
                  </div>
                  <button
                    type="button"
                    onClick={handleToggleScreenShare}
                    className="absolute top-3 right-3 px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-black cursor-pointer"
                  >
                    Dừng chia sẻ
                  </button>
                  {/* Picture-in-Picture Speaker Tile */}
                  <div className="absolute bottom-3 right-3 w-44 rounded-xl bg-[#28292c]/95 border border-[#5f6368] p-2.5 shadow-xl flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-full bg-teal-600 text-white font-black flex items-center justify-center shrink-0">
                      {featuredSpeaker.displayName.charAt(0).toUpperCase()}
                    </div>
                    <div className="min-w-0 text-[11px]">
                      <div className="font-black text-white truncate">{featuredSpeaker.displayName}</div>
                      <div className="text-emerald-300 font-bold">Màn hình người nói</div>
                    </div>
                  </div>
                </div>
              ) : presentationMode === 'lesson_board' ? (
                <div className="relative rounded-2xl bg-gradient-to-br from-[#161b22] via-[#1f2937] to-[#0f172a] border-2 border-teal-400/70 p-6 sm:p-8 min-h-[340px] flex flex-col justify-between">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="px-3 py-1 rounded-lg bg-teal-500/20 border border-teal-400/40 text-teal-300 text-xs font-black flex items-center gap-1.5">
                      <Presentation className="w-4 h-4" />
                      <span>CHIA SẺ TRÌNH BÀY • BẢNG BÀI GIẢNG TIẾNG ANH</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => setPresentationMode('none')}
                      className="px-3 py-1 rounded-lg bg-[#3c4043] hover:bg-[#4d5156] text-xs font-bold text-white cursor-pointer"
                    >
                      Thu gọn bảng trình bày
                    </button>
                  </div>

                  <div className="my-6 space-y-3 text-center max-w-2xl mx-auto">
                    <div className="text-xs uppercase tracking-widest text-teal-300 font-black">
                      Chủ đề đang giảng: {activeRoom.topic}
                    </div>
                    <div className="text-2xl sm:text-4xl font-black text-white tracking-tight">
                      &ldquo;{activeTeachGuide.textEn}&rdquo;
                    </div>
                    <div className="inline-block px-4 py-1.5 rounded-xl bg-amber-400/20 border border-amber-300/40 text-amber-200 text-sm sm:text-base font-black">
                      Đọc dễ: {activeTeachGuide.phoneticVi}
                    </div>
                    <p className="text-sm sm:text-base text-slate-200 font-semibold">
                      Nghĩa Tiếng Việt: {activeTeachGuide.textVi}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-white/10 text-xs">
                    <div className="flex items-center gap-2">
                      <div className="w-7 h-7 rounded-full bg-teal-600 flex items-center justify-center font-black">
                        {featuredSpeaker.displayName.charAt(0).toUpperCase()}
                      </div>
                      <span className="font-bold text-slate-200">
                        Người trình bày: {featuredSpeaker.displayName}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => speakBilingualPhrase(activeTeachGuide.textEn, 'en-US', 0.78)}
                        className="px-3 py-1.5 rounded-lg bg-teal-500 hover:bg-teal-400 text-slate-950 font-black cursor-pointer"
                      >
                        🔊 Phát loa câu đang chiếu
                      </button>
                    </div>
                  </div>
                </div>
              ) : (
                /* Active Speaker Screen (Màn hình người nói) */
                <div className="relative rounded-2xl bg-[#28292c] border border-[#3c4043] overflow-hidden min-h-[340px] flex flex-col items-center justify-center p-6">
                  {cameraOn && isFeaturedLocal ? (
                    <video
                      ref={cameraVideoRef}
                      autoPlay
                      muted
                      playsInline
                      className="w-full h-[340px] object-cover rounded-xl scale-x-[-1]"
                    />
                  ) : (
                    <div className="flex flex-col items-center space-y-4 py-8">
                      <div
                        className={`w-28 h-28 sm:w-32 sm:h-32 rounded-full flex items-center justify-center text-4xl font-black transition-all ${
                          featuredSpeaker.isSpeaking || isListeningVoice
                            ? 'bg-gradient-to-tr from-teal-500 to-emerald-400 text-slate-950 ring-4 ring-emerald-400/50 scale-105'
                            : 'bg-gradient-to-tr from-slate-700 to-slate-600 text-white border-2 border-[#5f6368]'
                        }`}
                      >
                        {featuredSpeaker.displayName.charAt(0).toUpperCase()}
                      </div>
                      <div className="text-center space-y-1">
                        <div className="text-lg sm:text-xl font-black text-white">
                          {featuredSpeaker.displayName}
                        </div>
                        <div className="text-xs text-[#9aa0a6]">
                          {featuredSpeaker.role === 'host' ? 'Chủ phòng (Màn hình Người nói chính)' : 'Người thân đang nói'}
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Bottom-left Speaker Pill */}
                  <div className="absolute bottom-3 left-3 px-3 py-1.5 rounded-xl bg-black/70 border border-white/10 text-xs font-bold flex items-center gap-2">
                    <span
                      className={`w-2 h-2 rounded-full ${
                        micOn ? 'bg-emerald-400 animate-pulse' : 'bg-rose-500'
                      }`}
                    />
                    <span>{featuredSpeaker.displayName}</span>
                    {!micOn && <MicOff className="w-3.5 h-3.5 text-rose-400" />}
                  </div>

                  {/* Top-right Quick Share Hint */}
                  <button
                    type="button"
                    onClick={handleToggleScreenShare}
                    className="absolute top-3 right-3 px-3 py-1.5 rounded-xl bg-[#3c4043]/90 hover:bg-[#4d5156] text-xs font-bold text-teal-200 flex items-center gap-1.5 cursor-pointer"
                  >
                    <MonitorUp className="w-3.5 h-3.5" />
                    <span>Chia sẻ màn hình trình bày</span>
                  </button>
                </div>
              )}
            </div>

            {/* Right Participant Tiles Column (3 cols) */}
            <div className="lg:col-span-3 flex flex-col gap-2.5 max-h-[360px] overflow-y-auto pr-1">
              <div className="text-[11px] font-black uppercase tracking-wider text-[#9aa0a6]">
                Người nói ({stageParticipants.length}) — Bấm để ghim
              </div>
              {stageParticipants.map((p) => {
                const isPinned = featuredSpeaker.participantId === p.participantId;
                return (
                  <button
                    key={p.participantId}
                    type="button"
                    onClick={() => setPinnedParticipantId(p.participantId)}
                    className={`p-3 rounded-2xl border text-left transition-all flex items-center justify-between gap-2 cursor-pointer ${
                      p.kickedOut
                        ? 'bg-rose-950/60 border-rose-500/50 text-rose-200'
                        : isPinned
                        ? 'bg-[#303338] border-emerald-400 shadow-sm'
                        : 'bg-[#28292c] border-[#3c4043] hover:border-[#5f6368]'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-10 h-10 rounded-full bg-teal-700 text-white font-black flex items-center justify-center shrink-0">
                        {p.displayName.charAt(0).toUpperCase()}
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-black text-white truncate">{p.displayName}</div>
                        <div className="text-[10px] text-[#9aa0a6]">
                          {p.role === 'host' ? 'Chủ phòng' : 'Người thân'}
                          {isPinned ? ' • Đang ghim' : ''}
                        </div>
                      </div>
                    </div>
                    {p.kickedOut ? (
                      <span className="text-[10px] font-black text-rose-300">Văng ra</span>
                    ) : p.micOn ? (
                      <Mic className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                    ) : (
                      <MicOff className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Meet-Style Floating Dark Bottom Control Dock */}
          <div className="px-4 py-3.5 bg-[#18191c] border-t border-[#3c4043] flex flex-wrap items-center justify-center gap-2.5">
            <button
              type="button"
              onClick={() => setMicOn((prev) => !prev)}
              className={`px-3.5 py-2.5 rounded-full text-xs font-black flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                micOn
                  ? 'bg-[#3c4043] hover:bg-[#4d5156] text-white'
                  : 'bg-[#ea4335] hover:bg-rose-600 text-white'
              }`}
              title="Bật / Tắt micro"
            >
              {micOn ? <Mic className="w-4 h-4" /> : <MicOff className="w-4 h-4" />}
              <span>{micOn ? 'Mic Bật' : 'Mic Tắt'}</span>
            </button>

            <button
              type="button"
              onClick={handleToggleCamera}
              className={`px-3.5 py-2.5 rounded-full text-xs font-black flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                cameraOn
                  ? 'bg-emerald-500 text-slate-950'
                  : 'bg-[#3c4043] hover:bg-[#4d5156] text-white'
              }`}
              title="Bật / Tắt Camera người nói"
            >
              {cameraOn ? <Video className="w-4 h-4" /> : <VideoOff className="w-4 h-4" />}
              <span>{cameraOn ? 'Cam Bật' : 'Cam Tắt'}</span>
            </button>

            <button
              type="button"
              onClick={handleToggleScreenShare}
              className={`px-3.5 py-2.5 rounded-full text-xs font-black flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                presentationMode === 'screen'
                  ? 'bg-emerald-400 text-slate-950'
                  : 'bg-[#3c4043] hover:bg-[#4d5156] text-white'
              }`}
              title="Chia sẻ màn hình trình bày"
            >
              {presentationMode === 'screen' ? (
                <MonitorOff className="w-4 h-4" />
              ) : (
                <MonitorUp className="w-4 h-4 text-teal-300" />
              )}
              <span>{presentationMode === 'screen' ? 'Dừng màn hình' : 'Trình bày màn hình'}</span>
            </button>

            <button
              type="button"
              onClick={() =>
                setPresentationMode((prev) => (prev === 'lesson_board' ? 'none' : 'lesson_board'))
              }
              className={`px-3.5 py-2.5 rounded-full text-xs font-black flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                presentationMode === 'lesson_board'
                  ? 'bg-teal-400 text-slate-950'
                  : 'bg-[#3c4043] hover:bg-[#4d5156] text-white'
              }`}
              title="Mở bảng trình bày bài giảng Tiếng Anh ngay trên sân khấu"
            >
              <Presentation className="w-4 h-4 text-amber-300" />
              <span>{presentationMode === 'lesson_board' ? 'Đóng bảng giảng' : 'Trình bày bài giảng'}</span>
            </button>

            <button
              type="button"
              onClick={() => handleReadRoomCodeAloud(activeRoom.roomCode)}
              className="px-3.5 py-2.5 rounded-full bg-[#3c4043] hover:bg-[#4d5156] text-teal-200 text-xs font-black flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Volume2 className="w-4 h-4" />
              <span>Đọc mã phòng</span>
            </button>

            <button
              type="button"
              onClick={handleHangUp}
              className="px-5 py-2.5 rounded-full bg-[#ea4335] hover:bg-rose-600 text-white text-xs font-black flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <PhoneOff className="w-4 h-4" />
              <span>Rời phòng</span>
            </button>
          </div>
        </section>
      )}

      {/* Account Switcher & Room Setup */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Account Switcher + Room Launcher / Call Controls */}
        <div className="lg:col-span-5 space-y-5">
          {/* Separate Accounts Panel */}
          <div className="bg-white rounded-3xl border border-slate-200 p-5 shadow-sm space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-black text-slate-900 flex items-center gap-2">
                <Users className="w-4 h-4 text-indigo-600" />
                <span>Tài khoản người dùng nghe nói riêng biệt</span>
              </h2>
              <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700">
                Mỗi tài khoản quỹ riêng
              </span>
            </div>
            <div className="grid grid-cols-3 gap-2 text-[11px]">
              {[
                { id: 'primary' as const, label: profile.name || 'ADMIN', sub: isEduActive ? '120p (Eduction)' : '15p/ngày' },
                { id: 'relative_1' as const, label: 'Bố / Mẹ', sub: '15p riêng' },
                { id: 'relative_2' as const, label: 'Người thân 2', sub: '15p riêng' },
              ].map((acc) => (
                <button
                  key={acc.id}
                  type="button"
                  disabled={isInCall}
                  onClick={() => setSpeakerIdentityMode(acc.id)}
                  className={`p-2.5 rounded-xl border text-left transition-all ${
                    speakerIdentityMode === acc.id
                      ? 'border-indigo-600 bg-indigo-50 text-indigo-950 font-black'
                      : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                  } ${isInCall ? 'opacity-60 cursor-not-allowed' : 'cursor-pointer'}`}
                >
                  <div className="truncate">{acc.label}</div>
                  <div className="text-[10px] text-indigo-600 font-bold">{acc.sub}</div>
                </button>
              ))}
            </div>
            <input
              type="text"
              disabled={isInCall}
              value={customSpeakerName}
              onChange={(e) => setCustomSpeakerName(e.target.value)}
              placeholder="Hoặc nhập tên người nói tuỳ chỉnh (VD: Bà Ngoại, Chú Ba...)"
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-400"
            />
          </div>

          {/* Create or Join Meet Room */}
          <div className="bg-white rounded-3xl border border-slate-200 p-5 shadow-sm space-y-4">
            <h2 className="text-sm font-black text-slate-900 flex items-center gap-2">
              <Video className="w-4 h-4 text-teal-600" />
              <span>Bắt đầu / Tham gia phòng Master Meet</span>
            </h2>

            {!isInCall ? (
              <div className="space-y-3">
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setMeetMode('hoi_tham')}
                    className={`flex-1 py-2 px-3 rounded-xl text-xs font-black border cursor-pointer ${
                      meetMode === 'hoi_tham'
                        ? 'bg-teal-600 text-white border-teal-600'
                        : 'bg-slate-50 text-slate-700 border-slate-200'
                    }`}
                  >
                    Hỏi thăm người thân
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (!isEduActive) {
                        setStatusMsg(
                          'Chế độ "Dạy người thân Tiếng Anh" yêu cầu Tài khoản Eduction (hoặc Tài khoản Pro — Pro lấy luôn cả Eduction).'
                        );
                        return;
                      }
                      setMeetMode('day_tieng_anh');
                    }}
                    className={`flex-1 py-2 px-3 rounded-xl text-xs font-black border flex items-center justify-center gap-1 cursor-pointer ${
                      !isEduActive
                        ? 'bg-slate-100 text-slate-500 border-slate-300'
                        : meetMode === 'day_tieng_anh'
                        ? 'bg-indigo-600 text-white border-indigo-600'
                        : 'bg-slate-50 text-slate-700 border-slate-200'
                    }`}
                    title={isEduActive ? 'Mở khóa bởi Eduction / Pro' : 'Cần Tài khoản Eduction (hoặc Pro) để mở khóa'}
                  >
                    {!isEduActive && <Lock className="w-3.5 h-3.5 text-amber-600 shrink-0" />}
                    <span>Dạy người thân Tiếng Anh</span>
                  </button>
                </div>

                <input
                  type="text"
                  value={roomTopic}
                  onChange={(e) => setRoomTopic(e.target.value)}
                  placeholder="Chủ đề cuộc gọi hỏi thăm / dạy tiếng Anh..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold text-slate-900"
                />

                <button
                  type="button"
                  disabled={remainingSeconds <= 0}
                  onClick={handleStartCallRoom}
                  className={`w-full py-3 px-4 rounded-2xl text-white font-black text-xs sm:text-sm flex items-center justify-center gap-2 shadow-sm cursor-pointer ${
                    remainingSeconds <= 0
                      ? 'bg-slate-400 cursor-not-allowed'
                      : 'bg-gradient-to-r from-teal-600 to-emerald-600 hover:from-teal-700 hover:to-emerald-700'
                  }`}
                >
                  <Video className="w-4 h-4" />
                  <span>
                    {remainingSeconds <= 0
                      ? 'Đã hết giờ hôm nay — Vui lòng nâng Eduction'
                      : `Mở Phòng Meet & Đọc Mã Phòng (${dailyLimitMinutes} phút/ngày)`}
                  </span>
                </button>

                <div className="pt-3 border-t border-slate-100 flex gap-2">
                  <input
                    type="text"
                    value={joinCodeInput}
                    onChange={(e) => setJoinCodeInput(e.target.value.toUpperCase())}
                    placeholder="Mã phòng được mời (VD: MEET-4821)"
                    className="flex-1 px-3 py-2 rounded-xl border border-slate-300 text-xs font-mono font-bold uppercase text-slate-900"
                  />
                  {joinCodeInput.trim() && (
                    <button
                      type="button"
                      onClick={() => handleReadRoomCodeAloud(joinCodeInput)}
                      className="px-3 py-2 rounded-xl bg-teal-50 hover:bg-teal-100 border border-teal-200 text-teal-800 text-xs font-black flex items-center gap-1 cursor-pointer"
                      title="Đọc to mã phòng đang nhập"
                    >
                      <Volume2 className="w-3.5 h-3.5" />
                      <span>Đọc mã</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => handleJoinRoom()}
                    className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-black cursor-pointer"
                  >
                    Vào phòng
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 space-y-2 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="font-black text-emerald-950">
                        Phòng: <code className="font-mono tabular-nums">{activeRoom?.roomCode}</code>
                      </span>
                      <button
                        type="button"
                        onClick={() => handleReadRoomCodeAloud(activeRoom?.roomCode)}
                        className="px-2 py-0.5 rounded-lg bg-white border border-emerald-300 hover:bg-emerald-100 text-emerald-900 font-black flex items-center gap-1 cursor-pointer"
                      >
                        <Volume2 className="w-3 h-3" />
                        <span>Đọc mã</span>
                      </button>
                    </div>
                    <span className="px-2 py-0.5 rounded-full bg-emerald-600 text-white text-[10px] font-black animate-pulse">
                      ĐANG GỌI • {formatClockSeconds(remainingSeconds)}
                    </span>
                  </div>

                  {inviteUrl && (
                    <div className="flex items-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => handleCopyText('invite', inviteUrl)}
                        className="flex-1 py-2 px-3 rounded-xl bg-white border border-emerald-300 hover:bg-emerald-100 text-emerald-900 font-black flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        {copiedKey === 'invite' ? (
                          <Check className="w-3.5 h-3.5 text-emerald-600" />
                        ) : (
                          <UserPlus className="w-3.5 h-3.5 text-emerald-600" />
                        )}
                        <span>
                          {copiedKey === 'invite'
                            ? 'Đã chép Link mời người thân!'
                            : 'Mời người thân nghe nói (Copy Link)'}
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={handleSimulateRelativeJoinAndReply}
                        className="py-2 px-3 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-black cursor-pointer"
                        title="Thêm người thân vào phòng để tập nghe nói ngay"
                      >
                        + Người thân vào nói
                      </button>
                    </div>
                  )}

                  {activeRoom?.googleMeetUri && (
                    <a
                      href={activeRoom.googleMeetUri}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="block text-center py-1.5 px-3 rounded-xl bg-sky-600 hover:bg-sky-700 text-white font-black"
                    >
                      Mở link Google Meet thật ({activeRoom.googleMeetCode}) ↗
                    </a>
                  )}
                </div>

                {/* Live Voice & Mic Controls */}
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={voiceLang}
                    onChange={(e) => setVoiceLang(e.target.value as 'vi-VN' | 'en-US')}
                    className="px-2.5 py-2 rounded-xl border border-slate-300 text-xs font-bold text-slate-800 bg-white"
                  >
                    <option value="vi-VN">Thu âm Tiếng Việt</option>
                    <option value="en-US">Thu âm Tiếng Anh</option>
                  </select>

                  <button
                    type="button"
                    onClick={handleToggleSpeechMic}
                    className={`flex-1 py-2.5 px-4 rounded-xl text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer ${
                      isListeningVoice
                        ? 'bg-rose-600 text-white animate-pulse'
                        : 'bg-indigo-600 hover:bg-indigo-700 text-white'
                    }`}
                  >
                    {isListeningVoice ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                    <span>{isListeningVoice ? 'Đang nghe... (Bấm dừng)' : 'Bấm Nói (Mic Nghe Nói)'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleHangUp}
                    className="py-2.5 px-4 rounded-xl bg-rose-100 hover:bg-rose-200 text-rose-800 text-xs font-black flex items-center gap-1 cursor-pointer"
                  >
                    <PhoneOff className="w-4 h-4" />
                    <span>Rời phòng</span>
                  </button>
                </div>

                {liveTranscript && (
                  <div className="p-2.5 rounded-xl bg-indigo-50 border border-indigo-200 text-xs text-indigo-900 font-semibold">
                    Đang nhận diện giọng nói: &ldquo;{liveTranscript}&rdquo;
                  </div>
                )}

                {/* Participants List */}
                <div className="space-y-2">
                  <div className="text-[11px] font-black text-slate-600 uppercase">
                    Người nói trong phòng ({activeRoom?.participants.length || 0})
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {(activeRoom?.participants || []).map((p) => (
                      <div
                        key={p.participantId}
                        className={`p-2.5 rounded-xl border text-xs flex items-center justify-between ${
                          p.kickedOut
                            ? 'bg-rose-50 border-rose-200 text-rose-700'
                            : 'bg-slate-50 border-slate-200 text-slate-900'
                        }`}
                      >
                        <div>
                          <div className="font-black truncate">{p.displayName}</div>
                          <div className="text-[10px] text-slate-500">
                            {p.role === 'host' ? 'Chủ phòng' : 'Người thân được mời'}
                          </div>
                        </div>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-black ${
                            p.kickedOut
                              ? 'bg-rose-200 text-rose-900'
                              : 'bg-emerald-100 text-emerald-800'
                          }`}
                        >
                          {p.kickedOut ? 'Đã văng ra' : 'Mic Sẵn'}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Right: Interactive Hỏi Thăm + Dạy Người Thân Hiểu Tiếng Anh + Room Transcript */}
        <div className="lg:col-span-7 space-y-5">
          {/* Quick Family Check-In (Hỏi thăm) */}
          <div className="bg-white rounded-3xl border border-slate-200 p-5 shadow-sm space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-black text-slate-900 flex items-center gap-2">
                <HeartHandshake className="w-4 h-4 text-rose-500" />
                <span>Chức năng Hỏi Thăm Người Thân (Nghe &amp; Nói Song Ngữ)</span>
              </h2>
              <span className="text-[11px] text-slate-500 font-semibold">Bấm để phát âm &amp; gửi vào phòng</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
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
                  className="text-left p-3.5 rounded-2xl bg-rose-50/70 hover:bg-rose-100/80 border border-rose-200 transition-all space-y-1.5 cursor-pointer"
                >
                  <div className="font-black text-xs text-rose-950 flex items-center justify-between gap-1">
                    <span>{tpl.title}</span>
                    <Volume2 className="w-3.5 h-3.5 text-rose-600 shrink-0" />
                  </div>
                  <div className="text-[11px] font-bold text-indigo-900">{tpl.textEn}</div>
                  <div className="text-[10px] font-semibold text-amber-800 bg-amber-100/80 px-2 py-0.5 rounded-md">
                    Đọc bồi: {tpl.phoneticVi}
                  </div>
                  <div className="text-[11px] text-slate-600">{tpl.textVi}</div>
                </button>
              ))}
            </div>
          </div>

          {/* Teach Relative to Understand & Speak English (Unlocked Only With Eduction / Unified Pro) */}
          <div className="bg-white rounded-3xl border border-indigo-200 p-5 shadow-sm space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-black text-indigo-950 flex items-center gap-2">
                <GraduationCap className="w-5 h-5 text-indigo-600" />
                <span>Dạy Người Thân Hiểu Cách Biết Tiếng Anh (Chỉ Mở Khóa Eduction)</span>
              </h2>
              {isEduActive ? (
                <span className="px-2.5 py-0.5 rounded-full bg-emerald-600 text-white text-[10px] font-black">
                  EDUCTION ĐÃ MỞ KHÓA • 120 PHÚT/NGÀY
                </span>
              ) : (
                <span className="px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-900 border border-amber-300 text-[10px] font-black inline-flex items-center gap-1">
                  <Lock className="w-3 h-3" />
                  <span>CẦN TÀI KHOẢN EDUCTION</span>
                </span>
              )}
            </div>

            {!isEduActive ? (
              <div className="p-5 rounded-2xl bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 text-white border border-indigo-500/40 space-y-3 text-xs">
                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 rounded-xl bg-amber-400/20 border border-amber-400/40 flex items-center justify-center shrink-0">
                    <Lock className="w-5 h-5 text-amber-300" />
                  </div>
                  <div className="space-y-1">
                    <div className="font-black text-sm text-amber-300">
                      Tính năng &ldquo;Dạy người thân Tiếng Anh&rdquo; yêu cầu Tài khoản Eduction
                    </div>
                    <p className="text-slate-200 leading-relaxed">
                      Tài khoản thường hoặc tài khoản người thân phụ (15 phút/ngày) chỉ dùng được chế độ Hỏi thăm cơ bản. Hãy nâng cấp <strong>Tài khoản Eduction</strong> (hoặc <strong>Tài khoản Pro</strong> vì Pro tự động lấy luôn cả Eduction) trên tài khoản chính để mở khóa giáo trình dạy người thân hiểu Tiếng Anh!
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onNavigateEducationUpgrade}
                  className="px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Crown className="w-4 h-4" />
                  <span>Mở khóa Eduction / Pro ngay</span>
                </button>
              </div>
            ) : (
              <>
                <form onSubmit={handleGenerateAiTeachGuide} className="flex flex-wrap gap-2">
                  <input
                    type="text"
                    value={teachTopicInput}
                    onChange={(e) => setTeachTopicInput(e.target.value)}
                    placeholder="Nhập câu / chủ đề muốn dạy người thân (VD: Đi chợ, Hỏi đường, Chúc ngủ ngon...)"
                    className="flex-1 min-w-[200px] px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold text-slate-900"
                  />
                  <select
                    value={learnerRelation}
                    onChange={(e) => setLearnerRelation(e.target.value)}
                    className="px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold text-slate-800 bg-white"
                  >
                    <option value="Bố mẹ / Ông bà">Dạy Bố mẹ / Ông bà</option>
                    <option value="Em nhỏ">Dạy Em nhỏ</option>
                    <option value="Cô chú / Người thân">Dạy Cô chú / Người thân</option>
                  </select>
                  <button
                    type="submit"
                    disabled={isLoadingTeachGuide}
                    className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-black flex items-center gap-1.5 cursor-pointer"
                  >
                    <Sparkles className={`w-3.5 h-3.5 ${isLoadingTeachGuide ? 'animate-spin' : ''}`} />
                    <span>{isLoadingTeachGuide ? 'Đang soạn...' : 'Soạn bài dạy dễ hiểu'}</span>
                  </button>
                </form>

                <div className="p-4 rounded-2xl bg-indigo-50 border border-indigo-200 space-y-2.5 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-black text-indigo-950 text-sm">{activeTeachGuide.textEn}</span>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => speakBilingualPhrase(activeTeachGuide.textEn, 'en-US', 0.72)}
                        className="px-2.5 py-1 rounded-lg bg-white border border-indigo-300 hover:bg-indigo-100 text-indigo-900 font-black cursor-pointer"
                      >
                        🐢 Đọc chậm (0.72x)
                      </button>
                      <button
                        type="button"
                        onClick={() => speakBilingualPhrase(activeTeachGuide.textEn, 'en-US', 0.98)}
                        className="px-2.5 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-black cursor-pointer"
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
                        className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-black cursor-pointer"
                      >
                        Trình bày &amp; Dạy trong Meet
                      </button>
                    </div>
                  </div>
                  <div className="px-3 py-1.5 rounded-xl bg-amber-100 text-amber-950 font-black">
                    Cách đọc siêu dễ cho người thân: {activeTeachGuide.phoneticVi}
                  </div>
                  <div className="text-slate-800 font-bold">Nghĩa: {activeTeachGuide.textVi}</div>
                  <div className="text-slate-700 leading-relaxed">{activeTeachGuide.stepByStepVi}</div>
                </div>

                <div className="flex flex-wrap gap-2">
                  {QUICK_TEACH_LESSONS.map((lesson, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => setActiveTeachGuide(lesson)}
                      className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-indigo-100 text-slate-800 text-[11px] font-bold cursor-pointer"
                    >
                      Mẫu {idx + 1}: {lesson.textEn}
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>

          {/* Room Conversation / Voice History */}
          <div className="bg-white rounded-3xl border border-slate-200 p-5 shadow-sm space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-black text-slate-900">
                Nhật ký Nghe Nói &amp; Hỏi Thăm Trong Phòng
              </h3>
              <span className="text-[11px] text-slate-500">
                {activeRoom ? `Phòng ${activeRoom.roomCode}` : 'Chưa mở phòng'}
              </span>
            </div>

            <div className="max-h-64 overflow-y-auto space-y-2 pr-1">
              {(activeRoom?.messages || []).length === 0 ? (
                <div className="text-xs text-slate-400 py-6 text-center">
                  Bấm &ldquo;Mở Phòng Google Meet&rdquo; để bắt đầu gọi hỏi thăm và luyện nghe nói cùng người thân.
                </div>
              ) : (
                (activeRoom?.messages || []).map((msg) => (
                  <div
                    key={msg.id}
                    className={`p-3 rounded-2xl text-xs space-y-1 border ${
                      msg.senderRole === 'system'
                        ? 'bg-slate-50 border-slate-200 text-slate-700'
                        : msg.senderRole === 'relative'
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-950'
                        : 'bg-indigo-50 border-indigo-200 text-indigo-950'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-black">{msg.senderName}</span>
                      {msg.textEn && (
                        <button
                          type="button"
                          onClick={() => speakBilingualPhrase(msg.textEn!, 'en-US', 0.92)}
                          className="px-2 py-0.5 rounded bg-white border border-indigo-200 text-indigo-700 text-[10px] font-black cursor-pointer"
                        >
                          🔊 Nghe lại
                        </button>
                      )}
                    </div>
                    {msg.textEn && <div className="font-black text-indigo-900">{msg.textEn}</div>}
                    {msg.phoneticVi && (
                      <div className="text-[11px] font-bold text-amber-800">
                        Đọc bồi: {msg.phoneticVi}
                      </div>
                    )}
                    <div>{msg.textVi}</div>
                  </div>
                ))
              )}
            </div>

            {isInCall && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!customMessageInput.trim()) return;
                  const txt = customMessageInput.trim();
                  setCustomMessageInput('');
                  void postRoomMessage({ kind: 'greeting', textVi: txt });
                }}
                className="flex gap-2 pt-2 border-t border-slate-100"
              >
                <input
                  type="text"
                  value={customMessageInput}
                  onChange={(e) => setCustomMessageInput(e.target.value)}
                  placeholder="Gõ lời hỏi thăm hoặc câu muốn nói phát loa trong phòng..."
                  className="flex-1 px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold text-slate-900"
                />
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-black flex items-center gap-1 cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>Nói</span>
                </button>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
