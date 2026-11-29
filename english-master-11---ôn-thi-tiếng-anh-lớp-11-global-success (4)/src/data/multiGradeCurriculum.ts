import { UnitInfo, Question, Flashcard, ExamConfig } from '../types';
import {
  GRADE_8_FULL_FLASHCARDS,
  GRADE_8_FULL_QUESTIONS,
  GRADE_8_PRESET_EXAMS,
} from './grade8GlobalSuccessBank';
import {
  GRADE_12_FULL_QUESTIONS,
  GRADE_12_PRESET_EXAMS,
} from './grade12GlobalSuccessBank';
import {
  GRADE_8_COMPLETE_FLASHCARDS,
  GRADE_12_COMPLETE_FLASHCARDS,
} from './completeMultiGradeVocabulary';
import {
  GRADE_9_UNITS,
  GRADE_9_FLASHCARDS,
  GRADE_9_GRAMMAR_RULES,
  GRADE_9_FULL_QUESTIONS,
  GRADE_9_PRESET_EXAMS,
} from './grade9GlobalSuccessBank';

export interface MultiGradeGrammarRule {
  unit: number;
  title: string;
  formula: string;
  usageVi: string;
  signalsVi: string;
  exampleEn: string;
  exampleVi: string;
  examTrapVi: string;
}

/**
 * TIẾNG ANH 8 — GLOBAL SUCCESS (FULL 12 UNITS)
 * Học kì 1: Unit 1 – Unit 6
 * Học kì 2: Unit 7 – Unit 12
 */
