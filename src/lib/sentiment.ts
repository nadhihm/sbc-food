import { MenuReview } from '@/types';

const POSITIVE_KEYWORDS = [
  'enak',
  'lezat',
  'gurih',
  'mantap',
  'segar',
  'empuk',
  'lembut',
  'nikmat',
  'favorit',
  'juara',
  'murah',
  'hemat',
  'pas',
  'kental',
  'nagih',
  'suka',
  'bagus',
  'puas',
  'cepat',
  'ramah',
  'bersih',
  'hangat',
  'kenyal',
  'recommended',
  'rekomendasi',
  'sedap',
  'mantul',
  'top',
  'manis',
  'wangi',
];

const NEGATIVE_KEYWORDS = [
  'tidak enak',
  'ga enak',
  'gak enak',
  'kurang enak',
  'kurang pas',
  'keasinan',
  'asin',
  'hambar',
  'dingin',
  'alot',
  'keras',
  'basi',
  'lama',
  'mahal',
  'kecewa',
  'bau',
  'amis',
  'sedikit',
  'pelit',
  'kotor',
  'pahit',
  'gosong',
  'jelek',
  'buruk',
  'payah',
  'lembek',
  'encer',
  'asam',
  'kecut',
  'mentah',
  'zonk',
  'parah',
];

export function classifyReviewSentiment(
  rating: number,
  comment: string
): 'positive' | 'negative' {
  const lower = comment.toLowerCase();

  let posScore = 0;
  let negScore = 0;

  NEGATIVE_KEYWORDS.forEach((kw) => {
    if (lower.includes(kw)) negScore += kw.includes(' ') ? 2 : 1;
  });

  POSITIVE_KEYWORDS.forEach((kw) => {
    // Avoid counting "enak" inside "tidak enak" / "ga enak" / "gak enak"
    if (
      kw === 'enak' &&
      (lower.includes('tidak enak') ||
        lower.includes('ga enak') ||
        lower.includes('gak enak') ||
        lower.includes('kurang enak'))
    ) {
      return;
    }
    if (lower.includes(kw)) posScore += 1;
  });

  if (rating <= 2) {
    return 'negative';
  }
  if (rating === 3) {
    return negScore > posScore ? 'negative' : 'positive';
  }
  // Rating 4 or 5: negative only if comment overwhelmingly expresses complaint
  if (negScore >= 2 && posScore === 0) {
    return 'negative';
  }
  return 'positive';
}

export interface SentimentSummary {
  averageRating: number;
  formattedRating: string;
  totalReviews: number;
  positiveCount: number;
  negativeCount: number;
  isNegativeMajority: boolean;
  positiveComments: MenuReview[];
  positiveConclusion: string | null;
}

const THEME_LABELS: Array<{ keywords: string[]; phrase: string }> = [
  { keywords: ['gurih', 'kaldu', 'cuko', 'kental', 'sedap'], phrase: 'rasa gurih dan bumbu pas' },
  { keywords: ['lembut', 'empuk', 'kenyal'], phrase: 'tekstur lembut dan kenyal' },
  { keywords: ['segar', 'dingin', 'manis', 'wangi'], phrase: 'segar dan nikmat' },
  { keywords: ['murah', 'hemat', 'porsi', 'kenyang'], phrase: 'porsi pas dengan harga ramah mahasiswa' },
  { keywords: ['cepat', 'ramah', 'hangat', 'bersih'], phrase: 'penyajian hangat dan cepat' },
];

export function analyzeSentiment(
  reviews: MenuReview[],
  fallbackRating = 4.8
): SentimentSummary {
  if (reviews.length === 0) {
    const rounded = Number(fallbackRating.toFixed(1));
    return {
      averageRating: rounded,
      formattedRating: `${rounded.toFixed(1)}/5`,
      totalReviews: 0,
      positiveCount: 0,
      negativeCount: 0,
      isNegativeMajority: false,
      positiveComments: [],
      positiveConclusion: null,
    };
  }

  const totalScore = reviews.reduce((acc, r) => acc + r.rating, 0);
  const averageRating = Number((totalScore / reviews.length).toFixed(1));
  const positiveReviews = reviews.filter((r) => r.sentiment === 'positive');
  const negativeCount = reviews.length - positiveReviews.length;
  const isNegativeMajority = negativeCount > positiveReviews.length;

  // When negative comments dominate, hide all comments & conclusions completely
  if (isNegativeMajority) {
    return {
      averageRating,
      formattedRating: `${averageRating.toFixed(1)}/5`,
      totalReviews: reviews.length,
      positiveCount: positiveReviews.length,
      negativeCount,
      isNegativeMajority: true,
      positiveComments: [],
      positiveConclusion: null,
    };
  }

  const matchedThemes: string[] = [];
  const combinedPositiveText = positiveReviews.map((r) => r.comment.toLowerCase()).join(' ');
  THEME_LABELS.forEach((t) => {
    if (t.keywords.some((kw) => combinedPositiveText.includes(kw))) {
      matchedThemes.push(t.phrase);
    }
  });

  const leadQuote = positiveReviews[0]?.comment?.trim();
  const themeSummary =
    matchedThemes.length > 0
      ? matchedThemes.slice(0, 2).join(', ')
      : leadQuote || 'disukai mayoritas pembeli';

  const positiveConclusion = `${positiveReviews.length} dari ${reviews.length} ulasan menilai positif: ${themeSummary}.`;

  return {
    averageRating,
    formattedRating: `${averageRating.toFixed(1)}/5`,
    totalReviews: reviews.length,
    positiveCount: positiveReviews.length,
    negativeCount,
    isNegativeMajority: false,
    positiveComments: positiveReviews,
    positiveConclusion,
  };
}

