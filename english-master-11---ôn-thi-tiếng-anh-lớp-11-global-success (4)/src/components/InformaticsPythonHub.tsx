import React, { useState, useMemo } from 'react';
import {
  Terminal,
  Play,
  RotateCcw,
  CheckCircle2,
  BookOpen,
  Coins,
  Volume2,
  Sparkles,
  Code2,
  Database,
  Lightbulb,
  ShieldCheck,
  RefreshCw,
} from 'lucide-react';
import { StudentProfile } from '../types';
import { runSimplePython, PythonRunResult } from '../utils/simplePythonRunner';
import { rewardPythonTeachingGold } from '../services/storage';
import { speakEnglish } from '../utils/speech';
import { useUiLanguage } from '../utils/i18n';

interface PythonDataLesson {
  id: string;
  order: string;
  badgeEn: string;
  badgeVi: string;
  titleEn: string;
  titleVi: string;
  explainEn: string[];
  explainVi: string[];
  experienceTipsVi: string[];
  experienceTipsEn: string[];
  sampleCode: string;
  keywords: Array<{ word: string; meaningVi: string; simpleEn: string }>;
}

const PYTHON_DATA_CONNECTION_LESSONS: PythonDataLesson[] = [
  {
    id: 'py-db-01-connect',
    order: '01',
    badgeEn: 'Database Connection',
    badgeVi: 'Kết nối Database',
    titleEn: 'Connect & Close a Database (sqlite3.connect)',
    titleVi: 'Mở & Đóng Kết Nối Cơ Sở Dữ Liệu (sqlite3.connect)',
    explainEn: [
      'Use import sqlite3 to talk to a local database file.',
      'sqlite3.connect("english_master.db") opens the bridge, conn.cursor() prepares commands, and conn.close() shuts it safely.',
    ],
    explainVi: [
      'Dùng import sqlite3 để Python giao tiếp với tệp cơ sở dữ liệu.',
      'sqlite3.connect("english_master.db") mở cầu nối dữ liệu, conn.cursor() tạo con trỏ thực thi lệnh, và nhớ gọi conn.close() khi dùng xong.',
    ],
    experienceTipsVi: [
      'Kinh nghiệm thực tế: Luôn gọi conn.close() sau khi lấy dữ liệu xong để không bị kẹt khóa file (database is locked).',
      'Không cần kiểm tra trắc nghiệm: chỉ cần chạy thử code để thấy đối tượng Connection mở và đóng ra sao.',
    ],
    experienceTipsEn: [
      'Practical tip: Always call conn.close() after finishing so you never leave locked database connections open.',
      'No quiz here — simply run the connection demo to watch the Connection lifecycle clearly.',
    ],
    sampleCode: `import sqlite3

conn = sqlite3.connect("english_master.db")
print("Opened:", conn)

cursor = conn.cursor()
print("Cursor ready:", cursor)

conn.close()
print("Closed safely:", conn)`,
    keywords: [
      { word: 'connect', meaningVi: 'kết nối tới dữ liệu', simpleEn: 'open a link to a database' },
      { word: 'cursor', meaningVi: 'con trỏ thực thi lệnh', simpleEn: 'tool that sends SQL commands' },
      { word: 'close', meaningVi: 'đóng kết nối an toàn', simpleEn: 'shut the database link safely' },
    ],
  },
  {
    id: 'py-db-02-select-param',
    order: '02',
    badgeEn: 'Safe Query (?)',
    badgeVi: 'Truy vấn tham số ?',
    titleEn: 'Read Rows Safely with Parameterized Queries',
    titleVi: 'Đọc Dữ Liệu Theo Khối Lớp Bằng Tham Số An Toàn (?)',
    explainEn: [
      'Use cursor.execute("SELECT ... WHERE grade = ?", (11,)) with a ? placeholder instead of joining strings with +.',
      'Loop over cursor.fetchall() to read each student dictionary clearly (try changing 11 to 8, 9, or 12!).',
    ],
    explainVi: [
      'Dùng dấu ? làm chỗ giữ giá trị trong cursor.execute("SELECT ... WHERE grade = ?", (11,)) thay vì cộng chuỗi bằng dấu +.',
      'Duyệt qua cursor.fetchall() để đọc từng dòng dữ liệu học sinh (thử đổi số 11 thành 8, 9 hoặc 12 rồi bấm Chạy Code!).',
    ],
    experienceTipsVi: [
      'Kinh nghiệm cực quan trọng: Tuyệt đối không ghép thẳng biến người dùng nhập vào chuỗi SQL bằng + (tránh lỗi bảo mật SQL Injection).',
      'Khi chỉ có 1 tham số trong tuple, nhớ viết dấu phẩy cuối: (11,) để Python hiểu là bộ giá trị.',
    ],
    experienceTipsEn: [
      'Crucial lesson: Never concatenate raw user strings into SQL with +; always pass parameters with ?.',
      'Remember the trailing comma in a 1-item tuple like (11,) so Python passes it properly.',
    ],
    sampleCode: `import sqlite3

conn = sqlite3.connect("english_master.db")
cursor = conn.cursor()

target_grade = 11
cursor.execute("SELECT id, name, score FROM students WHERE grade = ?", (target_grade,))
rows = cursor.fetchall()

for row in rows:
    print(f"Grade {row['grade']} -> {row['name']} ({row['score']} pts)")

conn.close()`,
    keywords: [
      { word: 'query', meaningVi: 'câu truy vấn dữ liệu', simpleEn: 'a request to read data' },
      { word: 'parameter', meaningVi: 'tham số an toàn (?)', simpleEn: 'safe value slot in SQL' },
      { word: 'fetchall', meaningVi: 'lấy tất cả các dòng', simpleEn: 'get every matching row' },
    ],
  },
  {
    id: 'py-db-03-json-api',
    order: '03',
    badgeEn: 'JSON / API Data',
    badgeVi: 'Dữ liệu JSON / API',
    titleEn: 'Parse & Read JSON Data from a Web API',
    titleVi: 'Kết Nối & Đọc Gói Dữ Liệu JSON Từ Máy Chủ / API',
    explainEn: [
      'Web servers usually send data in JSON text format. json.loads(raw_text) converts it into Python lists and dictionaries.',
      'Use item.get("gold", 0) so your program never crashes if a field is missing.',
    ],
    explainVi: [
      'Máy chủ web / API thường trả dữ liệu dạng chuỗi JSON. Lệnh json.loads(chuỗi) giúp biến nó thành list & dict để Python đọc ngay.',
      'Nên dùng item.get("gold", 0) để lấy giá trị mặc định, tránh sập chương trình khi thiếu cột dữ liệu.',
    ],
    experienceTipsVi: [
      'Kinh nghiệm đi làm: Dữ liệu API bên ngoài đôi khi thiếu trường (missing key), dùng .get("ten_cot", mac_dinh) an toàn hơn gọi thẳng item["ten_cot"].',
      'Không chấm trắc nghiệm, cứ sửa giá trị JSON bên phải rồi bấm Chạy Code để hiểu cấu trúc thực tế.',
    ],
    experienceTipsEn: [
      'Real-world habit: External APIs can omit optional keys — .get("field", default) keeps your code safe.',
      'No multiple-choice test: edit the JSON payload in the editor and click Run to watch how parsing behaves.',
    ],
    sampleCode: `import json

api_payload = '[{"name": "Minh Quan", "grade": 11, "gold": 900}, {"name": "Gia Huy", "grade": 9, "gold": 800}]'
records = json.loads(api_payload)

print("Total API records:", len(records))
for item in records:
    name = item.get("name", "Unknown")
    grade = item.get("grade", 0)
    gold = item.get("gold", 0)
    print(f"Synced Grade {grade}: {name} -> {gold} xu")`,
    keywords: [
      { word: 'payload', meaningVi: 'gói dữ liệu truyền về', simpleEn: 'the data sent by an API' },
      { word: 'parse', meaningVi: 'phân tích cấu trúc', simpleEn: 'turn raw text into structured data' },
      { word: 'dictionary', meaningVi: 'từ điển khóa-giá trị', simpleEn: 'key-value pairs inside { }' },
    ],
  },
  {
    id: 'py-db-04-csv',
    order: '04',
    badgeEn: 'CSV Table Data',
    badgeVi: 'Dữ liệu bảng CSV',
    titleEn: 'Read & Connect CSV Table Rows (csv.reader)',
    titleVi: 'Đọc Bảng Điểm & Từ Vựng Dạng CSV (csv.reader)',
    explainEn: [
      'Spreadsheet files exported from Excel or Google Sheets often use CSV (Comma-Separated Values).',
      'csv.reader(lines) splits each line into columns so you can loop and calculate totals cleanly.',
    ],
    explainVi: [
      'Bảng Excel hoặc Google Sheets khi xuất ra để Python đọc thường ở dạng CSV (các cột ngăn cách bằng dấu phẩy).',
      'csv.reader(lines) tách từng dòng thành danh sách cột để tính điểm và quy đổi xu vàng cực nhanh.',
    ],
    experienceTipsVi: [
      'Kinh nghiệm thực tế: Dòng đầu tiên của file CSV thường là tiêu đề cột ("Name,Grade,Score"), nhớ bỏ qua dòng tiêu đề trước khi ép kiểu float().',
      'Luôn chuẩn hóa khoảng trắng bằng .strip() để tránh lỗi chuyển số khi file CSV có dấu cách thừa.',
    ],
    experienceTipsEn: [
      'Practical tip: Row 0 of a CSV file is usually the header ("Name,Grade,Score") — skip it before calling float() or int().',
      'Use .strip() on text cells so extra spaces never break numeric conversions.',
    ],
    sampleCode: `import csv

csv_lines = [
    "Lan Anh,8,8.5",
    "Gia Huy,9,9.0",
    "Minh Quan,11,9.5",
    "Bao Ngoc,12,10.0"
]

rows = csv.reader(csv_lines)
for cols in rows:
    name = cols[0]
    grade = int(cols[1])
    score = float(cols[2])
    gold = round(score * 100)
    print(f"Lop {grade} | {name}: {score} diem => {gold} xu")`,
    keywords: [
      { word: 'column', meaningVi: 'cột dữ liệu', simpleEn: 'one field in a table row' },
      { word: 'split', meaningVi: 'tách chuỗi', simpleEn: 'break text at each comma' },
      { word: 'export', meaningVi: 'xuất dữ liệu', simpleEn: 'save table data for another app' },
    ],
  },
  {
    id: 'py-db-05-insert-try',
    order: '05',
    badgeEn: 'Save & Handle Errors',
    badgeVi: 'Lưu & Bắt lỗi',
    titleEn: 'Save Data (commit) & Catch Connection Errors (try/except)',
    titleVi: 'Ghi Dữ Liệu (INSERT + commit) & Xử Lý Lỗi Kết Nối (try/except)',
    explainEn: [
      'After INSERT or UPDATE, always call conn.commit() so changes are permanently saved to disk.',
      'Wrap connection steps inside try: ... except Exception as err: so your app stays friendly if the database fails.',
    ],
    explainVi: [
      'Sau khi chạy INSERT hoặc UPDATE, phải gọi conn.commit() để chốt lưu dữ liệu thật.',
      'Đặt đoạn kết nối trong khối try: ... except Exception as err: để báo lỗi gọn gàng nếu đường dẫn database bị hỏng.',
    ],
    experienceTipsVi: [
      'Kinh nghiệm xương máu: 90% người mới học quên gọi conn.commit() khiến dữ liệu thêm mới biến mất ngay khi đóng kết nối!',
      'Thử đổi tên DB thành "error.db" trong code để xem khối except bắt lỗi kết nối hoạt động ra sao.',
    ],
    experienceTipsEn: [
      'Classic beginner trap: forgetting conn.commit() means newly inserted rows disappear once the connection closes.',
      'Try changing the database filename to "error.db" and click Run to watch try/except catch the failure cleanly.',
    ],
    sampleCode: `import sqlite3

try:
    conn = sqlite3.connect("english_master.db")
    cursor = conn.cursor()

    cursor.execute("INSERT INTO students (name, grade, score) VALUES (?, ?, ?)", ("Tuan Kiet", 9, 9.2))
    conn.commit()

    cursor.execute("SELECT * FROM students WHERE grade = ?", (9,))
    for row in cursor.fetchall():
        print("Saved Grade 9:", row['name'], "-", row['score'])

    conn.close()
except Exception as err:
    print("Connection failed safely:", err)`,
    keywords: [
      { word: 'commit', meaningVi: 'xác nhận lưu thay đổi', simpleEn: 'save new rows permanently' },
      { word: 'insert', meaningVi: 'thêm dòng dữ liệu mới', simpleEn: 'add a new record to a table' },
      { word: 'exception', meaningVi: 'lỗi ngoại lệ cần bắt', simpleEn: 'an error caught by try/except' },
    ],
  },
  {
    id: 'py-db-06-sync',
    order: '06',
    badgeEn: 'Multi-Source Sync',
    badgeVi: 'Đồng bộ đa nguồn',
    titleEn: 'Combine Database + JSON to Build a Sync Report',
    titleVi: 'Kết Hợp Database + JSON Tạo Báo Cáo Đồng Bộ Lớp 8–9–11–12',
    explainEn: [
      'Real apps often read stored students from a database, merge them with live JSON updates, and export a clean report.',
      'Keep the same key names (name, grade, score) across both sources so merging stays simple.',
    ],
    explainVi: [
      'Ứng dụng thực tế thường lấy danh sách từ Database rồi ghép với dữ liệu JSON mới từ API để xuất báo cáo đồng bộ.',
      'Đặt tên cột đồng nhất (name, grade, score) ở cả hai nguồn giúp ghép dữ liệu không bị lệch trường.',
    ],
    experienceTipsVi: [
      'Kinh nghiệm thiết kế dữ liệu: Đồng nhất tên trường (schema) giữa Database và JSON giúp tiết kiệm rất nhiều code chuyển đổi.',
      'Đây là kiến thức kinh nghiệm thực chiến — không có bài kiểm tra trắc nghiệm hay trừ ELO nào cả!',
    ],
    experienceTipsEn: [
      'Architecture wisdom: keeping identical field names across DB tables and JSON payloads prevents mapping bugs.',
      'Pure hands-on knowledge — zero multiple-choice tests and zero ELO impact.',
    ],
    sampleCode: `import sqlite3
import json

conn = sqlite3.connect("english_master.db")
cursor = conn.cursor()
cursor.execute("SELECT * FROM students")
db_students = cursor.fetchall()
conn.close()

bonus_json = '{"Minh Quan": 100, "Bao Ngoc": 100}'
bonus_map = json.loads(bonus_json)

for st in db_students:
    name = st["name"]
    total_xu = round(st["score"] * 100) + bonus_map.get(name, 0)
    print(f"Lop {st['grade']} | {name} => {total_xu} xu")`,
    keywords: [
      { word: 'sync', meaningVi: 'đồng bộ dữ liệu', simpleEn: 'keep two data sources matching' },
      { word: 'schema', meaningVi: 'cấu trúc tên cột chuẩn', simpleEn: 'the agreed field names of records' },
      { word: 'merge', meaningVi: 'gộp hai nguồn dữ liệu', simpleEn: 'combine records into one view' },
    ],
  },
];