export const GRADE_8_UNITS: UnitInfo[] = [
  {
    number: 1,
    title: 'Leisure Time',
    vietnameseTitle: 'Thời gian rảnh rỗi',
    semester: 1,
    grammarFocus: 'Verbs of liking/disliking + gerunds / to-infinitives',
    grammarDescription: 'Động từ chỉ sự yêu thích (love, like, enjoy, fancy, detest, hate) theo sau bởi V-ing hoặc to-V (enjoy/fancy/detest/mind chỉ đi với V-ing).',
    vocabularyTopics: ['DIY', 'Origami', 'Keen on', 'Fond of', 'Crazy about', 'Leisure activity', 'Messaging'],
  },
  {
    number: 2,
    title: 'Life in the Countryside',
    vietnameseTitle: 'Cuộc sống ở nông thôn',
    semester: 1,
    grammarFocus: 'Comparative forms of adverbs (So sánh hơn của trạng từ)',
    grammarDescription: 'Trạng từ ngắn thêm -er (harder, faster); trạng từ dài dùng more/less + adv + than; bất quy tắc: well → better, badly → worse.',
    vocabularyTopics: ['Harvest time', 'Paddy field', 'Cattle', 'Combine harvester', 'Hospitable', 'Picturesque', 'Herd'],
  },
  {
    number: 3,
    title: 'Teenagers',
    vietnameseTitle: 'Thanh thiếu niên',
    semester: 1,
    grammarFocus: 'Simple sentences and compound sentences (Câu đơn và câu ghép)',
    grammarDescription: 'Liên từ kết hợp FANBOYS (for, and, nor, but, or, yet, so) và trạng từ liên kết (however, therefore, otherwise).',
    vocabularyTopics: ['Peer pressure', 'School club', 'Forum', 'Bully', 'Notification', 'Concentrate', 'Midterm'],
  },
  {
    number: 4,
    title: 'Ethnic Groups of Viet Nam',
    vietnameseTitle: 'Các dân tộc Việt Nam',
    semester: 1,
    grammarFocus: 'Yes/No & Wh-questions; Countable & uncountable nouns',
    grammarDescription: 'Câu hỏi Yes/No, câu hỏi Wh-, lượng từ (many, much, a few, a little) với danh từ đếm được và không đếm được.',
    vocabularyTopics: ['Stilt house', 'Communal house', 'Terraced field', 'Gong', 'Costume', 'Ethnic minority', 'Folklore'],
  },
  {
    number: 5,
    title: 'Our Customs and Traditions',
    vietnameseTitle: 'Phong tục và truyền thống của chúng ta',
    semester: 1,
    grammarFocus: 'Zero article (Trường hợp không dùng mạo từ a/an/the)',
    grammarDescription: 'Không dùng mạo từ trước danh từ số nhiều/không đếm được nói chung, bữa ăn hàng ngày, môn học, ngày lễ, quốc gia (trừ USA/UK).',
    vocabularyTopics: ['Worship', 'Ancestor', 'Offering', 'Ornamental tree', 'Longevity', 'Family reunion', 'Tradition'],
  },
  {
    number: 6,
    title: 'Lifestyles',
    vietnameseTitle: 'Lối sống',
    semester: 1,
    grammarFocus: 'Future Simple & First Conditional (Câu điều kiện loại 1)',
    grammarDescription: 'If + S + V(hiện tại đơn), S + will/can/may + V-bare; sử dụng unless (= if...not).',
    vocabularyTopics: ['Dogsled', 'Igloo', 'Native art', 'Interaction', 'Online learning', 'Nomadic', 'Greet'],
  },
  {
    number: 7,
    title: 'Environmental Protection',
    vietnameseTitle: 'Bảo vệ môi trường',
    semester: 2,
    grammarFocus: 'Complex sentences with adverb clauses of time',
    grammarDescription: 'Mệnh đề trạng ngữ chỉ thời gian với when, while, before, after, until, as soon as (chia hiện tại đơn cho nghĩa tương lai).',
    vocabularyTopics: ['Ecosystem', 'Endangered species', 'Carbon footprint', 'Single-use plastic', 'Habitat', 'Rubbish', 'Pollutant'],
  },
  {
    number: 8,
    title: 'Shopping',
    vietnameseTitle: 'Mua sắm',
    semester: 2,
    grammarFocus: 'Adverbs of frequency & Present Simple for future events',
    grammarDescription: 'Vị trí trạng từ tần suất (always, usually, often, rarely, never) và dùng Hiện tại đơn chỉ lịch trình mở/đóng cửa, tàu xe.',
    vocabularyTopics: ['Open-air market', 'Discount', 'Bargain', 'Price tag', 'Shopaholic', 'Convenience store', 'Browse'],
  },
  {
    number: 9,
    title: 'Natural Disasters',
    vietnameseTitle: 'Thảm họa thiên nhiên',
    semester: 2,
    grammarFocus: 'Past Continuous (Thì Quá khứ tiếp diễn)',
    grammarDescription: 'S + was/were + V-ing diễn tả hành động đang xảy ra tại thời điểm xác định trong quá khứ hoặc bị hành động khác xen vào (when/while).',
    vocabularyTopics: ['Earthquake', 'Volcanic eruption', 'Tornado', 'Flood', 'Landslide', 'Emergency kit', 'Rescue worker'],
  },
  {
    number: 10,
    title: 'Communication in the Future',
    vietnameseTitle: 'Giao tiếp trong tương lai',
    semester: 2,
    grammarFocus: 'Prepositions of place/time & Possessive pronouns',
    grammarDescription: 'Giới từ in/on/at/by/for; đại từ sở hữu (mine, yours, ours, theirs, his, hers) để tránh lặp danh từ.',
    vocabularyTopics: ['Holography', 'Telepathy', 'Video conference', 'Emoji', 'Voice message', 'Instant', 'Barrier'],
  },
  {
    number: 11,
    title: 'Science and Technology',
    vietnameseTitle: 'Khoa học và công nghệ',
    semester: 2,
    grammarFocus: 'Reported Speech (Câu tường thuật dạng câu kể)',
    grammarDescription: 'Lùi thì động từ (V1 → V2, will → would, can → could), đổi đại từ và trạng từ chỉ thời gian/nơi chốn (now → then, here → there).',
    vocabularyTopics: ['Biometric', 'Face recognition', 'Nanotechnology', 'Robot teacher', 'Breakout room', 'Attendance', 'Invent'],
  },
  {
    number: 12,
    title: 'Life on Other Planets',
    vietnameseTitle: 'Sự sống trên các hành tinh khác',
    semester: 2,
    grammarFocus: 'Reported Speech (Câu tường thuật dạng câu hỏi)',
    grammarDescription: 'Câu hỏi Yes/No dùng if/whether; câu hỏi Wh- giữ nguyên từ để hỏi + S + V(lùi thì), không đảo trợ động từ.',
    vocabularyTopics: ['Galaxy', 'Solar system', 'Crater', 'Alien', 'Habitable', 'Trace', 'Spacecraft'],
  },
];

