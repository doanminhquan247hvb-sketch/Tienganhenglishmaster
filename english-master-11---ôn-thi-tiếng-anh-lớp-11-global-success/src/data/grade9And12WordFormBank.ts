import { Question, WordFormEntry } from '../types';

export interface GradeTaggedWordFormEntry extends WordFormEntry {
  gradeTag: 9 | 12;
  unitNumber: number;
  unitTitle: string;
}

/**
 * Bộ 10 họ từ vựng Word Form trọng tâm Tiếng Anh Lớp 9 + Lớp 12 (Global Success)
 * - 5 họ từ Lớp 9 (Unit 1, 2, 4, 7, 12)
 * - 5 họ từ Lớp 12 (Unit 1, 2, 4, 6, 10)
 */
export const GRADE_9_12_WORDFORM_ENTRIES: GradeTaggedWordFormEntry[] = [
  {
    id: 'wf912-entry-1',
    gradeTag: 9,
    unitNumber: 1,
    unitTitle: 'Lớp 9 • Unit 1: Local Community',
    baseWord: 'craft',
    vietnameseMeaning: 'thủ công mỹ nghệ, tay nghề chế tác khéo léo',
    boardOrder: 1,
    noun: {
      words: ['craftsmanship', 'craftsman', 'handicraft'],
      meaningVi: 'tay nghề tinh xảo / nghệ nhân / sản phẩm thủ công',
    },
    verb: {
      words: ['craft', 'handcraft'],
      meaningVi: 'chế tác, làm thủ công tỉ mỉ',
    },
    adjective: {
      words: ['handcrafted', 'crafty'],
      meaningVi: 'được làm thủ công / khéo léo (hoặc ranh mãnh)',
    },
    adverb: {
      words: ['craftily'],
      meaningVi: 'một cách khéo léo, tinh vi',
    },
    collocations: ['exquisite craftsmanship', 'traditional handicrafts', 'handcrafted pottery'],
    sampleSentence:
      'Tourists admire the exquisite craftsmanship of Bat Trang ceramic artisans.',
  },
  {
    id: 'wf912-entry-2',
    gradeTag: 9,
    unitNumber: 2,
    unitTitle: 'Lớp 9 • Unit 2: City Life',
    baseWord: 'congest',
    vietnameseMeaning: 'tắc nghẽn, ùn tắc giao thông đô thị',
    boardOrder: 2,
    noun: {
      words: ['congestion'],
      meaningVi: 'sự tắc nghẽn, ùn tắc (giao thông)',
    },
    verb: {
      words: ['congest'],
      meaningVi: 'làm tắc nghẽn, làm đông nghẹt',
    },
    adjective: {
      words: ['congested', 'congestive'],
      meaningVi: 'bị ùn tắc, đông đúc chật chội',
    },
    adverb: {
      words: ['—'],
      meaningVi: '(ít dùng dạng trạng từ)',
    },
    collocations: ['traffic congestion', 'heavily congested streets', 'ease congestion'],
    sampleSentence:
      'Expanding metro lines helps ease severe traffic congestion during rush hours.',
  },
  {
    id: 'wf912-entry-3',
    gradeTag: 9,
    unitNumber: 4,
    unitTitle: 'Lớp 9 • Unit 4: Remembering the Past',
    baseWord: 'preserve',
    vietnameseMeaning: 'bảo tồn, giữ gìn di sản quá khứ',
    boardOrder: 3,
    noun: {
      words: ['preservation', 'preservative', 'preservationist'],
      meaningVi: 'sự bảo tồn / chất bảo quản / nhà bảo tồn',
    },
    verb: {
      words: ['preserve'],
      meaningVi: 'bảo tồn, gìn giữ nguyên vẹn',
    },
    adjective: {
      words: ['preserved', 'preservative'],
      meaningVi: 'được bảo tồn / có tính bảo quản',
    },
    adverb: {
      words: ['—'],
      meaningVi: '(không dùng phổ biến)',
    },
    collocations: ['heritage preservation', 'well-preserved monument', 'preserve traditions'],
    sampleSentence:
      'The preservation of ancient communal houses connects younger generations to their roots.',
  },
  {
    id: 'wf912-entry-4',
    gradeTag: 9,
    unitNumber: 7,
    unitTitle: 'Lớp 9 • Unit 7: Natural Wonders of the World',
    baseWord: 'explore',
    vietnameseMeaning: 'thám hiểm, khám phá kỳ quan thiên nhiên',
    boardOrder: 4,
    noun: {
      words: ['exploration', 'explorer'],
      meaningVi: 'cuộc thám hiểm, sự khám phá / nhà thám hiểm',
    },
    verb: {
      words: ['explore'],
      meaningVi: 'khám phá, thám hiểm',
    },
    adjective: {
      words: ['exploratory', 'unexplored'],
      meaningVi: 'mang tính thăm dò / chưa được khám phá',
    },
    adverb: {
      words: ['—'],
      meaningVi: '(không dùng phổ biến)',
    },
    collocations: ['cave exploration', 'fearless explorer', 'unexplored ecosystems'],
    sampleSentence:
      'Scientific exploration inside Son Doong Cave revealed remarkable underground ecosystems.',
  },
  {
    id: 'wf912-entry-5',
    gradeTag: 9,
    unitNumber: 12,
    unitTitle: 'Lớp 9 • Unit 12: Career Choices',
    baseWord: 'profession',
    vietnameseMeaning: 'nghề nghiệp, tính chuyên nghiệp',
    boardOrder: 5,
    noun: {
      words: ['profession', 'professional', 'professionalism'],
      meaningVi: 'nghề nghiệp chuyên môn / chuyên gia / tính chuyên nghiệp',
    },
    verb: {
      words: ['professionalize', 'professionalise'],
      meaningVi: 'chuyên nghiệp hóa',
    },
    adjective: {
      words: ['professional', 'unprofessional'],
      meaningVi: 'chuyên nghiệp / thiếu chuyên nghiệp',
    },
    adverb: {
      words: ['professionally', 'unprofessionally'],
      meaningVi: 'một cách chuyên nghiệp',
    },
    collocations: ['professional skills', 'seek professional advice', 'work professionally'],
    sampleSentence:
      'Career counsellors offer professional guidance to help ninth graders select suitable paths.',
  },
  {
    id: 'wf912-entry-6',
    gradeTag: 12,
    unitNumber: 1,
    unitTitle: 'Lớp 12 • Unit 1: Life Stories We Admire',
    baseWord: 'admire',
    vietnameseMeaning: 'ngưỡng mộ, khâm phục tấm gương cuộc đời',
    boardOrder: 6,
    noun: {
      words: ['admiration', 'admirer'],
      meaningVi: 'sự ngưỡng mộ, lòng khâm phục / người hâm mộ',
    },
    verb: {
      words: ['admire'],
      meaningVi: 'ngưỡng mộ, trân trọng',
    },
    adjective: {
      words: ['admirable', 'admiring'],
      meaningVi: 'đáng ngưỡng mộ / bày tỏ sự thán phục',
    },
    adverb: {
      words: ['admirably', 'admiringly'],
      meaningVi: 'một cách đáng khâm phục',
    },
    collocations: ['admirable determination', 'deep admiration', 'perform admirably'],
    sampleSentence:
      'Her admirable determination to serve rural patients inspired a whole generation of doctors.',
  },
  {
    id: 'wf912-entry-7',
    gradeTag: 12,
    unitNumber: 2,
    unitTitle: 'Lớp 12 • Unit 2: A Multicultural World',
    baseWord: 'integrate',
    vietnameseMeaning: 'hội nhập, hòa nhập văn hóa toàn cầu',
    boardOrder: 7,
    noun: {
      words: ['integration'],
      meaningVi: 'sự hội nhập, sự hòa hợp',
    },
    verb: {
      words: ['integrate'],
      meaningVi: 'hội nhập, tích hợp',
    },
    adjective: {
      words: ['integrated', 'integrative'],
      meaningVi: 'tích hợp, hòa nhập / mang tính hội nhập',
    },
    adverb: {
      words: ['integratively'],
      meaningVi: 'một cách tích hợp',
    },
    collocations: ['cultural integration', 'global integration', 'fully integrated curriculum'],
    sampleSentence:
      'Successful cultural integration allows newcomers to adapt while preserving their heritage.',
  },
  {
    id: 'wf912-entry-8',
    gradeTag: 12,
    unitNumber: 4,
    unitTitle: 'Lớp 12 • Unit 4: Urbanisation',
    baseWord: 'modern',
    vietnameseMeaning: 'hiện đại hóa hạ tầng đô thị',
    boardOrder: 8,
    noun: {
      words: ['modernisation', 'modernization', 'modernity'],
      meaningVi: 'quá trình hiện đại hóa / tính hiện đại',
    },
    verb: {
      words: ['modernise', 'modernize'],
      meaningVi: 'hiện đại hóa',
    },
    adjective: {
      words: ['modern', 'modernised'],
      meaningVi: 'hiện đại / đã được hiện đại hóa',
    },
    adverb: {
      words: ['modernly'],
      meaningVi: 'theo lối hiện đại',
    },
    collocations: ['rapid modernisation', 'modernise transport infrastructure'],
    sampleSentence:
      'Infrastructure modernisation is vital as urban populations continue to grow rapidly.',
  },
  {
    id: 'wf912-entry-9',
    gradeTag: 12,
    unitNumber: 6,
    unitTitle: 'Lớp 12 • Unit 6: Artificial Intelligence',
    baseWord: 'innovate',
    vietnameseMeaning: 'đổi mới sáng tạo công nghệ AI',
    boardOrder: 9,
    noun: {
      words: ['innovation', 'innovator'],
      meaningVi: 'sự đổi mới sáng tạo / nhà cải tiến',
    },
    verb: {
      words: ['innovate'],
      meaningVi: 'đổi mới, sáng tạo',
    },
    adjective: {
      words: ['innovative'],
      meaningVi: 'có tính đổi mới, sáng tạo đột phá',
    },
    adverb: {
      words: ['innovatively'],
      meaningVi: 'một cách sáng tạo đột phá',
    },
    collocations: ['innovative solutions', 'technological innovation', 'leading innovator'],
    sampleSentence:
      'Vietnamese engineers are developing innovative AI tools to assist teachers in grading.',
  },
  {
    id: 'wf912-entry-10',
    gradeTag: 12,
    unitNumber: 10,
    unitTitle: 'Lớp 12 • Unit 10: Lifelong Learning',
    baseWord: 'persevere',
    vietnameseMeaning: 'kiên trì bền bỉ theo đuổi học tập suốt đời',
    boardOrder: 10,
    noun: {
      words: ['perseverance'],
      meaningVi: 'sự kiên trì, tính bền bỉ không bỏ cuộc',
    },
    verb: {
      words: ['persevere'],
      meaningVi: 'kiên trì theo đuổi (persevere in/with)',
    },
    adjective: {
      words: ['persevering'],
      meaningVi: 'bền bỉ, kiên nhẫn',
    },
    adverb: {
      words: ['perseveringly'],
      meaningVi: 'một cách kiên trì',
    },
    collocations: ['admirable perseverance', 'through sheer perseverance', 'persevere with'],
    sampleSentence:
      'Through sheer perseverance, adult learners can master difficult foreign languages at any age.',
  },
];

