import { MenuItem, MenuReview } from '@/types';
import { analyzeSentiment } from '@/lib/sentiment';

const SLANG_NORMALIZATION: Record<string, string> = {
  ga: 'tidak',
  gak: 'tidak',
  gk: 'tidak',
  ngga: 'tidak',
  nggak: 'tidak',
  ndak: 'tidak',
  dak: 'tidak',
  tdk: 'tidak',
  tak: 'tidak',
  jgn: 'jangan',
  yg: 'yang',
  dg: 'dengan',
  dgn: 'dengan',
  utk: 'untuk',
  sm: 'sama',
  pke: 'pakai',
  pake: 'pakai',
  pds: 'pedas',
  pedes: 'pedas',
  mkn: 'makan',
  mam: 'makan',
  laper: 'lapar',
  mnm: 'minum',
  murmer: 'murah',
  enyak: 'enak',
  bgt: 'banget',
  bener: 'benar',
  rekomen: 'rekomendasi',
  rekomend: 'rekomendasi',
  fav: 'favorit',
  best: 'terbaik',
  bestseller: 'terlaris',
  bwah: 'bawah',
  max: 'maksimal',
  maks: 'maksimal',
  min: 'minimal',
};

const STOPWORDS = new Set<string>([
  'aku',
  'saya',
  'gue',
  'gw',
  'kami',
  'kita',
  'kamu',
  'mau',
  'pengen',
  'ingin',
  'cari',
  'carikan',
  'tolong',
  'dong',
  'deh',
  'sih',
  'nih',
  'yah',
  'ya',
  'kak',
  'bang',
  'min',
  'admin',
  'ada',
  'yang',
  'di',
  'ke',
  'dari',
  'buat',
  'untuk',
  'sama',
  'dengan',
  'pakai',
  'aja',
  'saja',
  'kali',
  'bisa',
  'kasih',
  'tampilin',
  'tampilkan',
  'rekomendasi',
  'menu',
  'makanan',
  'kantin',
  'stan',
  'sbc',
  'food',
  'paling',
  'banget',
  'lagi',
  'sedang',
  'apa',
  'mana',
  'tapi',
  'atau',
  'dan',
  'diatas',
  'dibawah',
  'bawah',
  'atas',
  'maksimal',
  'budget',
  'harga',
  'uang',
  'rupiah',
  'rp',
]);

export interface NLPQueryIntent {
  rawQuery: string;
  normalizedText: string;
  rawTokens: string[];
  cleanTokens: string[];
  maxPrice: number | null;
  minPrice: number | null;
  excludeSpicy: boolean;
  excludeSweet: boolean;
  preferSpicy: boolean;
  preferCheap: boolean;
  preferPopular: boolean;
  categoryHint: 'makanan' | 'minuman' | 'snack' | null;
  detectedTags: string[];
}

export interface NLPRecommendationItem {
  item: MenuItem;
  score: number;
  matchPercent: number;
  reasons: string[];
}

export interface NLPSearchResult {
  intent: NLPQueryIntent;
  recommendations: NLPRecommendationItem[];
  botReply: string;
  isFallbackPopular: boolean;
}

function parseRupiahShorthand(numStr: string, unit?: string): number {
  const cleanedDigits = numStr.replace(/[.,]/g, '');
  const base = Number(cleanedDigits);
  if (!Number.isFinite(base) || base <= 0) return 0;
  const u = (unit || '').toLowerCase();
  if (u === 'k' || u === 'rb' || u === 'ribu' || u === 'ribuan') {
    return base < 1000 ? base * 1000 : base;
  }
  // Angka kecil tanpa unit setelah kata budget/dibawah (misal "dibawah 15")
  if (base <= 100) return base * 1000;
  return base;
}