/**
 * TIẾNG ANH 12 — GLOBAL SUCCESS (FULL 10 UNITS)
 * Học kì 1: Unit 1 – Unit 5
 * Học kì 2: Unit 6 – Unit 10
 */
export const GRADE_12_UNITS: UnitInfo[] = [
  {
    number: 1,
    title: 'Life Stories We Admire',
    vietnameseTitle: 'Những câu chuyện cuộc đời đáng ngưỡng mộ',
    semester: 1,
    grammarFocus: 'Past Simple vs. Past Continuous',
    grammarDescription: 'Phân biệt hành động đang diễn ra (Past Continuous) và hành động ngắn xen vào hoặc chuỗi sự kiện tiểu sử trong quá khứ (Past Simple).',
    vocabularyTopics: ['Biography', 'Devote', 'Resistance war', 'Visionary', 'Drop out', 'Achievement', 'Diagnose'],
  },
  {
    number: 2,
    title: 'A Multicultural World',
    vietnameseTitle: 'Thế giới đa văn hóa',
    semester: 1,
    grammarFocus: 'Articles (Mạo từ a, an, the và zero article)',
    grammarDescription: 'Cách dùng mạo từ xác định the với danh từ duy nhất, nhạc cụ, địa danh; không dùng mạo từ với ngôn ngữ, quốc gia số ít.',
    vocabularyTopics: ['Cultural diversity', 'Identity', 'Cuisine', 'Globalization', 'Tradition', 'Assimilate', 'Festivity'],
  },
  {
    number: 3,
    title: 'Green Living',
    vietnameseTitle: 'Sống xanh',
    semester: 1,
    grammarFocus: 'Verbs with prepositions & Relative clauses with which',
    grammarDescription: 'Cụm động từ với giới từ (care about, rely on, work out) và mệnh đề quan hệ không xác định ", which..." thay thế cho cả mệnh đề trước.',
    vocabularyTopics: ['Eco-friendly', 'Compost', 'Landfill', 'Single-use', 'Packaging', 'Decompose', 'Carbon footprint'],
  },
  {
    number: 4,
    title: 'Urbanisation',
    vietnameseTitle: 'Đô thị hóa',
    semester: 1,
    grammarFocus: 'Present Perfect & Double Comparatives',
    grammarDescription: 'So sánh kép: The + adj-er/more + S + V, the + adj-er/more + S + V (càng... càng...) và more and more + adj.',
    vocabularyTopics: ['Rapid urbanisation', 'Infrastructure', 'Slum', 'High-rise', 'Afford', 'Sanitation', 'Unemployment'],
  },
  {
    number: 5,
    title: 'The World of Work',
    vietnameseTitle: 'Thế giới việc làm',
    semester: 1,
    grammarFocus: 'Simple, compound, and complex sentences',
    grammarDescription: 'Liên từ phụ thuộc (although, because, so that, even though) và liên từ kết hợp trong văn phong tuyển dụng.',
    vocabularyTopics: ['Vacancy', 'Wage', 'Bonus', 'Flexible', 'On-the-job', 'Challenging', 'Nine-to-five'],
  },
  {
    number: 6,
    title: 'Artificial Intelligence',
    vietnameseTitle: 'Trí tuệ nhân tạo',
    semester: 2,
    grammarFocus: 'Active and passive causatives (Thể sai khiến)',
    grammarDescription: 'Chủ động: have sb do sth / get sb to do sth. Bị động: have/get sth + V3/ed (nhờ ai làm gì / có cái gì được làm).',
    vocabularyTopics: ['Chatbot', 'Virtual reality', 'Facial recognition', 'Automate', 'Algorithm', 'Hands-on', 'Interactive'],
  },
  {
    number: 7,
    title: 'The World of Mass Media',
    vietnameseTitle: 'Thế giới truyền thông đại chúng',
    semester: 2,
    grammarFocus: 'Adverbial clauses of manner and result',
    grammarDescription: 'Mệnh đề cách thức (as, as if, as though) và mệnh đề kết quả (so + adj/adv + that; such + (a/an) adj + N + that).',
    vocabularyTopics: ['Fact-check', 'Fake news', 'Broadcast', 'Digital media', 'Credible', 'Publicity', 'Alert'],
  },
  {
    number: 8,
    title: 'Wildlife Conservation',
    vietnameseTitle: 'Bảo tồn động vật hoang dã',
    semester: 2,
    grammarFocus: 'Adverbial clauses of condition and comparison',
    grammarDescription: 'Provided that, as long as, unless, in case; so sánh as...as, more than, than.',
    vocabularyTopics: ['Poaching', 'Extinct', 'Captivity', 'Marine', 'Enclosure', 'Reintroduce', 'Critically endangered'],
  },
  {
    number: 9,
    title: 'Career Paths',
    vietnameseTitle: 'Con đường sự nghiệp',
    semester: 2,
    grammarFocus: 'Three-word phrasal verbs (Cụm động từ 3 thành phần)',
    grammarDescription: 'look forward to, keep up with, get on with, put up with, cut down on, live up to, face up to.',
    vocabularyTopics: ['Adaptability', 'Critical thinking', 'Pursue', 'Passion', 'In demand', 'Automated', 'Mentor'],
  },
  {
    number: 10,
    title: 'Lifelong Learning',
    vietnameseTitle: 'Học tập suốt đời',
    semester: 2,
    grammarFocus: 'Reported speech: orders, requests, offers, and advice',
    grammarDescription: 'Tường thuật câu cầu khiến/lời khuyên với tell/ask/advise/encourage/remind + O + (not) to V; offer + to V.',
    vocabularyTopics: ['Brush up on', 'Well-rounded', 'Night school', 'Self-study', 'Broaden', 'Maintain', 'Boost'],
  },
];