interface InformaticsPythonHubProps {
  profile: StudentProfile;
  onRefreshProfile: () => void;
}

export const InformaticsPythonHub: React.FC<InformaticsPythonHubProps> = ({
  profile,
  onRefreshProfile,
}) => {
  const { lang, t } = useUiLanguage();
  const [selectedId, setSelectedId] = useState<string>(PYTHON_DATA_CONNECTION_LESSONS[0].id);
  const [code, setCode] = useState<string>(PYTHON_DATA_CONNECTION_LESSONS[0].sampleCode);
  const [runResult, setRunResult] = useState<PythonRunResult | null>(null);
  const [showViHelper, setShowViHelper] = useState<boolean>(lang === 'vi');
  const [teachingRewardNotice, setTeachingRewardNotice] = useState<string | null>(null);
  const [sessionClaimedInView, setSessionClaimedInView] = useState<boolean>(false);

  const activeLesson = useMemo(
    () =>
      PYTHON_DATA_CONNECTION_LESSONS.find((l) => l.id === selectedId) ||
      PYTHON_DATA_CONNECTION_LESSONS[0],
    [selectedId]
  );

  const taughtIds = profile.pythonChallengesCompleted || [];
  const totalTeachingCount = profile.pythonTeachingCount ?? taughtIds.length;
  const isLessonTaughtOnce = taughtIds.includes(activeLesson.id);

  const handleSelectLesson = (lesson: PythonDataLesson) => {
    setSelectedId(lesson.id);
    setCode(lesson.sampleCode);
    setRunResult(null);
    setTeachingRewardNotice(null);
    setSessionClaimedInView(false);
  };

  const handleRunCode = () => {
    const res = runSimplePython(code);
    setRunResult(res);
  };

  const handleCompleteTeachingSession = () => {
    const lessonLabel = lang === 'en' ? activeLesson.titleEn : activeLesson.titleVi;
    const reward = rewardPythonTeachingGold(activeLesson.id, lessonLabel, 100);
    onRefreshProfile();
    setSessionClaimedInView(true);
    setTeachingRewardNotice(
      t(
        `Đã hoàn thành lượt giảng dạy "${activeLesson.titleVi}"! Cộng ngay +100 vàng (Tổng hiện có: ${reward.newGold.toLocaleString('vi-VN')} xu • Không trắc nghiệm, không ELO).`,
        `Teaching session completed! +100 gold coins added (Balance: ${reward.newGold.toLocaleString('vi-VN')} coins • No quiz, no ELO).`
      )
    );
  };

  const handleStartNewTeachingTurn = () => {
    setSessionClaimedInView(false);
    setTeachingRewardNotice(null);
  };

  const handleSpeakLessonSummary = () => {
    const text = `${activeLesson.titleEn}. ${activeLesson.explainEn.join(' ')} ${activeLesson.experienceTipsEn[0] || ''}`;
    speakEnglish(text);
  };

  return (
    <div className="max-w-7xl mx-auto py-8 px-4 sm:px-6 lg:px-8 space-y-6">
      {/* Header Banner */}
      <div className="rounded-3xl bg-slate-900 text-white p-6 sm:p-8 border border-slate-800 shadow-lg flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-2.5 max-w-3xl">
          <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
            <span className="inline-flex items-center gap-1.5 text-sky-300">
              <Database className="w-4 h-4" />
              <span>
                {t(
                  'Tin Học Python • Giảng Dạy Code Kết Nối Dữ Liệu',
                  'Python Informatics • Data Connection Teaching Lab'
                )}
              </span>
            </span>
            <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-400/30 text-[11px] font-black">
              {t('Không trắc nghiệm • Không tính ELO', 'No Quiz • No ELO')}
            </span>
            <span className="px-2.5 py-0.5 rounded-full bg-amber-400 text-amber-950 text-[11px] font-black">
              {t('Mỗi lần dạy +100 vàng', '+100 Gold / Session')}
            </span>
          </div>

          <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-balance">
            {t(
              'Giảng Dạy Code Python Kết Nối Dữ Liệu (Kinh Nghiệm Thực Tế)',
              'Python Data Connection Teaching & Practical Experience'
            )}
          </h1>
          <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
            {t(
              'Chỉ tập trung giảng dạy kinh nghiệm kết nối Database (sqlite3), API/JSON, bảng CSV và xử lý lỗi thực tế để bạn biết cách làm việc với dữ liệu — hoàn toàn không có trắc nghiệm, không cộng/trừ ELO. Mỗi lần hoàn thành bài dạy được thưởng +100 vàng.',
              'Focused strictly on teaching practical Python data connections (sqlite3, JSON/API, CSV, error handling) so you understand how real code connects to data — zero multiple-choice tests and zero ELO impact. Earn +100 gold per teaching session.'
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <div className="px-4 py-2.5 rounded-2xl bg-slate-800 border border-slate-700 text-xs space-y-0.5 tabular-nums">
            <div className="text-slate-400 font-semibold">
              {t('Số lượt đã giảng dạy', 'Sessions Taught')}
            </div>
            <div className="text-lg font-black text-emerald-400">
              {totalTeachingCount}{' '}
              <span className="text-xs font-semibold text-slate-300">
                {t('lượt (+100 vàng/lượt)', 'sessions')}
              </span>
            </div>
          </div>
          <div className="px-4 py-2.5 rounded-2xl bg-amber-400 text-slate-950 text-xs font-black flex items-center gap-2 tabular-nums">
            <Coins className="w-4 h-4" />
            <span>{(profile.goldCoins ?? 0).toLocaleString('vi-VN')} xu</span>
          </div>
        </div>
      </div>

      {/* Policy Guarantee Strip */}
      <div className="rounded-2xl bg-emerald-50 border border-emerald-200 px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs text-emerald-950">
        <div className="flex items-center gap-2 font-bold">
          <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>
            {t(
              'Chế độ Giảng dạy Kinh nghiệm: Không có câu hỏi trắc nghiệm • Không ảnh hưởng điểm ELO (giữ nguyên ELO) • Mỗi lần học & giảng xong +100 vàng.',
              'Teaching Experience Mode: Zero quizzes • Zero ELO changes • +100 gold coins awarded each teaching session.'
            )}
          </span>
        </div>
        <span className="text-[11px] font-black text-emerald-800 bg-white px-2.5 py-1 rounded-lg border border-emerald-200">
          {t(`Đã xem ${taughtIds.length}/${PYTHON_DATA_CONNECTION_LESSONS.length} chuyên đề`, `${taughtIds.length}/${PYTHON_DATA_CONNECTION_LESSONS.length} topics explored`)}
        </span>
      </div>

      {/* Lesson Selector Tabs */}
      <div className="bg-white rounded-2xl border border-slate-200 p-2 flex items-center gap-1.5 overflow-x-auto">
        {PYTHON_DATA_CONNECTION_LESSONS.map((lesson) => {
          const active = lesson.id === activeLesson.id;
          const explored = taughtIds.includes(lesson.id);
          return (
            <button
              key={lesson.id}
              type="button"
              onClick={() => handleSelectLesson(lesson)}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 flex items-center gap-1.5 transition-colors ${
                active
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : 'text-slate-700 hover:bg-slate-100'
              }`}
            >
              <span className="font-mono tabular-nums">{lesson.order}.</span>
              <span>{lang === 'en' ? lesson.badgeEn : lesson.badgeVi}</span>
              {explored && (
                <CheckCircle2
                  className={`w-3.5 h-3.5 ${active ? 'text-emerald-300' : 'text-emerald-600'}`}
                />
              )}
            </button>
          );
        })}
      </div>

      {/* Two-Zone Educational Layout: Left = Teaching & Practical Experience, Right = Live Data Connection Runner */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Left Zone: Concept + Practical Experience + Teaching Reward */}
        <div className="lg:col-span-5 bg-white rounded-3xl border border-slate-200 p-6 flex flex-col justify-between space-y-5">
          <div className="space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="text-xs font-semibold text-indigo-600">
                  {t(`Bài Giảng ${activeLesson.order} • Kết Nối Dữ Liệu`, `Lesson ${activeLesson.order} • Data Connection`)}
                </div>
                <h2 className="text-xl font-black text-slate-900 mt-0.5">
                  {lang === 'en' ? activeLesson.titleEn : activeLesson.titleVi}
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  {lang === 'en' ? activeLesson.titleVi : activeLesson.titleEn}
                </p>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={handleSpeakLessonSummary}
                  className="p-2 rounded-xl border border-indigo-200 bg-indigo-50 hover:bg-indigo-100 text-indigo-700"
                  title={t('Nghe đọc tóm tắt tiếng Anh', 'Listen to English summary')}
                >
                  <Volume2 className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setShowViHelper((v) => !v)}
                  className="px-2.5 py-1.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-[11px] font-bold text-slate-700 whitespace-nowrap"
                >
                  {showViHelper
                    ? t('Ẩn dịch Việt', 'Hide Vietnamese')
                    : t('Hiện dịch Việt', 'Show Vietnamese')}
                </button>
              </div>
            </div>

            {/* Concept Teaching Explanation */}
            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2 text-xs leading-relaxed text-slate-800">
              <div className="font-black text-slate-900 flex items-center gap-1.5">
                <BookOpen className="w-4 h-4 text-indigo-600" />
                <span>{t('Cách hoạt động (Tiếng Anh đơn giản)', 'How Data Connection Works')}</span>
              </div>
              <ul className="space-y-1.5 list-disc list-inside">
                {activeLesson.explainEn.map((line, idx) => (
                  <li key={idx}>{line}</li>
                ))}
              </ul>
              {showViHelper && (
                <div className="pt-2 mt-2 border-t border-slate-200 text-slate-700 space-y-1">
                  {activeLesson.explainVi.map((line, idx) => (
                    <p key={idx}>• {line}</p>
                  ))}
                </div>
              )}
            </div>

            {/* Practical Experience Box ("Kinh nghiệm dạy cho biết thôi") */}
            <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 space-y-2 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="font-black text-amber-950 flex items-center gap-1.5">
                  <Lightbulb className="w-4 h-4 text-amber-600" />
                  <span>{t('Kinh nghiệm thực tế (Dạy để biết)', 'Practical Teaching Experience')}</span>
                </span>
                {isLessonTaughtOnce && (
                  <span className="text-[11px] font-black text-emerald-700 flex items-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>{t('Đã dạy', 'Taught')}</span>
                  </span>
                )}
              </div>
              <ul className="space-y-1.5 text-amber-950/90 leading-relaxed">
                {(lang === 'en' && !showViHelper
                  ? activeLesson.experienceTipsEn
                  : activeLesson.experienceTipsVi
                ).map((tip, idx) => (
                  <li key={idx} className="flex items-start gap-1.5">
                    <span className="text-amber-600 font-black">•</span>
                    <span>{tip}</span>
                  </li>
                ))}
              </ul>
            </div>

            {/* Sample Code Preview */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-black text-slate-800 flex items-center gap-1.5">
                  <Code2 className="w-4 h-4 text-sky-600" />
                  <span>{t('Code kết nối dữ liệu mẫu', 'Sample Data Connection Code')}</span>
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setCode(activeLesson.sampleCode);
                    setRunResult(null);
                  }}
                  className="text-[11px] font-bold text-indigo-600 hover:underline"
                >
                  {t('Nạp lại mẫu vào khung chạy', 'Load Sample into Runner')}
                </button>
              </div>
              <pre className="p-3.5 rounded-2xl bg-slate-900 text-sky-200 font-mono text-xs overflow-x-auto leading-relaxed">
                {activeLesson.sampleCode}
              </pre>
            </div>

            {/* Complete Teaching Session (+100 Gold) CTA */}
            <div className="p-4 rounded-2xl bg-gradient-to-r from-amber-100 via-yellow-50 to-emerald-50 border-2 border-amber-300 space-y-2.5">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-black text-amber-950 flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4 text-amber-600" />
                  <span>{t('Nhận thưởng sau buổi giảng dạy', 'Teaching Session Reward')}</span>
                </span>
                <span className="px-2 py-0.5 rounded-full bg-amber-400 text-amber-950 font-black text-[10px]">
                  +100 vàng / lần dạy
                </span>
              </div>

              {!sessionClaimedInView ? (
                <button
                  type="button"
                  onClick={handleCompleteTeachingSession}
                  className="w-full py-2.5 px-4 rounded-xl bg-amber-400 hover:bg-amber-300 text-amber-950 font-black text-xs shadow-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <Coins className="w-4 h-4" />
                  <span>
                    {t(
                      'Hoàn thành bài dạy này (+100 vàng)',
                      'Finish Teaching Session (+100 Gold)'
                    )}
                  </span>
                </button>
              ) : (
                <div className="space-y-2">
                  <div className="text-xs font-bold text-emerald-900 bg-white/90 rounded-xl p-2.5 border border-emerald-300">
                    {teachingRewardNotice}
                  </div>
                  <button
                    type="button"
                    onClick={handleStartNewTeachingTurn}
                    className="w-full py-2 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>
                      {t(
                        'Mở lượt dạy mới (+100 vàng lần tiếp theo)',
                        'Start Another Teaching Session (+100 Gold)'
                      )}
                    </span>
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Simple English Vocabulary Glossary */}
          <div className="pt-4 border-t border-slate-100 space-y-2">
            <div className="text-xs font-black text-slate-800">
              {t('Từ vựng Kết nối dữ liệu trong bài', 'Data Connection Keywords')}
            </div>
            <div className="grid grid-cols-1 gap-1.5">
              {activeLesson.keywords.map((kw) => (
                <div
                  key={kw.word}
                  className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs"
                >
                  <div className="min-w-0">
                    <span className="font-mono font-bold text-indigo-700">{kw.word}</span>
                    <span className="text-slate-400 mx-1.5">·</span>
                    <span className="text-slate-700">{kw.simpleEn}</span>
                    {showViHelper && (
                      <span className="text-slate-500"> ({kw.meaningVi})</span>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => speakEnglish(kw.word)}
                    className="p-1.5 rounded-lg hover:bg-indigo-100 text-indigo-600 shrink-0"
                    title={`Listen: ${kw.word}`}
                    aria-label={`Listen to ${kw.word}`}
                  >
                    <Volume2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Right Zone: Interactive Python Data Connection Sandbox */}
        <div className="lg:col-span-7 bg-slate-950 text-slate-100 rounded-3xl border border-slate-800 p-6 flex flex-col justify-between space-y-4">
          <div className="space-y-3 flex-1 flex flex-col">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-bold text-slate-300">
                <Terminal className="w-4 h-4 text-emerald-400" />
                <span>data_connect.py · Sandbox Kết Nối Dữ Liệu</span>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setCode(activeLesson.sampleCode);
                    setRunResult(null);
                  }}
                  className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold flex items-center gap-1.5 transition-colors"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>{t('Khôi phục mẫu', 'Reset')}</span>
                </button>
                <button
                  type="button"
                  onClick={handleRunCode}
                  className="px-4 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-black flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Play className="w-3.5 h-3.5 fill-slate-950" />
                  <span>{t('Chạy Code Minh Họa (Run)', 'Run Demo')}</span>
                </button>
                <button
                  type="button"
                  onClick={sessionClaimedInView ? handleStartNewTeachingTurn : handleCompleteTeachingSession}
                  className="px-4 py-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-black flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Coins className="w-3.5 h-3.5" />
                  <span>
                    {sessionClaimedInView
                      ? t('Dạy lượt mới (+100 vàng)', 'New Session (+100 Gold)')
                      : t('Xong bài dạy (+100 vàng)', 'Finish Teaching (+100 Gold)')}
                  </span>
                </button>
              </div>
            </div>

            <textarea
              value={code}
              onChange={(e) => setCode(e.target.value)}
              spellCheck={false}
              aria-label="Python data connection code editor"
              className="w-full flex-1 min-h-[280px] p-4 rounded-2xl bg-slate-900 border border-slate-800 text-emerald-300 font-mono text-sm leading-relaxed focus:outline-none focus:ring-2 focus:ring-indigo-500 resize-y"
              placeholder='import sqlite3'
            />
          </div>

          {/* Output Console */}
          <div className="rounded-2xl bg-black/70 border border-slate-800 p-4 space-y-2">
            <div className="text-[11px] font-bold text-slate-400 flex items-center justify-between">
              <span>{t('Kết quả thực thi kết nối dữ liệu (Console)', 'Data Connection Output (Console)')}</span>
              <span className="text-emerald-400 font-semibold">
                {t('Thực hành tự do • Không chấm điểm trắc nghiệm', 'Free Practice • No Quiz')}
              </span>
            </div>

            {!runResult ? (
              <p className="text-xs font-mono text-slate-500">
                {t(
                  'Nhấn "Chạy Code Minh Họa (Run)" để xem Python kết nối Database / JSON / CSV trực tiếp...',
                  'Click "Run Demo" to watch Python connect to Database / JSON / CSV live...'
                )}
              </p>
            ) : !runResult.success ? (
              <div className="space-y-1">
                {runResult.outputLines.map((line, i) => (
                  <div key={i} className="font-mono text-xs text-slate-200">
                    {line}
                  </div>
                ))}
                <div className="font-mono text-xs text-rose-400 font-bold">
                  Error: {runResult.errorMessage}
                </div>
              </div>
            ) : runResult.outputLines.length === 0 ? (
              <p className="text-xs font-mono text-slate-400">
                {t(
                  '(Code kết nối chạy xong, hãy dùng print(...) để in dữ liệu ra xem nhé.)',
                  '(Code ran cleanly — add print(...) to inspect the fetched data.)'
                )}
              </p>
            ) : (
              <div className="space-y-1 font-mono text-sm text-sky-300">
                {runResult.outputLines.map((line, idx) => (
                  <div key={idx} className="flex items-start gap-2">
                    <span className="text-slate-600 select-none">&gt;</span>
                    <span>{line}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