/**
 * Đúng 10 câu Word Form chuẩn dạng thi Lớp 9 (5 câu) + Lớp 12 (5 câu) Global Success
 */
export const GRADE_9_12_WORDFORM_QUESTIONS: Question[] = [
  // ================= 5 CÂU WORD FORM DẠNG LỚP 9 =================
  {
    id: 'wf-g9-new-1',
    grade: 9,
    level: 'THCS',
    bookSeries: 'Global Success',
    unit: 1,
    topic: 'Word Form Lớp 9 (Unit 1): craft -> craftsmanship',
    questionType: 'word_form',
    targetWord: 'CRAFT',
    expectedTextAnswer: 'craftsmanship',
    acceptableAnswers: ['craftsmanship'],
    question:
      'International visitors are often amazed by the fine _______ shown in every handmade conical hat from Chuong Village. (CRAFT)',
    options: ['A. craft', 'B. craftsmanship', 'C. crafty', 'D. craftily'],
    correctAnswer: 'craftsmanship',
    difficulty: 'medium',
    points: 1,
    explanationVi:
      'Sau cụm mạo từ + tính từ "the fine" cần một DANH TỪ trừu tượng chỉ tay nghề khéo léo tinh xảo của người thợ -> "craftsmanship".',
    explanationEn:
      'After the article and adjective "the fine", an uncountable noun denoting skilled workmanship is needed: "craftsmanship".',
  },
  {
    id: 'wf-g9-new-2',
    grade: 9,
    level: 'THCS',
    bookSeries: 'Global Success',
    unit: 2,
    topic: 'Word Form Lớp 9 (Unit 2): congest -> congestion',
    questionType: 'word_form',
    targetWord: 'CONGEST',
    expectedTextAnswer: 'congestion',
    acceptableAnswers: ['congestion'],
    question:
      'Building elevated metro lines is considered one of the cleanest solutions to reduce severe traffic _______ in Ha Noi. (CONGEST)',
    options: ['A. congest', 'B. congested', 'C. congestion', 'D. congestive'],
    correctAnswer: 'congestion',
    difficulty: 'basic',
    points: 1,
    explanationVi:
      'Cụm danh từ chuẩn Unit 2 Lớp 9: "traffic congestion" (sự ùn tắc giao thông). Cần danh từ sau "traffic" -> "congestion".',
    explanationEn:
      'Standard Unit 2 collocation: "traffic congestion" requires the noun form "congestion".',
  },
  {
    id: 'wf-g9-new-3',
    grade: 9,
    level: 'THCS',
    bookSeries: 'Global Success',
    unit: 4,
    topic: 'Word Form Lớp 9 (Unit 4): preserve -> preservation',
    questionType: 'word_form',
    targetWord: 'PRESERVE',
    expectedTextAnswer: 'preservation',
    acceptableAnswers: ['preservation'],
    question:
      'The long-term _______ of ancient communal houses helps teenagers appreciate their hometown heritage. (PRESERVE)',
    options: ['A. preserve', 'B. preservation', 'C. preservative', 'D. preserved'],
    correctAnswer: 'preservation',
    difficulty: 'medium',
    points: 1,
    explanationVi:
      'Sau tính từ "long-term" làm chủ ngữ của câu (+ giới từ "of") cần danh từ chỉ công tác bảo tồn di sản -> "preservation" (lưu ý "preservative" nghĩa là chất bảo quản thực phẩm, không hợp ngữ cảnh di sản).',
    explanationEn:
      'Noun meaning protection of heritage sites after "The long-term": "preservation" ("preservative" refers to food additives).',
  },
  {
    id: 'wf-g9-new-4',
    grade: 9,
    level: 'THCS',
    bookSeries: 'Global Success',
    unit: 7,
    topic: 'Word Form Lớp 9 (Unit 7): explore -> exploration',
    questionType: 'word_form',
    targetWord: 'EXPLORE',
    expectedTextAnswer: 'exploration',
    acceptableAnswers: ['exploration'],
    question:
      'Scientific _______ of Son Doong Cave revealed an untouched underground rainforest and giant limestone stalagmites. (EXPLORE)',
    options: ['A. explore', 'B. explorer', 'C. exploratory', 'D. exploration'],
    correctAnswer: 'exploration',
    difficulty: 'medium',
    points: 1,
    explanationVi:
      'Sau tính từ "Scientific" làm chủ ngữ cụm danh từ cần danh từ chỉ hoạt động thám hiểm/khám phá -> "exploration".',
    explanationEn:
      'Noun denoting the activity of searching/discovering after "Scientific": "exploration".',
  },
  {
    id: 'wf-g9-new-5',
    grade: 9,
    level: 'THCS',
    bookSeries: 'Global Success',
    unit: 12,
    topic: 'Word Form Lớp 9 (Unit 12): profession -> professional',
    questionType: 'word_form',
    targetWord: 'PROFESSION',
    expectedTextAnswer: 'professional',
    acceptableAnswers: ['professional'],
    question:
      'Before choosing a vocational high school track, students should seek _______ advice from trained career counsellors. (PROFESSION)',
    options: ['A. profession', 'B. professional', 'C. professionally', 'D. professionalism'],
    correctAnswer: 'professional',
    difficulty: 'basic',
    points: 1,
    explanationVi:
      'Trước danh từ không đếm được "advice" cần một TÍNH TỪ bổ nghĩa mang nghĩa chuyên môn/chuyên nghiệp -> "professional" (professional advice: lời khuyên chuyên môn).',
    explanationEn:
      'An adjective is required before the noun "advice": "professional".',
  },

  // ================= 5 CÂU WORD FORM DẠNG LỚP 12 =================
  {
    id: 'wf-g12-new-6',
    grade: 12,
    level: 'THPT',
    bookSeries: 'Global Success',
    unit: 1,
    topic: 'Word Form Lớp 12 (Unit 1): admire -> admirable',
    questionType: 'word_form',
    targetWord: 'ADMIRE',
    expectedTextAnswer: 'admirable',
    acceptableAnswers: ['admirable'],
    question:
      'Volunteering as a doctor in remote border clinics requires _______ courage and lifelong dedication. (ADMIRE)',
    options: ['A. admire', 'B. admiration', 'C. admirable', 'D. admirably'],
    correctAnswer: 'admirable',
    difficulty: 'medium',
    points: 1,
    explanationVi:
      'Trước danh từ "courage" cần TÍNH TỪ mang nghĩa đáng ngưỡng mộ, đáng khâm phục -> "admirable".',
    explanationEn:
      'Adjective modifying "courage": "admirable" (worthy of respect and admiration).',
  },
  {
    id: 'wf-g12-new-7',
    grade: 12,
    level: 'THPT',
    bookSeries: 'Global Success',
    unit: 2,
    topic: 'Word Form Lớp 12 (Unit 2): integrate -> integration',
    questionType: 'word_form',
    targetWord: 'INTEGRATE',
    expectedTextAnswer: 'integration',
    acceptableAnswers: ['integration'],
    question:
      'Inclusive education programs promote smooth social _______ for exchange students from diverse cultural backgrounds. (INTEGRATE)',
    options: ['A. integrate', 'B. integration', 'C. integrated', 'D. integrative'],
    correctAnswer: 'integration',
    difficulty: 'medium',
    points: 1,
    explanationVi:
      'Sau cụm tính từ "smooth social" làm tân ngữ của "promote" cần DANH TỪ chỉ sự hội nhập xã hội -> "integration".',
    explanationEn:
      'Noun needed after adjectives "smooth social" as object of "promote": "integration".',
  },
  {
    id: 'wf-g12-new-8',
    grade: 12,
    level: 'THPT',
    bookSeries: 'Global Success',
    unit: 4,
    topic: 'Word Form Lớp 12 (Unit 4): modern -> modernisation',
    questionType: 'word_form',
    targetWord: 'MODERN',
    expectedTextAnswer: 'modernisation',
    acceptableAnswers: ['modernisation', 'modernization'],
    question:
      'Comprehensive infrastructure _______ enables rapidly growing cities to manage electricity, water, and transit sustainably. (MODERN)',
    options: ['A. modern', 'B. modernise', 'C. modernisation', 'D. modernity'],
    correctAnswer: 'modernisation',
    difficulty: 'advanced',
    points: 1,
    explanationVi:
      'Cụm danh từ ghép làm chủ ngữ "Comprehensive infrastructure modernisation" (quá trình hiện đại hóa hạ tầng toàn diện). Chấp nhận cả "modernisation" (Anh-Anh) và "modernization" (Anh-Mỹ).',
    explanationEn:
      'Noun referring to the process of updating infrastructure: "modernisation" (or "modernization").',
  },
  {
    id: 'wf-g12-new-9',
    grade: 12,
    level: 'THPT',
    bookSeries: 'Global Success',
    unit: 6,
    topic: 'Word Form Lớp 12 (Unit 6): innovate -> innovative',
    questionType: 'word_form',
    targetWord: 'INNOVATE',
    expectedTextAnswer: 'innovative',
    acceptableAnswers: ['innovative'],
    question:
      'Vietnamese start-ups have developed _______ AI speech-recognition tools to support visually impaired students. (INNOVATE)',
    options: ['A. innovate', 'B. innovation', 'C. innovator', 'D. innovative'],
    correctAnswer: 'innovative',
    difficulty: 'medium',
    points: 1,
    explanationVi:
      'Trước cụm danh từ "AI speech-recognition tools" cần TÍNH TỪ mang nghĩa mang tính đổi mới, sáng tạo -> "innovative".',
    explanationEn:
      'Adjective modifying "AI speech-recognition tools": "innovative".',
  },
  {
    id: 'wf-g12-new-10',
    grade: 12,
    level: 'THPT',
    bookSeries: 'Global Success',
    unit: 10,
    topic: 'Word Form Lớp 12 (Unit 10): persevere -> perseverance',
    questionType: 'word_form',
    targetWord: 'PERSEVERE',
    expectedTextAnswer: 'perseverance',
    acceptableAnswers: ['perseverance'],
    question:
      'Without remarkable _______, lifelong learners might give up when mastering complex academic vocabulary later in life. (PERSEVERE)',
    options: ['A. persevere', 'B. persevering', 'C. perseverance', 'D. perseveringly'],
    correctAnswer: 'perseverance',
    difficulty: 'advanced',
    points: 1,
    explanationVi:
      'Sau giới từ "Without" và tính từ "remarkable" cần DANH TỪ chỉ sự kiên trì bền bỉ -> "perseverance".',
    explanationEn:
      'Noun after "Without remarkable" meaning steadfast persistence: "perseverance".',
  },
];
