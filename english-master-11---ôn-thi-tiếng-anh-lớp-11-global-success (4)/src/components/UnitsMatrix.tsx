import React, { useState } from 'react';
import {
  BookOpen,
  GraduationCap,
  PlayCircle,
  RefreshCw,
} from 'lucide-react';
import { GLOBAL_SUCCESS_UNITS } from '../data/curriculum';
import { GRADE_8_UNITS, GRADE_9_UNITS, GRADE_12_UNITS } from '../data/multiGradeCurriculum';
import { getStoredQuestionBank } from '../services/storage';
import { AppGrade, Question } from '../types';

interface UnitsMatrixProps {
  onStartUnitExam: (unitNumber: number, title: string, questions: Question[]) => void;
  onOpenVocabulary: () => void;
  onOpenGrammar: () => void;
  activeGrade?: AppGrade;
  onSwitchGrade?: (grade: AppGrade) => void;
}

export const UnitsMatrix: React.FC<UnitsMatrixProps> = ({
  onStartUnitExam,
  onOpenVocabulary,
  onOpenGrammar,
  activeGrade,
  onSwitchGrade,
}) => {
  const [localGrade, setLocalGrade] = useState<AppGrade>(11);
  const currentGrade = activeGrade ?? localGrade;

  const handleGradeChange = (g: AppGrade) => {
    setLocalGrade(g);
    onSwitchGrade?.(g);
  };

  const currentUnits =
    currentGrade === 8
      ? GRADE_8_UNITS
      : currentGrade === 9
      ? GRADE_9_UNITS
      : currentGrade === 12
      ? GRADE_12_UNITS
      : GLOBAL_SUCCESS_UNITS;

  const handleLaunchUnitQuiz = (unitNum: number, unitTitle: string) => {
    const bank = getStoredQuestionBank();
    const gradePool = bank.filter((q) => (q.grade || 11) === currentGrade);
    let unitQuestions = gradePool.filter((q) => q.unit === unitNum);

    if (unitQuestions.length < 5) {
      const othersInGrade = gradePool.filter((q) => !unitQuestions.some((u) => u.id === q.id));
      unitQuestions = [...unitQuestions, ...othersInGrade.slice(0, Math.max(0, 10 - unitQuestions.length))];
    }

    if (unitQuestions.length === 0) {
      unitQuestions = bank.slice(0, 15);
    }

    onStartUnitExam(
      unitNum,
      `Tiếng Anh ${currentGrade} - Unit ${unitNum}: ${unitTitle} (${unitQuestions.length} câu)`,
      unitQuestions
    );
  };

  return (
    <div className="max-w-7xl mx-auto py-8 px-4 sm:px-6 lg:px-8 space-y-8">
      {/* Header + Multi-Grade Switcher */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-indigo-100 text-indigo-800 text-xs font-bold mb-2">
            <BookOpen className="w-3.5 h-3.5" />
            Tiếng Anh {currentGrade} - Global Success ({currentUnits.length} Units)
          </div>
          <h1 className="text-2xl sm:text-3xl font-black text-gray-900 tracking-tight">
            Hệ Thống {currentUnits.length} Unit Toàn Năm Học (Lớp {currentGrade})
          </h1>
          <p className="text-xs sm:text-sm text-gray-500 mt-1">
            {currentGrade === 8 || currentGrade === 9
              ? `Học kì 1 (Unit 1 – Unit 6) • Học kì 2 (Unit 7 – Unit 12) • Full 12 Unit Global Success Lớp ${currentGrade}`
              : 'Học kì 1 (Unit 1 – Unit 5) • Học kì 2 (Unit 6 – Unit 10)'}
          </p>
        </div>

        {/* Bộ chọn Khối lớp 8 / 9 (Mới) / 11 / 12 */}
        <div className="p-2 rounded-2xl bg-white border-2 border-indigo-200 shadow-xs flex flex-wrap items-center gap-1.5 self-start">
          <span className="text-[11px] font-black text-indigo-900 px-2 flex items-center gap-1">
            <RefreshCw className="w-3.5 h-3.5 text-indigo-600" />
            <span>Chọn khối lớp:</span>
          </span>
          {([
            { grade: 8 as const, label: 'Lớp 8 (12 Unit)' },
            { grade: 9 as const, label: 'Lớp 9 (Mới • 12 Unit)' },
            { grade: 11 as const, label: 'Lớp 11 (10 Unit)' },
            { grade: 12 as const, label: 'Lớp 12 (10 Unit)' },
          ]).map((opt) => (
            <button
              key={opt.grade}
              type="button"
              onClick={() => handleGradeChange(opt.grade)}
              className={`px-3 py-1.5 rounded-xl text-xs font-extrabold transition-all ${
                currentGrade === opt.grade
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'bg-slate-100 text-slate-700 hover:bg-indigo-50 hover:text-indigo-700'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* Grid of Units */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {currentUnits.map((unit) => (
          <div
            key={unit.number}
            className="p-6 rounded-3xl bg-white border border-gray-200 hover:border-indigo-400 hover:shadow-md transition-all flex flex-col justify-between space-y-5"
          >
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-black px-2.5 py-1 rounded-lg bg-indigo-600 text-white">
                  Unit {unit.number}
                </span>
                <span className="text-xs font-semibold text-gray-500">
                  Học kì {unit.semester}
                </span>
              </div>

              <div>
                <h3 className="text-lg font-black text-gray-900">{unit.title}</h3>
                <h4 className="text-xs font-medium text-indigo-600 mt-0.5">
                  {unit.vietnameseTitle}
                </h4>
              </div>

              {/* Grammar focus */}
              <div className="p-3.5 rounded-2xl bg-gray-50 border border-gray-100 space-y-1">
                <div className="text-[11px] font-bold text-gray-700 flex items-center gap-1.5 uppercase">
                  <GraduationCap className="w-3.5 h-3.5 text-indigo-600" />
                  <span>Trọng tâm ngữ pháp:</span>
                </div>
                <p className="text-xs font-semibold text-indigo-950">
                  {unit.grammarFocus}
                </p>
                <p className="text-[11px] text-gray-500 line-clamp-2">
                  {unit.grammarDescription}
                </p>
              </div>

              {/* Vocab Tags */}
              <div className="space-y-1.5">
                <div className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">
                  Từ vựng nổi bật:
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {unit.vocabularyTopics.map((tag, i) => (
                    <span
                      key={i}
                      className="text-[10px] font-medium bg-purple-50 text-purple-800 px-2 py-0.5 rounded-md"
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              </div>
            </div>

            {/* Action Buttons */}
            <div className="pt-3 border-t border-gray-100 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <button
                  onClick={onOpenVocabulary}
                  className="text-xs font-bold text-gray-600 hover:text-indigo-600"
                >
                  Từ vựng
                </button>
                <span className="text-gray-300">•</span>
                <button
                  onClick={onOpenGrammar}
                  className="text-xs font-bold text-gray-600 hover:text-indigo-600"
                >
                  Lý thuyết
                </button>
              </div>

              <button
                onClick={() => handleLaunchUnitQuiz(unit.number, unit.title)}
                className="py-2 px-3.5 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-bold text-xs flex items-center gap-1.5 transition-colors"
              >
                <PlayCircle className="w-4 h-4" />
                <span>Làm bài tập Unit {unit.number}</span>
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
