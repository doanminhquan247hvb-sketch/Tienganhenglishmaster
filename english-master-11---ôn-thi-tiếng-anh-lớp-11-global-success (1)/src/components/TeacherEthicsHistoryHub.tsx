import React, { useEffect, useMemo, useRef, useState } from 'react';
import JSZip from 'jszip';
import {
  FileText,
  Search,
  Filter,
  Upload,
  ShieldAlert,
  Calendar,
  UserCheck,
  AlertTriangle,
  Eye,
  Trash2,
  FileCheck2,
  Lock,
  ArrowUpDown,
  RefreshCw,
} from 'lucide-react';
import { NUMBER_CHALLENGE_ADMIN_EMAIL } from '../data/numberChallengeSeason3';
import { LATEST_SITE_CODE, OFFICIAL_STATUS_NOTICE } from '../data/updateReleases';

export interface TeacherViolationRecord {
  id: string;
  teacherName: string;
  violationDate: string;
  violationContent: string;
  deductedPointsText: string;
  deductedPointsValue: number | null;
  sourceRowIndex: number;
}

export interface TeacherEthicsState {
  schemaVersion: number;
  sourceFileName: string | null;
  importedAt: string | null;
  importedByEmail: string | null;
  note: string;
  rawDocumentLines: string[];
  records: TeacherViolationRecord[];
}

interface TeacherEthicsHistoryHubProps {
  verifiedGoogleEmail: string | null;
  getFirebaseIdToken: () => Promise<string | null>;
}

const EMPTY_STATE: TeacherEthicsState = {
  schemaVersion: 1,
  sourceFileName: null,
  importedAt: null,
  importedByEmail: null,
  note: 'Chưa có tệp Word (.docx) nào được nạp vào hệ thống. Hệ thống không tự tạo dữ liệu giả; vui lòng tải tệp Word gốc để đọc chính xác nội dung và số điểm.',
  rawDocumentLines: [],
  records: [],
};

function decodeXmlText(str: string): string {
  return (str || '')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#x([0-9a-fA-F]+);/g, (_m, hex) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_m, dec) => String.fromCodePoint(parseInt(dec, 10)));
}

