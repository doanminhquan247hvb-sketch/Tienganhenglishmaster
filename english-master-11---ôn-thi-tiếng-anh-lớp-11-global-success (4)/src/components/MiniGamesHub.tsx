import React from 'react';
import { Grid, Sparkles, Flame, Gamepad2 } from 'lucide-react';
import { AppGrade, StudentProfile } from '../types';
import { ImagePuzzleMinigame } from './ImagePuzzleMinigame';
import { IQBettingMinigame } from './IQBettingMinigame';
import { BingoMinigame } from './BingoMinigame';
import { useUiLanguage } from '../utils/i18n';

export type MiniGameChildId = 'puzzle_6x6' | 'bingo_3x3' | 'iq_arena';

interface MiniGamesHubProps {
  profile: StudentProfile;
  onRefreshProfile: () => void;
  activeGame: MiniGameChildId;
  onSelectGame: (game: MiniGameChildId) => void;
  activeGrade?: AppGrade;
}

export const MiniGamesHub: React.FC<MiniGamesHubProps> = ({
  profile,
  onRefreshProfile,
  activeGame,
  onSelectGame,
  activeGrade = 11,
}) => {
  const { t } = useUiLanguage();

  const childGames: Array<{
    id: MiniGameChildId;
    label: string;
    subtitle: string;
    badge: string;
    isClosed?: boolean;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    {
      id: 'puzzle_6x6',
      label: t('Sắp xếp hình 6x6', '6x6 Image Puzzle'),
      subtitle: t(
        'Dễ 14 phút / Khó 12 phút • Lớp 8, 9, 11, 12 + Ảnh mới gửi',
        'Easy 14m / Hard 12m • Grades 8, 9, 11, 12 + New Photos'
      ),
      badge: t('Dễ 14p / Khó 12p', '14m / 12m'),
      icon: Grid,
    },
    {
      id: 'bingo_3x3',
      label: t('Bingo 3x3 (Đấu Trường 9 Ô)', 'Bingo 3x3 Arena'),
      subtitle: t(
        'Tạm thời đóng cửa bảo trì do chưa ổn định quá nhiều',
        'Temporarily closed for stability maintenance'
      ),
      badge: t('Tạm đóng', 'Closed'),
      isClosed: true,
      icon: Sparkles,
    },
    {
      id: 'iq_arena',
      label: t('Đấu trường IQ', 'IQ Battle Arena'),
      subtitle: t(
        'Chọn theo lớp (8, 9, 11, 12) + Nhạc đấu trường • Đạt 20 điểm (+16 ELO)',
        'Grade Filter + Arena Music • Reach 20 pts (+16 ELO)'
      ),
      badge: '+16 ELO',
      icon: Flame,
    },
  ];

  return (
    <div className="space-y-6">
      {/* Parent Mini-game Header & Child Game Selector */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6">
        <div className="bg-white rounded-3xl border border-indigo-100 shadow-sm p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2.5">
              <div className="w-10 h-10 rounded-2xl bg-indigo-600 text-white flex items-center justify-center shadow-sm">
                <Gamepad2 className="w-5 h-5" />
              </div>
              <div>
                <h1 className="text-lg sm:text-xl font-black text-slate-900 leading-tight">
                  {t(
                    'Mini-game Học Tiếng Anh (Lớp 8 • 9 • 11 • 12)',
                    'English Learning Mini-Games (Grades 8 • 9 • 11 • 12)'
                  )}
                </h1>
                <p className="text-xs text-slate-500 font-medium">
                  {t(
                    'Sắp xếp hình 6x6 (Dễ 14p / Khó 12p) hoặc Đấu trường IQ (+ Nhạc) • Bingo 3x3 tạm đóng bảo trì',
                    '6x6 Image Puzzle (Easy 14m / Hard 12m) or IQ Battle Arena • Bingo 3x3 temporarily closed'
                  )}
                </p>
              </div>
            </div>

            <div className="text-xs font-bold text-indigo-800 bg-indigo-50 px-3 py-1.5 rounded-xl border border-indigo-200 tabular-nums">
              {profile.elo ?? 1300} ELO
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {childGames.map((game) => {
              const Icon = game.icon;
              const isSelected = activeGame === game.id;
              return (
                <button
                  key={game.id}
                  type="button"
                  onClick={() => onSelectGame(game.id)}
                  className={`p-3.5 rounded-2xl border text-left transition-all flex items-start gap-3 ${
                    isSelected
                      ? game.isClosed
                        ? 'bg-slate-800 text-white border-slate-800 shadow-md'
                        : 'bg-indigo-600 text-white border-indigo-600 shadow-md'
                      : game.isClosed
                      ? 'bg-slate-100 hover:bg-slate-200/70 text-slate-600 border-slate-300'
                      : 'bg-slate-50 hover:bg-indigo-50/70 text-slate-800 border-slate-200 hover:border-indigo-300'
                  }`}
                >
                  <div
                    className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                      isSelected
                        ? 'bg-white/20 text-white'
                        : game.isClosed
                        ? 'bg-slate-200 text-slate-500 border border-slate-300'
                        : 'bg-white text-indigo-600 border border-slate-200'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-black text-xs sm:text-sm truncate">{game.label}</span>
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-md shrink-0 ${
                          game.isClosed
                            ? 'bg-rose-100 text-rose-800 border border-rose-300'
                            : isSelected
                            ? 'bg-amber-400 text-amber-950'
                            : 'bg-indigo-100 text-indigo-800'
                        }`}
                      >
                        {game.badge}
                      </span>
                    </div>
                    <p
                      className={`text-[11px] mt-0.5 line-clamp-1 ${
                        isSelected ? 'text-indigo-100' : 'text-slate-500'
                      }`}
                    >
                      {game.subtitle}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Active Child Game Content */}
      <div>
        {activeGame === 'puzzle_6x6' && (
          <ImagePuzzleMinigame
            profile={profile}
            onRefreshProfile={onRefreshProfile}
            activeGrade={activeGrade}
          />
        )}
        {activeGame === 'bingo_3x3' && (
          <BingoMinigame
            profile={profile}
            onRefreshProfile={onRefreshProfile}
            activeGrade={activeGrade}
            onSwitchToPuzzle={() => onSelectGame('puzzle_6x6')}
            onSwitchToArena={() => onSelectGame('iq_arena')}
          />
        )}
        {activeGame === 'iq_arena' && (
          <IQBettingMinigame
            profile={profile}
            onRefreshProfile={onRefreshProfile}
            activeGrade={activeGrade}
          />
        )}
      </div>
    </div>
  );
};