export function levenshteinDistance(a: string, b: string): number {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;

  const prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  const curr = new Array<number>(b.length + 1);

  for (let i = 1; i <= a.length; i++) {
    curr[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(
        curr[j - 1] + 1,
        prev[j] + 1,
        prev[j - 1] + cost
      );
    }
    for (let j = 0; j <= b.length; j++) {
      prev[j] = curr[j];
    }
  }
  return prev[b.length];
}

function isFuzzyTokenMatch(queryToken: string, candidateText: string): boolean {
  if (queryToken.length < 3) return false;
  if (candidateText.includes(queryToken)) return true;

  // Hindari salah cocok typo pada kata super pendek (<= 3 huruf seperti "hai", "apa", "kok")
  if (queryToken.length < 4) return false;

  const words = candidateText
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 4);

  const maxDist = queryToken.length >= 6 ? 2 : 1;
  return words.some((w) => {
    if (Math.abs(w.length - queryToken.length) > maxDist) return false;
    return levenshteinDistance(queryToken, w) <= maxDist;
  });
}

/**
 * Pipeline NLP Beta:
 * 1. Case folding + normalisasi singkatan & budget angka
 * 2. Tokenizing & stopword removal Bahasa Indonesia
 * 3. Ekstraksi intent, negasi rasa, dan batasan harga
 */