function normalizeHeader(s: string): string {
  return (s || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .trim();
}

function extractParagraphText(pXml: string): string {
  const normalized = pXml
    .replace(/<w:tab[^>]*\/>/g, '\t')
    .replace(/<w:(br|cr)[^>]*\/>/g, '\n');
  const parts: string[] = [];
  const regex = /<w:t(?:\s[^>]*)?>([\s\S]*?)<\/w:t>/g;
  let m: RegExpExecArray | null;
  while ((m = regex.exec(normalized)) !== null) {
    parts.push(decodeXmlText(m[1]));
  }
  return parts.join('').replace(/\s+/g, ' ').trim();
}

function parseDeductedValue(pointsText: string): number | null {
  const cleaned = String(pointsText || '').replace(',', '.');
  const match = cleaned.match(/[-+]?\d+(?:\.\d+)?/);
  if (!match) return null;
  const num = Number(match[0]);
  return Number.isFinite(num) ? Math.abs(num) : null;
}

async function parseDocxLocally(file: File): Promise<{
  records: TeacherViolationRecord[];
  rawDocumentLines: string[];
}> {
  const buf = await file.arrayBuffer();
  const zip = await JSZip.loadAsync(buf);
  const docFile = zip.file('word/document.xml');
  if (!docFile) {
    throw new Error('File Word (.docx) không hợp lệ (không tìm thấy word/document.xml).');
  }
  const xml = await docFile.async('string');
  const rawDocumentLines: string[] = [];
  const records: TeacherViolationRecord[] = [];
  let rowCounter = 0;

  const tblRegex = /<w:tbl\b[^>]*>([\s\S]*?)<\/w:tbl>/g;
  let tblMatch: RegExpExecArray | null;
  while ((tblMatch = tblRegex.exec(xml)) !== null) {
    const tblXml = tblMatch[1];
    const rows: string[][] = [];
    const trRegex = /<w:tr\b[^>]*>([\s\S]*?)<\/w:tr>/g;
    let trMatch: RegExpExecArray | null;
    while ((trMatch = trRegex.exec(tblXml)) !== null) {
      const cells: string[] = [];
      const tcRegex = /<w:tc\b[^>]*>([\s\S]*?)<\/w:tc>/g;
      let tcMatch: RegExpExecArray | null;
      while ((tcMatch = tcRegex.exec(trMatch[1])) !== null) {
        const pTexts: string[] = [];
        const pRegex = /<w:p\b[^>]*>([\s\S]*?)<\/w:p>/g;
        let pMatch: RegExpExecArray | null;
        while ((pMatch = pRegex.exec(tcMatch[1])) !== null) {
          const text = extractParagraphText(pMatch[1]);
          if (text) pTexts.push(text);
        }
        cells.push(pTexts.join(' ').trim());
      }
      if (cells.some((c) => c.length > 0)) {
        rows.push(cells);
        rawDocumentLines.push(cells.join(' | '));
      }
    }

    if (rows.length === 0) continue;
    const headerNorm = rows[0].map(normalizeHeader);
    const hasHeader = headerNorm.some(
      (h) =>
        h.includes('giao vien') ||
        h.includes('thay co') ||
        h.includes('ho ten') ||
        h.includes('ngay') ||
        h.includes('vi pham') ||
        h.includes('diem')
    );

    let sttCol = -1;
    let nameCol = -1;
    let dateCol = -1;
    let contentCol = -1;
    let pointsCol = -1;

    if (hasHeader) {
      headerNorm.forEach((h, idx) => {
        if (h === 'stt' || h === 'tt' || h.includes('so thu tu')) sttCol = idx;
        else if (
          nameCol === -1 &&
          (h.includes('giao vien') || h.includes('thay co') || h.includes('ho ten') || h.includes('ten gv') || h === 'ten')
        ) {
          nameCol = idx;
        } else if (dateCol === -1 && (h.includes('ngay') || h.includes('thoi gian'))) {
          dateCol = idx;
        } else if (pointsCol === -1 && (h.includes('diem') || h.includes('tru'))) {
          pointsCol = idx;
        } else if (contentCol === -1 && (h.includes('noi dung') || h.includes('vi pham') || h.includes('ly do') || h.includes('mo ta'))) {
          contentCol = idx;
        }
      });
    }

    for (let i = hasHeader ? 1 : 0; i < rows.length; i++) {
      const cells = rows[i];
      if (cells.length < 2) continue;
      let teacherName = '';
      let violationDate = '';
      let violationContent = '';
      let deductedPointsText = '';

      if (hasHeader && nameCol !== -1) {
        teacherName = cells[nameCol] || '';
        violationDate = dateCol !== -1 ? cells[dateCol] || '' : '';
        violationContent = contentCol !== -1 ? cells[contentCol] || '' : '';
        deductedPointsText = pointsCol !== -1 ? cells[pointsCol] || '' : '';

        const used = new Set([sttCol, nameCol, dateCol, contentCol, pointsCol].filter((c) => c >= 0));
        const unused = cells.filter((_c, idx) => !used.has(idx)).filter(Boolean);
        if (!violationDate && unused.length > 0) violationDate = unused.shift() || '';
        if (!violationContent && unused.length > 0) violationContent = unused.shift() || '';
        if (!deductedPointsText && unused.length > 0) deductedPointsText = unused.shift() || '';
      } else {
        const offset = /^\d+\.?$/.test(cells[0]?.trim() || '') && cells.length >= 5 ? 1 : 0;
        teacherName = cells[offset] || '';
        violationDate = cells[offset + 1] || '';
        violationContent = cells[offset + 2] || '';
        deductedPointsText = cells[offset + 3] || '';
      }

      if (!teacherName && !violationContent) continue;
      rowCounter += 1;
      records.push({
        id: `local-ethics-${Date.now()}-${rowCounter}`,
        teacherName: teacherName.trim(),
        violationDate: violationDate.trim(),
        violationContent: violationContent.trim(),
        deductedPointsText: deductedPointsText.trim(),
        deductedPointsValue: parseDeductedValue(deductedPointsText),
        sourceRowIndex: rowCounter,
      });
    }
  }

  const xmlNoTbl = xml.replace(/<w:tbl\b[^>]*>[\s\S]*?<\/w:tbl>/g, '');
  const pRegex = /<w:p\b[^>]*>([\s\S]*?)<\/w:p>/g;
  let pMatch: RegExpExecArray | null;
  while ((pMatch = pRegex.exec(xmlNoTbl)) !== null) {
    const line = extractParagraphText(pMatch[1]);
    if (!line) continue;
    rawDocumentLines.push(line);
    if (records.length === 0 && (line.includes('|') || line.includes('\t'))) {
      const parts = line.split(/\||\t/).map((s) => s.trim());
      if (parts.length >= 3) {
        const norm0 = normalizeHeader(parts[0]);
        if (norm0 === 'stt' || norm0.includes('giao vien') || norm0.includes('ten')) continue;
        const offset = /^\d+\.?$/.test(parts[0]) && parts.length >= 5 ? 1 : 0;
        const teacherName = parts[offset] || '';
        const violationDate = parts[offset + 1] || '';
        const violationContent = parts[offset + 2] || '';
        const deductedPointsText = parts[offset + 3] || '';
        if (teacherName || violationContent) {
          rowCounter += 1;
          records.push({
            id: `local-ethics-p-${Date.now()}-${rowCounter}`,
            teacherName,
            violationDate,
            violationContent,
            deductedPointsText,
            deductedPointsValue: parseDeductedValue(deductedPointsText),
            sourceRowIndex: rowCounter,
          });
        }
      }
    }
  }

  return { records, rawDocumentLines };
}

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const res = String(reader.result || '');
      resolve(res.replace(/^data:[^;]+;base64,/i, ''));
    };
    reader.onerror = () => reject(new Error('Không thể đọc tệp từ máy tính.'));
    reader.readAsDataURL(file);
  });
}