export type ReviewAspectKey = 'rasa' | 'harga_porsi' | 'pelayanan' | 'kebersihan';

export interface AspectSentimentStat {
  key: ReviewAspectKey;
  label: string;
  positive: number;
  negative: number;
  totalMentions: number;
  positiveRate: number;
}

export interface AspectNLPAnalysisResult {
  aspects: AspectSentimentStat[];
  topKeywords: Array<{ word: string; count: number }>;
  totalAnalyzed: number;
}

const ASPECT_RULES: Array<{
  key: ReviewAspectKey;
  label: string;
  posWords: string[];
  negWords: string[];
}> = [
  {
    key: 'rasa',
    label: 'Rasa & Kualitas',
    posWords: [
      'enak',
      'lezat',
      'gurih',
      'mantap',
      'mantul',
      'segar',
      'empuk',
      'lembut',
      'nikmat',
      'sedap',
      'juara',
      'nagih',
      'manis',
      'kental',
      'kenyal',
      'hangat',
      'pas',
    ],
    negWords: [
      'keasinan',
      'asin',
      'hambar',
      'dingin',
      'alot',
      'keras',
      'basi',
      'amis',
      'pahit',
      'gosong',
      'lembek',
      'encer',
      'asam',
      'kecut',
      'mentah',
      'zonk',
    ],
  },
  {
    key: 'harga_porsi',
    label: 'Harga & Porsi',
    posWords: ['murah', 'hemat', 'kenyang', 'terjangkau', 'melimpah', 'worth', 'banyak'],
    negWords: ['mahal', 'sedikit', 'dikit', 'pelit', 'kecil', 'kurang'],
  },
  {
    key: 'pelayanan',
    label: 'Pelayanan & Cepat',
    posWords: ['cepat', 'ramah', 'cepet', 'sigap', 'bagus', 'puas', 'sopan', 'top'],
    negWords: ['lama', 'lambat', 'lelet', 'antri', 'jutek', 'kecewa', 'parah', 'salah'],
  },
  {
    key: 'kebersihan',
    label: 'Kebersihan',
    posWords: ['bersih', 'rapi', 'higienis', 'wangi', 'sehat'],
    negWords: ['kotor', 'jorok', 'bau', 'kumuh'],
  },
];

const REVIEW_STOPWORDS = new Set([
  'yang',
  'dan',
  'di',
  'ke',
  'dari',
  'ini',
  'itu',
  'nya',
  'juga',
  'sama',
  'untuk',
  'buat',
  'tapi',
  'kalau',
  'kalo',
  'banget',
  'sangat',
  'sekali',
  'udah',
  'sudah',
  'lagi',
  'aja',
  'saja',
  'kok',
  'nih',
  'sih',
  'jadi',
  'beli',
  'pesan',
  'makan',
  'minum',
  'stan',
  'kantin',
  'menu',
  'saya',
  'aku',
  'kami',
  'bisa',
]);

/**
 * Ekstraksi Sentimen Berbasis Aspek (ABSA Beta NLP) + Frekuensi Kata Kunci
 */
export function analyzeReviewAspects(reviews: MenuReview[]): AspectNLPAnalysisResult {
  const counts: Record<ReviewAspectKey, { pos: number; neg: number }> = {
    rasa: { pos: 0, neg: 0 },
    harga_porsi: { pos: 0, neg: 0 },
    pelayanan: { pos: 0, neg: 0 },
    kebersihan: { pos: 0, neg: 0 },
  };

  const wordFreq = new Map<string, number>();

  reviews.forEach((rev) => {
    const normalized = rev.comment
      .toLowerCase()
      .replace(/\b(ga|gak|gk|ngga|nggak|ndak|tdk)\b/g, 'tidak')
      .replace(/[^a-z0-9\s]/g, ' ');

    const tokens = normalized.split(/\s+/).filter(Boolean);

    tokens.forEach((tok, idx) => {
      if (tok.length >= 3 && !REVIEW_STOPWORDS.has(tok) && tok !== 'tidak') {
        wordFreq.set(tok, (wordFreq.get(tok) || 0) + 1);
      }

      const prevToken = idx > 0 ? tokens[idx - 1] : '';
      const isNegated =
        prevToken === 'tidak' || prevToken === 'kurang' || prevToken === 'jangan' || prevToken === 'bukan';

      ASPECT_RULES.forEach((rule) => {
        if (rule.posWords.includes(tok)) {
          if (isNegated) counts[rule.key].neg += 1;
          else counts[rule.key].pos += 1;
        } else if (rule.negWords.includes(tok)) {
          // Contoh: "tidak pelit" / "tidak lama" bernilai positif
          if (isNegated) counts[rule.key].pos += 1;
          else counts[rule.key].neg += 1;
        }
      });
    });
  });

  const aspects: AspectSentimentStat[] = ASPECT_RULES.map((rule) => {
    const { pos, neg } = counts[rule.key];
    const totalMentions = pos + neg;
    const positiveRate = totalMentions > 0 ? Math.round((pos / totalMentions) * 100) : 0;
    return {
      key: rule.key,
      label: rule.label,
      positive: pos,
      negative: neg,
      totalMentions,
      positiveRate,
    };
  });

  const topKeywords = Array.from(wordFreq.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6)
    .map(([word, count]) => ({ word, count }));

  return {
    aspects,
    topKeywords,
    totalAnalyzed: reviews.length,
  };
}