export function extractQueryIntent(rawQuery: string): NLPQueryIntent {
  let normalized = rawQuery.toLowerCase().trim();

  // Normalisasi angka budget seperti "15rb", "15 k", "15.000", "20ribu"
  let maxPrice: number | null = null;
  let minPrice: number | null = null;

  const maxMatch = normalized.match(
    /(?:di\s*bawah|bawah|kurang\s*dari|maksimal|maks|max|budget|modal|uang|punya|<|<=)\s*(?:rp\s*)?(\d+(?:[.,]\d+)?)\s*(k|rb|ribuan|ribu)?\b/
  );
  if (maxMatch) {
    const val = parseRupiahShorthand(maxMatch[1], maxMatch[2]);
    if (val > 0) maxPrice = val;
  } else {
    const standaloneBudget = normalized.match(/\b(\d{1,3})\s*(k|rb|ribuan|ribu)\b/);
    if (standaloneBudget) {
      const val = parseRupiahShorthand(standaloneBudget[1], standaloneBudget[2]);
      if (val > 0) maxPrice = val;
    }
  }

  const minMatch = normalized.match(
    /(?:di\s*atas|atas|lebih\s*dari|minimal|min|mulai|>|>=)\s*(?:rp\s*)?(\d+(?:[.,]\d+)?)\s*(k|rb|ribuan|ribu)?\b/
  );
  if (minMatch) {
    const val = parseRupiahShorthand(minMatch[1], minMatch[2]);
    if (val > 0) minPrice = val;
  }

  // Bersihkan karakter selain huruf/angka/spasi dan normalisasi slang
  const cleaned = normalized
    .replace(/di\s+bawah/g, 'dibawah')
    .replace(/di\s+atas/g, 'diatas')
    .replace(/[^a-z0-9\s]/g, ' ');

  const rawTokens = cleaned
    .split(/\s+/)
    .filter(Boolean)
    .map((tok) => SLANG_NORMALIZATION[tok] || tok);

  normalized = rawTokens.join(' ');

  // Deteksi negasi untuk rasa pedas & manis
  const excludeSpicy =
    /\b(?:tidak|jangan|tanpa|no|anti|kurang)\s+(?:yang\s+)?(?:pedas|sambal|cabe|cabai|level)\b/.test(
      normalized
    );
  const excludeSweet =
    /\b(?:tidak|jangan|tanpa|no|kurang)\s+(?:yang\s+)?(?:manis|gula)\b/.test(
      normalized
    );

  const preferSpicy =
    !excludeSpicy &&
    /\b(?:pedas|sambal|cabe|cabai|geprek|cuko|nampol|hot)\b/.test(normalized);

  const preferCheap =
    /\b(?:murah|hemat|terjangkau|ekonomis|irit|kost|tanggal tua)\b/.test(
      normalized
    );

  const preferPopular =
    /\b(?:laris|terlaris|favorit|populer|terbaik|rating|bintang|rekomendasi|enak|juara)\b/.test(
      normalized
    );

  let categoryHint: 'makanan' | 'minuman' | 'snack' | null = null;
  if (/\b(?:minum|minuman|haus|segar|jus|es|kopi|teh|boba|susu|jeruk)\b/.test(normalized)) {
    categoryHint = 'minuman';
  } else if (/\b(?:ngemil|camilan|snack|jajan|martabak|takoyaki|gorengan|somai)\b/.test(normalized)) {
    categoryHint = 'snack';
  } else if (/\b(?:makan|lapar|kenyang|berat|nasi|ayam|mie|tekwan|model|pempek)\b/.test(normalized)) {
    categoryHint = 'makanan';
  }

  // Stopword removal + hapus token angka harga & kata negasi dari kata kunci pencocokan teks
  const cleanTokens = rawTokens.filter((tok) => {
    if (STOPWORDS.has(tok)) return false;
    if (/^\d+(k|rb|ribu|ribuan)?$/.test(tok)) return false;
    if (tok === 'tidak' || tok === 'jangan' || tok === 'tanpa' || tok === 'no') {
      return false;
    }
    if (excludeSpicy && (tok === 'pedas' || tok === 'sambal' || tok === 'cabe')) {
      return false;
    }
    if (excludeSweet && (tok === 'manis' || tok === 'gula')) {
      return false;
    }
    if (tok === 'hemat' || tok === 'murah') {
      return false;
    }
    return tok.length >= 2;
  });

  const detectedTags: string[] = [];
  if (maxPrice !== null) {
    detectedTags.push(`Budget ≤ Rp ${maxPrice.toLocaleString('id-ID')}`);
  } else if (preferCheap) {
    detectedTags.push('Menu Hemat');
  }
  if (minPrice !== null) {
    detectedTags.push(`Harga ≥ Rp ${minPrice.toLocaleString('id-ID')}`);
  }
  if (excludeSpicy) detectedTags.push('Tidak Pedas');
  if (excludeSweet) detectedTags.push('Tidak Manis');
  if (preferSpicy) detectedTags.push('Suka Pedas');
  if (preferPopular) detectedTags.push('Rating / Favorit');
  if (categoryHint) {
    detectedTags.push(
      categoryHint === 'minuman'
        ? 'Minuman'
        : categoryHint === 'snack'
          ? 'Camilan'
          : 'Makanan'
    );
  }

  return {
    rawQuery,
    normalizedText: normalized,
    rawTokens,
    cleanTokens,
    maxPrice,
    minPrice,
    excludeSpicy,
    excludeSweet,
    preferSpicy,
    preferCheap,
    preferPopular,
    categoryHint,
    detectedTags,
  };
}