function mergeUniqueFlashcards(primary: Flashcard[], extra: Flashcard[]): Flashcard[] {
  const seen = new Set<string>();
  const out: Flashcard[] = [];
  for (const card of [...primary, ...extra]) {
    const key = `${card.unit}::${card.word.toLowerCase().trim()}`;
    if (!seen.has(key)) {
      seen.add(key);
      out.push(card);
    }
  }
  return out.sort((a, b) => a.unit - b.unit);
}

export const GRADE_8_FLASHCARDS: Flashcard[] = mergeUniqueFlashcards(
  GRADE_8_COMPLETE_FLASHCARDS,
  GRADE_8_FULL_FLASHCARDS
);

export const GRADE_12_FLASHCARDS: Flashcard[] = GRADE_12_COMPLETE_FLASHCARDS;

export { GRADE_9_UNITS, GRADE_9_FLASHCARDS, GRADE_9_GRAMMAR_RULES };

export const GRADE_8_GRAMMAR_RULES: MultiGradeGrammarRule[] = [
  {
    unit: 1,
    title: 'Động từ chỉ sự yêu thích (Verbs of liking/disliking + V-ing / to-V)',
    formula: 'enjoy / fancy / detest / mind + V-ing | love / like / hate / prefer + V-ing / to-V',
    usageVi: 'Nhóm enjoy, fancy, detest, adore bắt buộc theo sau bằng V-ing. Nhóm love, like, hate, prefer dùng được cả V-ing lẫn to-V.',
    signalsVi: 'keen on, fond of, crazy about, interested in + V-ing.',
    exampleEn: 'Mai fancies making origami cranes with her friends on Sundays.',
    exampleVi: 'Mai thích gấp hạc giấy origami với bạn vào các ngày Chủ nhật.',
    examTrapVi: 'Không dùng "enjoy + to V" hay "fancy + to V" — luôn phải dùng V-ing.',
  },
  {
    unit: 2,
    title: 'So sánh hơn của trạng từ (Comparative Adverbs)',
    formula: 'S + V + adv-er / more adv + than ... (well → better, badly → worse, early → earlier)',
    usageVi: 'Trạng từ 1 âm tiết (hard, fast, late, early) thêm -er; trạng từ đuôi -ly dùng more/less.',
    signalsVi: 'than, much, far + comparative adverb.',
    exampleEn: 'Farmers today harvest rice faster than they did twenty years ago.',
    exampleVi: 'Nông dân ngày nay gặt lúa nhanh hơn so với 20 năm trước.',
    examTrapVi: 'Chú ý "early" chuyển thành "earlier", KHÔNG dùng "more early".',
  },
  {
    unit: 3,
    title: 'Câu đơn và câu ghép (Simple & Compound Sentences)',
    formula: 'Clause 1, + FANBOYS (for, and, nor, but, or, yet, so) + Clause 2 | Clause 1; however/therefore, Clause 2',
    usageVi: 'Liên từ kết hợp nối 2 mệnh đề độc lập có dấu phẩy phía trước. Trạng từ liên kết (however, therefore, otherwise) đi với dấu chấm phẩy và dấu phẩy.',
    signalsVi: 'so (vì vậy), but (nhưng), therefore (do đó), otherwise (nếu không thì).',
    exampleEn: 'Teenagers face exam stress; however, joining school clubs helps them relax.',
    exampleVi: 'Học sinh gặp áp lực thi cử; tuy nhiên, tham gia CLB giúp các bạn thư giãn.',
    examTrapVi: 'Không nhầm dấu câu: ", however," giữa hai mệnh đề độc lập thiếu dấu chấm phẩy ";" là lỗi phổ biến.',
  },
  {
    unit: 4,
    title: 'Wh-questions, Danh từ đếm được / không đếm được, Lượng từ & /k/-/g/ (Cầu Kiệu K1190.5873)',
    formula: 'How many + N(đếm được số nhiều) | How much + N(không đếm được) | many/a few + N(s/es) | much/a little + N(uncountable) | some / any / a lot of + Cả 2',
    usageVi: '• Wh-: What, Where, When, Who, Why, How, How many, How much. • Đếm được số ít: a (phụ âm), an (nguyên âm). • Không đếm được (không dùng a/an, không thêm -s): water, milk, rice, bread, money, homework, information, advice, furniture, news. • some: khẳng định & câu hỏi mời (Would you like...?, Can I have...?); any: phủ định & nghi vấn; a lot of: thay cho much trong câu khẳng định.',
    signalsVi: 'a few (một vài, đếm được) vs a little (một ít, không đếm được); Phát âm /k/ (cultural) vs /g/ (tiger).',
    exampleEn: 'How much water do you need? — Just a little. Would you like some tea? I have a lot of homework.',
    exampleVi: 'Bạn cần bao nhiêu nước? — Chỉ một ít thôi. Bạn dùng chút trà nhé? Tôi có nhiều bài tập về nhà.',
    examTrapVi: '1) "Would you like some tea?" dùng SOME dù là câu hỏi (vì là lời mời). 2) "news, homework, advice, furniture, information" không đếm được, không thêm -s. 3) "a lot of" dùng thay "much" trong câu khẳng định.',
  },
  {
    unit: 5,
    title: 'Mạo từ rỗng (Zero Article: Ø)',
    formula: 'Ø + N(số nhiều / không đếm được chung) / bữa ăn / môn học / phương tiện (by bus)',
    usageVi: 'Không dùng mạo từ a/an/the khi nói chung chung, trước ngày lễ (Tet, Christmas), môn thể thao, phương tiện sau "by".',
    signalsVi: 'by car, have breakfast, play football, at Tet.',
    exampleEn: 'Vietnamese families often gather for Ø family reunions at Ø Tet.',
    exampleVi: 'Các gia đình Việt Nam thường sum họp vào dịp Tết.',
    examTrapVi: 'Không nói "by the bus" hay "at the Tet" khi mang nghĩa chung.',
  },
  {
    unit: 6,
    title: 'Thì Tương lai đơn & Câu điều kiện loại 1',
    formula: 'If + S + V(hiện tại đơn), S + will / won’t / can + V-bare | Unless = If ... not',
    usageVi: 'Diễn tả điều kiện có thể xảy ra ở hiện tại hoặc tương lai.',
    signalsVi: 'If, unless, in the future, next year.',
    exampleEn: 'Unless we preserve local lifestyles, young people will forget traditional crafts.',
    exampleVi: 'Nếu chúng ta không bảo tồn lối sống địa phương, giới trẻ sẽ quên nghề thủ công.',
    examTrapVi: 'Sau Unless đã mang nghĩa phủ định nên không dùng trợ động từ phủ định ngay sau nó.',
  },
  {
    unit: 7,
    title: 'Mệnh đề trạng ngữ chỉ thời gian (Adverb Clauses of Time)',
    formula: 'When / While / Before / After / Until / As soon as + S + V(hiện tại đơn), S + will + V-bare',
    usageVi: 'Mệnh đề chỉ thời gian ở tương lai KHÔNG chia "will", mà dùng thì Hiện tại đơn.',
    signalsVi: 'as soon as, until, before, after.',
    exampleEn: 'As soon as the students arrive at the national park, they will plant trees.',
    exampleVi: 'Ngay khi học sinh tới vườn quốc gia, các bạn sẽ trồng cây.',
    examTrapVi: 'Bẫy hay sai: chọn "will arrive" ngay sau "as soon as / when / until".',
  },
  {
    unit: 8,
    title: 'Trạng từ tần suất & Hiện tại đơn mang nghĩa tương lai',
    formula: 'S + be + adv of frequency | S + adv of frequency + V(thường) | Timetable: The train leaves at 8 a.m.',
    usageVi: 'Dùng Hiện tại đơn nói về thời gian biểu, giờ mở/đóng cửa siêu thị, lịch trình tàu xe cố định.',
    signalsVi: 'always, usually, rarely, never, timetable, opens at, closes at.',
    exampleEn: 'The supermarket opens at 7 a.m. tomorrow, so we usually shop there early.',
    exampleVi: 'Siêu thị mở cửa lúc 7 giờ sáng mai nên chúng tôi hay đi mua sớm.',
    examTrapVi: 'Trạng từ tần suất đứng SAU "to be" và TRƯỚC động từ thường.',
  },
  {
    unit: 9,
    title: 'Thì Quá khứ tiếp diễn (Past Continuous)',
    formula: 'S + was/were + V-ing (when S + V2/ed)',
    usageVi: 'Hành động đang diễn ra tại giờ xác định trong quá khứ hoặc đang xảy ra thì thảm họa/sự việc bất ngờ ập tới.',
    signalsVi: 'at 8 p.m. yesterday, while, when.',
    exampleEn: 'While residents were sleeping, a mild earthquake shook the village.',
    exampleVi: 'Trong lúc người dân đang ngủ, một trận động đất nhẹ đã làm rung chuyển ngôi làng.',
    examTrapVi: 'Chủ ngữ số nhiều hoặc "you" phải dùng "were", không dùng "was".',
  },
  {
    unit: 10,
    title: 'Giới từ nơi chốn/thời gian & Đại từ sở hữu',
    formula: 'in (tháng/năm/không gian lớn) / on (ngày/bề mặt) / at (giờ/điểm) | mine, yours, ours, theirs, his, hers',
    usageVi: 'Đại từ sở hữu đứng một mình thay thế cho Tính từ sở hữu + Danh từ để câu gọn hơn.',
    signalsVi: 'a friend of mine, ours is faster than theirs.',
    exampleEn: 'This hologram projector is mine, and that smartwatch is yours.',
    exampleVi: 'Máy chiếu ảnh 3D này là của tôi, còn đồng hồ thông minh kia là của bạn.',
    examTrapVi: 'Không bao giờ đặt danh từ ngay sau đại từ sở hữu (sai: "mine phone").',
  },
  {
    unit: 11,
    title: 'Câu tường thuật dạng câu kể (Reported Speech: Statements)',
    formula: 'S + said (to sb) / told sb + (that) + S + V(lùi 1 thì)',
    usageVi: 'Lùi thì (Hiện tại đơn → Quá khứ đơn, Hiện tại tiếp diễn → Quá khứ tiếp diễn, will → would) và đổi trạng từ (today → that day, now → then).',
    signalsVi: 'said that, told me that, the next day, the day before.',
    exampleEn: 'Nam said that robot teachers would help students check attendance the next year.',
    exampleVi: 'Nam nói rằng giáo viên rô-bốt sẽ giúp học sinh điểm danh vào năm sau.',
    examTrapVi: '"said to me" → đúng, hoặc "told me" → đúng; KHÔNG viết "told to me" hay "said me".',
  },
  {
    unit: 12,
    title: 'Câu tường thuật dạng câu hỏi (Reported Speech: Questions)',
    formula: 'S + asked (sb) + if/whether / Wh-word + S + V(lùi thì) (chấm câu, không dấu hỏi)',
    usageVi: 'Đưa động từ về trật tự câu khẳng định (S + V), bỏ trợ động từ do/does/did và lùi thì.',
    signalsVi: 'asked if, wondered whether, wanted to know where...',
    exampleEn: 'Minh asked his teacher whether scientists had found water on Mars.',
    exampleVi: 'Minh hỏi cô giáo liệu các nhà khoa học đã tìm thấy nước trên sao Hỏa chưa.',
    examTrapVi: 'Rất hay bẫy đảo ngữ trong câu gián tiếp (Sai: "asked where did he live" → Đúng: "asked where he lived").',
  },
];

