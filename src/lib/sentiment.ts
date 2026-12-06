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