function detectConversationalIntent(
  rawQuery: string,
  normalizedText: string
): { botReply: string; tags: string[] } | null {
  const q = normalizedText.trim();
  const isGreeting =
    /^(?:hai+|hay+|hei+|halo+|hallo+|hello+|hi+|p+|permisi|assalamualaikum|assalamu['\s]?alaikum|selamat\s+(?:pagi|siang|sore|malam)|pagi+|siang+|sore+|malam+)(?:\s+(?:kak|min|bot|bang|sbc|semua|admin))?$/.test(
      q
    );

  if (isGreeting) {
    return {
      botReply:
        'Hai! Selamat datang di Sentra SBC Food UIN Raden Fatah 👋 Ada yang lagi dicari? Kamu bisa tanya langsung misalnya "ayam yang tidak pedas di bawah 15rb", "pempek", atau "minuman segar murah"!',
      tags: ['Sapaan'],
    };
  }

  if (
    /^(?:apa\s*kabar|kabar|siapa\s+kamu|kamu\s+siapa|bisa\s+apa|bantu\s+apa)/.test(q) ||
    rawQuery.toLowerCase().includes('apa kabar')
  ) {
    return {
      botReply:
        'Alhamdulillah baik! Saya Asisten Menu SBC Food (Beta NLP). Saya bisa bantu carikan menu sesuai budget, tingkat pedas, atau stan favoritmu. Lagi pengen makan atau minum apa nih?',
      tags: ['Asisten SBC'],
    };
  }

  if (/\b(?:makasih|terima\s*kasih|terimakasih|thanks|thank\s*you|oke|ok|siap|mantap)\b/.test(q) && q.split(/\s+/).length <= 5) {
    return {
      botReply:
        'Sama-sama! Kalau masih bingung mau pesan apa atau mau cek menu hemat di SBC Food, tinggal ketik saja di sini ya 😊',
      tags: ['Terima Kasih'],
    };
  }

  if (/\b(?:cara\s+pesan|cara\s+order|cara\s+bayar|gimana\s+pesan|qris|tunai|kasir)\b/.test(q)) {
    return {
      botReply:
        'Cara pesannya gampang: pilih menu atau klik "+ Pesan" di sini → buka Keranjang → isi nama & nomor meja → pilih bayar via QRIS Sentral atau Tunai di Kasir Sentral BLU. Pesanan lunas otomatis masuk ke dapur stan!',
      tags: ['Panduan Order'],
    };
  }

  return null;
}

export function searchMenusWithNLP(
  rawQuery: string,
  availableMenus: MenuItem[],
  reviews: MenuReview[]
): NLPSearchResult {
  const intent = extractQueryIntent(rawQuery);
  const chatOnlyReply = detectConversationalIntent(rawQuery, intent.normalizedText);
  if (chatOnlyReply) {
    return {
      intent: {
        ...intent,
        detectedTags: chatOnlyReply.tags,
      },
      recommendations: [],
      botReply: chatOnlyReply.botReply,
      isFallbackPopular: false,
    };
  }

  // Filter awal berdasarkan batasan keras (budget & negasi pedas)
  let pool = availableMenus.filter((item) => {
    if (intent.maxPrice !== null && item.price > intent.maxPrice) return false;
    if (intent.minPrice !== null && item.price < intent.minPrice) return false;

    if (intent.excludeSpicy) {
      const spicyText = `${item.name} ${item.description}`.toLowerCase();
      if ((item.spicyLevel && item.spicyLevel > 0) || /\b(pedas|sambal|geprek|mercon)\b/.test(spicyText)) {
        return false;
      }
    }

    if (intent.excludeSweet) {
      const sweetText = `${item.name} ${item.description}`.toLowerCase();
      if (/\b(manis|coklat|cokelat|susu|keju|brown sugar|caramel)\b/.test(sweetText)) {
        return false;
      }
    }
    return true;
  });

  if (intent.categoryHint === 'minuman') {
    const drinksOnly = pool.filter((m) => m.category === 'minuman');
    if (drinksOnly.length > 0) pool = drinksOnly;
  }

  // Hitung rating ulasan per menu
  const ratingMap = new Map<string, { avg: number; count: number; isNegativeMajority: boolean }>();
  availableMenus.forEach((m) => {
    const itemReviews = reviews.filter((r) => r.menuId === m.id);
    const summary = analyzeSentiment(itemReviews, 4.8);
    ratingMap.set(m.id, {
      avg: summary.averageRating,
      count: summary.totalReviews,
      isNegativeMajority: summary.isNegativeMajority,
    });
  });

  const maxPossibleKeywordScore = Math.max(1, intent.cleanTokens.length * 40);

  const scored: NLPRecommendationItem[] = pool
    .map((item) => {
      const nameLower = item.name.toLowerCase();
      const descLower = item.description.toLowerCase();
      const tenantLower = item.tenantName.toLowerCase();
      const reasons: string[] = [];
      let score = 0;
      let matchedKeywordCount = 0;

      intent.cleanTokens.forEach((tok) => {
        if (nameLower.includes(tok)) {
          score += 42;
          matchedKeywordCount += 1;
        } else if (tenantLower.includes(tok)) {
          score += 24;
          matchedKeywordCount += 1;
        } else if (descLower.includes(tok)) {
          score += 18;
          matchedKeywordCount += 1;
        } else if (isFuzzyTokenMatch(tok, nameLower)) {
          score += 26;
          matchedKeywordCount += 1;
        } else if (isFuzzyTokenMatch(tok, `${descLower} ${tenantLower}`)) {
          score += 12;
          matchedKeywordCount += 1;
        }
      });

      if (intent.categoryHint && item.category === intent.categoryHint) {
        score += 18;
      }

      if (intent.preferSpicy) {
        if ((item.spicyLevel && item.spicyLevel > 0) || /\b(pedas|sambal|cuko|geprek)\b/.test(`${nameLower} ${descLower}`)) {
          score += 32;
          reasons.push('Cita rasa pedas');
        }
      }

      if (intent.preferCheap || intent.maxPrice !== null) {
        if (item.price <= 15000) {
          score += 16;
        }
        if (intent.maxPrice !== null) {
          reasons.push(`Harga pas (Rp ${item.price.toLocaleString('id-ID')})`);
        } else {
          reasons.push('Harga hemat');
        }
      }

      if (intent.excludeSpicy) {
        reasons.push('Tidak pedas');
      }

      const reviewStats = ratingMap.get(item.id);
      if (reviewStats) {
        if (reviewStats.isNegativeMajority) {
          score -= 25;
        } else if (reviewStats.count > 0) {
          score += reviewStats.avg * (intent.preferPopular ? 6 : 2.5);
          if (intent.preferPopular) {
            reasons.push(`Rating ${reviewStats.avg.toFixed(1)}/5`);
          }
        }
      }

      if (item.isPopular) {
        score += intent.preferPopular ? 18 : 6;
        if (intent.preferPopular && reasons.length < 2) {
          reasons.push('Menu favorit');
        }
      }

      if (matchedKeywordCount > 0 && reasons.length === 0) {
        reasons.push('Cocok dengan kata kunci');
      }

      const rawPercent =
        intent.cleanTokens.length > 0
          ? Math.min(99, Math.max(68, Math.round((score / (maxPossibleKeywordScore + 25)) * 100)))
          : Math.min(98, Math.max(75, Math.round(score + 52)));

      return {
        item,
        score,
        matchPercent: rawPercent,
        reasons: reasons.slice(0, 2),
        hasTextMatch: matchedKeywordCount > 0,
      };
    })
    .filter((entry) => {
      // Kalau user mengetik kata kunci spesifik dan tidak ada filter constraint lain, prioritaskan yang cocok teksnya
      const hasConstraint =
        intent.maxPrice !== null ||
        intent.minPrice !== null ||
        intent.excludeSpicy ||
        intent.excludeSweet ||
        intent.preferSpicy ||
        intent.preferCheap ||
        intent.preferPopular ||
        intent.categoryHint !== null;
      if (intent.cleanTokens.length > 0 && !hasConstraint) {
        return entry.hasTextMatch;
      }
      return entry.score > 0 || hasConstraint;
    })
    .sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      if (intent.preferCheap || intent.maxPrice !== null) {
        return a.item.price - b.item.price;
      }
      return (b.item.isPopular ? 1 : 0) - (a.item.isPopular ? 1 : 0);
    });

  if (scored.length > 0) {
    const topMatches = scored.slice(0, 4).map(({ item, score, matchPercent, reasons }) => ({
      item,
      score,
      matchPercent,
      reasons,
    }));

    const replyParts: string[] = [];
    if (intent.detectedTags.length > 0) {
      replyParts.push(`Saya menangkap preferensi: ${intent.detectedTags.join(', ')}.`);
    }
    replyParts.push(
      `Berikut ${topMatches.length} rekomendasi terbaik yang tersedia saat ini:`
    );

    return {
      intent,
      recommendations: topMatches,
      botReply: replyParts.join(' '),
      isFallbackPopular: false,
    };
  }

  // Fallback bila kombinasi constraint terlalu sempit
  const popularFallback = availableMenus
    .filter((m) => m.isPopular)
    .slice(0, 3)
    .map((item) => ({
      item,
      score: 50,
      matchPercent: 72,
      reasons: ['Menu terlaris tersedia'],
    }));

  const fallbackPool =
    popularFallback.length > 0
      ? popularFallback
      : availableMenus.slice(0, 3).map((item) => ({
        item,
        score: 40,
        matchPercent: 70,
        reasons: ['Tersedia saat ini'],
      }));

  return {
    intent,
    recommendations: fallbackPool,
    botReply: `Belum ada menu yang memenuhi semua syarat "${rawQuery}" sekaligus. Berikut menu terlaris yang tersedia saat ini:`,
    isFallbackPopular: true,
  };
}