export const GRADE_12_GRAMMAR_RULES: MultiGradeGrammarRule[] = [
  {
    unit: 1,
    title: 'Quá khứ đơn vs. Quá khứ tiếp diễn (Past Simple vs. Past Continuous)',
    formula: 'Past Simple: S + V2/ed | Past Continuous: S + was/were + V-ing',
    usageVi: 'Dùng Past Continuous diễn tả hành động đang diễn ra làm nền trong tiểu sử, Past Simple cho hành động đột ngột xen vào hoặc liệt kê sự kiện lịch sử.',
    signalsVi: 'while, when, at that time, in 1945.',
    exampleEn: 'While Dang Thuy Tram was working at a field hospital, she wrote her famous diary.',
    exampleVi: 'Trong lúc đang công tác tại bệnh xá dã chiến, Đặng Thùy Trâm đã viết cuốn nhật ký nổi tiếng.',
    examTrapVi: 'Các động từ trạng thái (know, love, own) không chia Quá khứ tiếp diễn.',
  },
  {
    unit: 2,
    title: 'Mạo từ (a, an, the, zero article) trong bối cảnh đa văn hóa',
    formula: 'a/an (chưa xác định, số ít) | the (duy nhất, đã nhắc tới, so sánh nhất) | Ø (tổng quát)',
    usageVi: 'Dùng "the" với tên quốc gia có Kingdom/States/Republic, dãy núi, sông biển, nhạc cụ.',
    signalsVi: 'play the guitar, the USA, in Ø Viet Nam.',
    exampleEn: 'She plays the traditional Dan Bau while studying in the United Kingdom.',
    exampleVi: 'Cô ấy chơi đàn bầu truyền thống khi du học tại Vương quốc Anh.',
    examTrapVi: 'Không dùng "the" trước tên môn thể thao (play football) nhưng dùng "the" trước nhạc cụ.',
  },
  {
    unit: 3,
    title: 'Động từ đi với giới từ & Mệnh đề quan hệ với ", which"',
    formula: 'care about, rely on, prepare for, clean up | Clause 1, which + V(số ít)...',
    usageVi: '", which" đứng sau dấu phẩy thay cho toàn bộ mệnh đề phía trước để nêu nhận xét/hệ quả.',
    signalsVi: 'Dấu phẩy + which + động từ số ít.',
    exampleEn: 'Our class switched to reusable bottles, which significantly reduced plastic waste.',
    exampleVi: 'Lớp chúng tôi chuyển sang dùng bình tái sử dụng, điều này giảm đáng kể rác thải nhựa.',
    examTrapVi: 'Không bao giờ thay ", which" bằng ", that" sau dấu phẩy.',
  },
  {
    unit: 4,
    title: 'Thì Hiện tại hoàn thành & So sánh kép (Double Comparatives)',
    formula: 'The + adj-er/more adj + S + V, the + adj-er/more adj + S + V | more and more + adj',
    usageVi: 'Diễn tả hai vế biến thiên tỉ lệ thuận hoặc tỉ lệ nghịch trong quá trình đô thị hóa.',
    signalsVi: 'The more..., the more...; increasingly.',
    exampleEn: 'The more crowded cities become, the higher housing prices rise.',
    exampleVi: 'Thành phố càng trở nên đông đúc thì giá nhà càng tăng cao.',
    examTrapVi: 'Thiếu "The" ở vế đầu hoặc vế sau là lỗi sai cấu trúc so sánh kép.',
  },
  {
    unit: 5,
    title: 'Câu đơn, câu ghép và câu phức (Complex Sentences in Workplace)',
    formula: 'Although/Even though + Clause | Because of + N/V-ing | So that + Clause',
    usageVi: 'Phân biệt liên từ nối mệnh đề (although, because) với giới từ nối cụm danh từ (despite, in spite of, because of).',
    signalsVi: 'Although vs Despite; Because vs Because of.',
    exampleEn: 'Although the shift was demanding, he gained valuable on-the-job experience.',
    exampleVi: 'Mặc dù ca làm việc vất vả, anh ấy đã tích lũy được kinh nghiệm thực tế quý giá.',
    examTrapVi: 'Không bao giờ dùng cả "Although" và "but" trong cùng một câu.',
  },
  {
    unit: 6,
    title: 'Thể sai khiến chủ động & bị động (Active & Passive Causatives)',
    formula: 'Active: have sb V-bare / get sb to V | Passive: have/get + sth + V3/ed',
    usageVi: 'Diễn tả việc nhờ AI, kỹ thuật viên hoặc hệ thống thực hiện một tác vụ nào đó.',
    signalsVi: 'have + thing + V3/ed; get + person + to V.',
    exampleEn: 'The company had an AI chatbot handle basic customer inquiries automatically.',
    exampleVi: 'Công ty đã để chatbot AI tự động xử lý các câu hỏi cơ bản của khách hàng.',
    examTrapVi: '"have + người + V-bare" khác với "get + người + to V" (có "to").',
  },
  {
    unit: 7,
    title: 'Mệnh đề cách thức (as if / as though) & kết quả (so...that / such...that)',
    formula: 'so + adj/adv + that | such + (a/an) + adj + N + that | S + V + as if + S + V(lùi thì)',
    usageVi: 'Nhấn mạnh mức độ lan truyền của truyền thông đại chúng và tình huống giả định không có thật.',
    signalsVi: 'so fast that, such a viral post that, as if.',
    exampleEn: 'The news spread so quickly that millions of viewers saw it within an hour.',
    exampleVi: 'Tin tức lan nhanh đến mức hàng triệu người xem đã thấy nó trong vòng một giờ.',
    examTrapVi: 'Nếu có "many/much/few/little + N", vẫn dùng SO (ví dụ: so many viewers that), không dùng SUCH.',
  },
  {
    unit: 8,
    title: 'Mệnh đề điều kiện & so sánh (Provided that, As long as, Unless)',
    formula: 'Provided (that) / As long as + S + V, S + will + V | Than / As...as',
    usageVi: 'Diễn tả điều kiện chặt chẽ để bảo vệ các loài động vật hoang dã.',
    signalsVi: 'as long as (miễn là), provided that, unless.',
    exampleEn: 'Endangered rhinos will survive as long as governments stop illegal poaching.',
    exampleVi: 'Tê giác quý hiếm sẽ tồn tại miễn là chính phủ ngăn chặn nạn săn trộm.',
    examTrapVi: 'Không dùng "will" trong mệnh đề điều kiện bắt đầu bằng as long as / provided that.',
  },
  {
    unit: 9,
    title: 'Cụm động từ 3 thành phần (Three-word Phrasal Verbs)',
    formula: 'keep up with, look forward to, put up with, cut down on, live up to, get on with',
    usageVi: 'Các cụm động từ gồm Động từ + Trạng từ + Giới từ đi kèm tân ngữ phía sau.',
    signalsVi: 'keep up with technology (theo kịp công nghệ), look forward to + V-ing.',
    exampleEn: 'Young workers must keep up with new digital skills to advance their careers.',
    exampleVi: 'Người lao động trẻ phải theo kịp các kỹ năng số mới để thăng tiến.',
    examTrapVi: 'Sau "look forward to" là V-ing hoặc Danh từ, không phải V-bare.',
  },
  {
    unit: 10,
    title: 'Câu tường thuật lời yêu cầu, mệnh lệnh, đề nghị & khuyên bảo',
    formula: 'ask/tell/advise/remind/encourage + O + (not) to V | offer + to V',
    usageVi: 'Tường thuật lời động viên học tập suốt đời bằng cấu trúc V + O + to V.',
    signalsVi: 'advised me to, reminded us not to, offered to help.',
    exampleEn: 'My mentor advised me to brush up on my foreign languages through lifelong learning.',
    exampleVi: 'Người cố vấn khuyên tôi nên trau dồi lại ngoại ngữ thông qua việc học suốt đời.',
    examTrapVi: 'Không dùng "suggest + sb + to V" (phải dùng suggest + V-ing hoặc suggest + that + S + V).',
  },
];

export const GRADE_8_QUESTIONS: Question[] = GRADE_8_FULL_QUESTIONS;

export const GRADE_9_QUESTIONS: Question[] = GRADE_9_FULL_QUESTIONS;

export const GRADE_12_QUESTIONS: Question[] = GRADE_12_FULL_QUESTIONS;

export const MULTI_GRADE_PRESET_EXAMS: ExamConfig[] = [
  ...GRADE_8_PRESET_EXAMS,
  ...GRADE_9_PRESET_EXAMS,
  ...GRADE_12_PRESET_EXAMS,
];