export const TeacherEthicsHistoryHub: React.FC<TeacherEthicsHistoryHubProps> = ({
  verifiedGoogleEmail,
  getFirebaseIdToken,
}) => {
  const [state, setState] = useState<TeacherEthicsState>(EMPTY_STATE);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isUploading, setIsUploading] = useState<boolean>(false);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedTeacher, setSelectedTeacher] = useState<string>('ALL');
  const [sortOrder, setSortOrder] = useState<'original' | 'points_desc'>('original');
  const [showRawDocument, setShowRawDocument] = useState<boolean>(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err' | 'info'; text: string } | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const isAdmin =
    Boolean(verifiedGoogleEmail) &&
    verifiedGoogleEmail?.trim().toLowerCase() === NUMBER_CHALLENGE_ADMIN_EMAIL.toLowerCase();

  const loadFromServer = async () => {
    setIsLoading(true);
    try {
      const resp = await fetch('/api/teacher-ethics');
      if (resp.ok) {
        const data = await resp.json();
        if (data?.state) {
          setState(data.state);
        }
      }
    } catch {
      // keep current state gracefully
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadFromServer();
  }, []);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (!file.name.toLowerCase().endsWith('.docx')) {
      setFeedback({
        type: 'err',
        text: 'Vui lòng chọn đúng tệp Word định dạng .docx để đọc nguyên bản nội dung và số điểm.',
      });
      return;
    }

    setIsUploading(true);
    setFeedback(null);

    try {
      const idToken = await getFirebaseIdToken();
      if (idToken) {
        const base64 = await fileToBase64(file);
        const resp = await fetch('/api/teacher-ethics/import-docx', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${idToken}`,
          },
          body: JSON.stringify({
            fileName: file.name,
            fileBase64: base64,
          }),
        });
        const data = await resp.json();
        if (resp.ok && data?.state) {
          setState(data.state);
          setSelectedTeacher('ALL');
          setFeedback({
            type: 'ok',
            text: `Đã đọc và lưu nguyên bản ${data.state.records.length} bản ghi từ "${file.name}" lên hệ thống (không chỉnh sửa số điểm hay nội dung gốc).`,
          });
          setIsUploading(false);
          return;
        }
        // If forbidden/unauthorized on server, fall through to read-only local preview if user only wants to inspect
        if (resp.status !== 401 && resp.status !== 403) {
          throw new Error(data?.error || 'Không thể nạp file Word lên máy chủ.');
        }
      }

      // Read-only in-browser Word parsing fallback (so authorized viewer can inspect .docx immediately without altering anything)
      const localParsed = await parseDocxLocally(file);
      setState({
        schemaVersion: 1,
        sourceFileName: file.name,
        importedAt: new Date().toISOString(),
        importedByEmail: verifiedGoogleEmail || 'Xem trực tiếp từ tệp đã chọn',
        note: `Đang hiển thị nguyên bản ${localParsed.records.length} dòng đọc từ "${file.name}" trong phiên hiện tại. Đăng nhập Google quản trị/giáo viên được phân quyền để lưu cố định lên máy chủ.`,
        rawDocumentLines: localParsed.rawDocumentLines,
        records: localParsed.records,
      });
      setSelectedTeacher('ALL');
      setFeedback({
        type: 'info',
        text: `Đã đọc nguyên bản ${localParsed.records.length} dòng từ "${file.name}" (chế độ chỉ đọc trong phiên; đăng nhập Google quản trị để lưu vĩnh viễn lên máy chủ).`,
      });
    } catch (err: any) {
      setFeedback({
        type: 'err',
        text: err?.message || 'Lỗi khi đọc tệp Word (.docx).',
      });
    } finally {
      setIsUploading(false);
    }
  };

  const handleClearData = async () => {
    setFeedback(null);
    try {
      const idToken = await getFirebaseIdToken();
      if (!idToken) {
        setState(EMPTY_STATE);
        return;
      }
      const resp = await fetch('/api/teacher-ethics', {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${idToken}` },
      });
      const data = await resp.json();
      if (!resp.ok) {
        throw new Error(data?.error || 'Không có quyền xóa dữ liệu.');
      }
      setState(data.state || EMPTY_STATE);
      setSelectedTeacher('ALL');
      setFeedback({ type: 'info', text: 'Đã xóa dữ liệu tạm thời — sẵn sàng nạp file Word (.docx) mới.' });
    } catch (err: any) {
      setFeedback({ type: 'err', text: err?.message || 'Không thể đặt lại dữ liệu.' });
    }
  };

  const distinctTeachers = useMemo(() => {
    const names = Array.from(
      new Set(state.records.map((r) => r.teacherName.trim()).filter(Boolean))
    );
    return names.sort((a, b) => a.localeCompare(b, 'vi'));
  }, [state.records]);

  const filteredRecords = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = state.records.filter((rec) => {
      if (selectedTeacher !== 'ALL' && rec.teacherName.trim() !== selectedTeacher) {
        return false;
      }
      if (!q) return true;
      return (
        rec.teacherName.toLowerCase().includes(q) ||
        rec.violationDate.toLowerCase().includes(q) ||
        rec.violationContent.toLowerCase().includes(q) ||
        rec.deductedPointsText.toLowerCase().includes(q)
      );
    });
    if (sortOrder === 'points_desc') {
      return [...list].sort(
        (a, b) => (b.deductedPointsValue ?? -1) - (a.deductedPointsValue ?? -1)
      );
    }
    return list;
  }, [state.records, searchQuery, selectedTeacher, sortOrder]);

  const totalDeductedPoints = useMemo(() => {
    return filteredRecords.reduce((acc, r) => acc + (r.deductedPointsValue ?? 0), 0);
  }, [filteredRecords]);

  return (
    <div className="max-w-6xl mx-auto py-8 px-4 sm:px-6 lg:px-8 space-y-6">
      {/* Header */}
      <div className="rounded-3xl bg-white border border-slate-200 p-6 sm:p-7 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-5">
        <div className="space-y-2 max-w-3xl">
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600 font-semibold">
            <span className="font-bold text-slate-900">Lịch sử giáo dục / giáo viên</span>
            <span aria-hidden="true">/</span>
            <span>{LATEST_SITE_CODE}</span>
            <span aria-hidden="true">·</span>
            <span>{OFFICIAL_STATUS_NOTICE}</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
            Lịch Sử Giáo Viên Vi Phạm Đạo Đức
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
            Hiển thị nguyên bản tên giáo viên, ngày vi phạm, nội dung vi phạm và số điểm bị trừ từ file Word gốc.
            Dữ liệu chỉ đọc — hệ thống khóa chỉnh sửa để bảo toàn chính xác 100% số điểm và nội dung trong tài liệu gốc.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <input
            ref={fileInputRef}
            type="file"
            accept=".docx"
            onChange={handleFileChange}
            className="hidden"
          />
          <button
            type="button"
            disabled={isUploading}
            onClick={() => fileInputRef.current?.click()}
            className="px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs flex items-center gap-2 shadow-xs transition-colors cursor-pointer disabled:opacity-60"
          >
            <Upload className="w-4 h-4" />
            <span>{isUploading ? 'Đang đọc file Word...' : 'Nạp file Word (.docx)'}</span>
          </button>

          <button
            type="button"
            onClick={loadFromServer}
            className="px-3.5 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
            <span>Làm mới</span>
          </button>

          {isAdmin && state.sourceFileName && (
            <button
              type="button"
              onClick={handleClearData}
              className="px-3.5 py-2.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 font-bold text-xs flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Xóa dữ liệu cũ</span>
            </button>
          )}
        </div>
      </div>

      {feedback && (
        <div
          className={`rounded-2xl p-4 border text-xs font-semibold flex items-start gap-2.5 ${
            feedback.type === 'ok'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : feedback.type === 'err'
              ? 'bg-rose-50 border-rose-200 text-rose-900'
              : 'bg-sky-50 border-sky-200 text-sky-900'
          }`}
        >
          {feedback.type === 'err' ? (
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          ) : (
            <FileCheck2 className="w-4 h-4 shrink-0 mt-0.5" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      {/* Read-only document integrity & source metadata bar */}
      <div className="rounded-2xl bg-slate-900 text-slate-100 px-5 py-4 flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex flex-wrap items-center gap-3">
          <span className="inline-flex items-center gap-1.5 font-bold text-amber-300">
            <Lock className="w-3.5 h-3.5" />
            <span>Nguyên bản tài liệu gốc (Chỉ đọc)</span>
          </span>
          <span className="text-slate-500">·</span>
          <span>
            Tệp nguồn:{' '}
            <strong className="text-white">
              {state.sourceFileName || 'Chưa nạp file Word (.docx)'}
            </strong>
          </span>
          {state.importedAt && (
            <>
              <span className="text-slate-500">·</span>
              <span className="text-slate-300 tabular-nums">
                Cập nhật: {new Date(state.importedAt).toLocaleString('vi-VN')}
              </span>
            </>
          )}
        </div>
        {state.rawDocumentLines.length > 0 && (
          <button
            type="button"
            onClick={() => setShowRawDocument((v) => !v)}
            className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white font-bold text-[11px] flex items-center gap-1.5 cursor-pointer"
          >
            <Eye className="w-3.5 h-3.5" />
            <span>{showRawDocument ? 'Ẩn văn bản Word gốc' : `Xem văn bản Word gốc (${state.rawDocumentLines.length} dòng)`}</span>
          </button>
        )}
      </div>

      {/* Summary metrics (tabular-nums) */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-2xl bg-white border border-slate-200 p-5 space-y-1">
          <div className="text-xs font-semibold text-slate-500">Tổng số lượt vi phạm đang hiển thị</div>
          <div className="text-2xl font-black text-slate-900 tabular-nums">
            {filteredRecords.length}
            <span className="text-xs font-normal text-slate-500 ml-1.5">bản ghi</span>
          </div>
        </div>
        <div className="rounded-2xl bg-white border border-slate-200 p-5 space-y-1">
          <div className="text-xs font-semibold text-slate-500">Số giáo viên trong danh sách</div>
          <div className="text-2xl font-black text-slate-900 tabular-nums">
            {selectedTeacher === 'ALL' ? distinctTeachers.length : filteredRecords.length > 0 ? 1 : 0}
            <span className="text-xs font-normal text-slate-500 ml-1.5">giáo viên</span>
          </div>
        </div>
        <div className="rounded-2xl bg-white border border-slate-200 p-5 space-y-1">
          <div className="text-xs font-semibold text-slate-500">Tổng số điểm bị trừ (theo tài liệu)</div>
          <div className="text-2xl font-black text-rose-700 tabular-nums">
            {filteredRecords.length > 0 ? totalDeductedPoints : 0}
            <span className="text-xs font-normal text-slate-500 ml-1.5">điểm</span>
          </div>
        </div>
      </div>

      {/* Search & Filter Toolbar */}
      <div className="rounded-2xl bg-white border border-slate-200 p-4 flex flex-col md:flex-row items-stretch md:items-center gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Tìm kiếm theo tên giáo viên, ngày vi phạm, nội dung vi phạm hoặc số điểm bị trừ..."
            className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 text-xs font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <div className="flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-xs">
            <Filter className="w-3.5 h-3.5 text-slate-500" />
            <select
              value={selectedTeacher}
              onChange={(e) => setSelectedTeacher(e.target.value)}
              aria-label="Lọc theo giáo viên"
              className="bg-transparent font-bold text-slate-800 focus:outline-none text-xs"
            >
              <option value="ALL">Tất cả giáo viên ({distinctTeachers.length})</option>
              {distinctTeachers.map((teacher) => (
                <option key={teacher} value={teacher}>
                  {teacher}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={() =>
              setSortOrder((prev) => (prev === 'original' ? 'points_desc' : 'original'))
            }
            className="px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-bold text-xs flex items-center gap-1.5 cursor-pointer"
          >
            <ArrowUpDown className="w-3.5 h-3.5 text-slate-500" />
            <span>{sortOrder === 'original' ? 'Thứ tự tài liệu gốc' : 'Điểm trừ nhiều nhất'}</span>
          </button>
        </div>
      </div>

      {/* Main Table or Honest Empty State */}
      {isLoading ? (
        <div className="rounded-3xl bg-white border border-slate-200 p-10 text-center text-xs text-slate-500 font-semibold">
          Đang tải dữ liệu lịch sử giáo viên vi phạm đạo đức...
        </div>
      ) : state.records.length === 0 ? (
        <div className="rounded-3xl bg-white border border-slate-200 p-8 sm:p-10 text-center space-y-4">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-amber-50 border border-amber-200 flex items-center justify-center text-amber-700">
            <FileText className="w-7 h-7" />
          </div>
          <div className="space-y-1.5 max-w-xl mx-auto">
            <h2 className="text-lg font-black text-slate-900">
              Chưa tìm thấy tệp Word (.docx) lịch sử giáo viên trong hệ thống
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
              {state.note} Tệp Word bạn nhắc hiện chưa được đính kèm trong tin nhắn, vì vậy hệ thống giữ nguyên trạng thái trống (không tự bịa số điểm hay nội dung).
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs flex items-center gap-2 cursor-pointer"
            >
              <Upload className="w-4 h-4" />
              <span>Chọn tệp Word (.docx) ngay</span>
            </button>
          </div>
          <p className="text-[11px] text-slate-500 max-w-lg mx-auto">
            Hỗ trợ bảng Word có các cột: Tên giáo viên · Ngày vi phạm · Nội dung vi phạm · Số điểm bị trừ (giữ nguyên 100% số điểm và câu chữ gốc).
          </p>
        </div>
      ) : filteredRecords.length === 0 ? (
        <div className="rounded-3xl bg-white border border-slate-200 p-8 text-center space-y-2">
          <ShieldAlert className="w-8 h-8 text-slate-400 mx-auto" />
          <p className="text-sm font-bold text-slate-800">Không tìm thấy bản ghi khớp bộ lọc hiện tại</p>
          <p className="text-xs text-slate-500">Thử xóa từ khóa tìm kiếm hoặc chọn &ldquo;Tất cả giáo viên&rdquo;.</p>
        </div>
      ) : (
        <div className="rounded-3xl bg-white border border-slate-200 overflow-hidden shadow-2xs">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold text-slate-600 uppercase tracking-wider">
                  <th className="py-3.5 px-4 w-14 text-center">STT</th>
                  <th className="py-3.5 px-4">Tên giáo viên</th>
                  <th className="py-3.5 px-4 whitespace-nowrap">Ngày vi phạm</th>
                  <th className="py-3.5 px-4">Nội dung vi phạm</th>
                  <th className="py-3.5 px-4 text-right whitespace-nowrap">Số điểm bị trừ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {filteredRecords.map((rec, idx) => (
                  <tr key={rec.id} className="hover:bg-slate-50/80 transition-colors align-top">
                    <td className="py-3.5 px-4 text-center font-mono text-slate-500 tabular-nums">
                      {idx + 1}
                    </td>
                    <td className="py-3.5 px-4 font-bold text-slate-900">
                      <div className="flex items-center gap-2">
                        <UserCheck className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
                        <span>{rec.teacherName || '—'}</span>
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-slate-700 font-mono tabular-nums whitespace-nowrap">
                      <div className="flex items-center gap-1.5">
                        <Calendar className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        <span>{rec.violationDate || '—'}</span>
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-slate-700 leading-relaxed max-w-md">
                      {rec.violationContent || '—'}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono font-black text-rose-700 tabular-nums whitespace-nowrap">
                      {rec.deductedPointsText || '0'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Raw Original Word Document Lines Drawer */}
      {showRawDocument && state.rawDocumentLines.length > 0 && (
        <div className="rounded-3xl bg-slate-950 text-slate-200 border border-slate-800 p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-black text-amber-300 uppercase tracking-wider">
              Nguyên Văn Tài Liệu Word Gốc ({state.sourceFileName})
            </h3>
            <span className="text-[11px] text-slate-400">
              {state.rawDocumentLines.length} dòng · Chỉ đọc
            </span>
          </div>
          <div className="max-h-72 overflow-y-auto space-y-1.5 pr-2 font-mono text-xs leading-relaxed">
            {state.rawDocumentLines.map((line, i) => (
              <div key={i} className="px-3 py-1.5 rounded-lg bg-white/5 border border-white/10">
                <span className="text-slate-500 mr-2 select-none">{i + 1}.</span>
                <span>{line}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