export interface ProfanityCheckResult {
  isAbusive: boolean;
  category: 'kasar' | 'vulgar' | 'bersih';
}

const PROFANITY_PATTERNS: Array<{ pattern: RegExp; category: 'kasar' | 'vulgar' }> = [
  {
    category: 'kasar',
    pattern:
      /\b(?:anjing|anjg|anjink|ajg|babi|monyet|bangsat|bgst|goblok|gblk|tolol|tlol|bego|idiot|bajingan|keparat|brengsek|kampret|jancok|jancuk|cok|asu|setan|iblis|sialan|taik|tai|fuck|fck|shit|bitch|asshole|bastard)\b/,
  },
  {
    category: 'vulgar',
    pattern:
      /\b(?:kontol|kntl|kontl|memek|mmk|pepek|puki|pukimak|ngentot|entot|ngntt|jembut|titit|penis|vagina|kelamin|tetek|toket|nenen|coli|colmek|bokep|porno|mesum|lonte|pelacur|jalang|pecun|perek|dick|pussy|cock|boobs|porn)\b/,
  },
];

function normalizeForModeration(input: string): string {
  const lowered = input.toLowerCase().trim();
  const leet = lowered
    .replace(/[4@]/g, 'a')
    .replace(/[1!|]/g, 'i')
    .replace(/3/g, 'e')
    .replace(/0/g, 'o')
    .replace(/[5$]/g, 's')
    .replace(/7/g, 't')
    .replace(/8/g, 'b');

  // Hilangkan tanda baca penyisip (contoh: "a.n.j.i.n.g" -> "anjing")
  const dePunctuated = leet.replace(/(?<=\w)[._\-*]+(?=\w)/g, '');
  // Perkecil pengulangan huruf berlebihan (contoh: "anjiiinggg" -> "anjing")
  const collapsedRepeats = dePunctuated.replace(/(.)\1{2,}/g, '$1$1').replace(/(.)\1+/g, '$1');
  const spacedLettersCollapsed = dePunctuated.replace(/\b(?:[a-z]\s+){2,}[a-z]\b/g, (m) =>
    m.replace(/\s+/g, '')
  );

  return `${dePunctuated} ${collapsedRepeats} ${spacedLettersCollapsed}`.replace(/[^a-z0-9\s]/g, ' ');
}

/**
 * Detektor Kata Kasar & Konten Vulgar (NLP Profanity Moderation)
 */
export function detectProfanity(text: string): ProfanityCheckResult {
  if (!text.trim()) {
    return { isAbusive: false, category: 'bersih' };
  }
  const normalized = normalizeForModeration(text);
  for (const rule of PROFANITY_PATTERNS) {
    if (rule.pattern.test(normalized)) {
      return {
        isAbusive: true,
        category: rule.category,
      };
    }
  }
  return { isAbusive: false, category: 'bersih' };
}
