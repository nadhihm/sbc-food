import { NextRequest, NextResponse } from 'next/server';
import { detectProfanity } from '@/lib/nlpEngine';

interface IncomingMenuSummary {
  id: string;
  name: string;
  tenantName: string;
  price: number;
  category: string;
  description: string;
  spicyLevel?: number;
  isPopular?: boolean;
}

interface IncomingTenantSummary {
  id: string;
  name: string;
  location: string;
  isOpen: boolean;
  hours?: string;
}

interface IncomingHistoryItem {
  sender: 'user' | 'bot';
  text: string;
}

interface AIRecommendation {
  menuId: string;
  matchPercent: number;
  reason: string;
}

interface CachedChatPayload {
  mode: 'gemini' | 'n8n';
  reply: string;
  recommendations: AIRecommendation[];
  detectedTags: string[];
  expiresAt: number;
}

const CACHE_TTL_MS = 5 * 60 * 1000;
const MAX_CACHE_ENTRIES = 200;
const KEY_COOLDOWN_MS = 60 * 1000;

const responseCache = new Map<string, CachedChatPayload>();
const limitedKeysUntil = new Map<string, number>();

function getConfiguredGeminiKeys(): string[] {
  const multi = (process.env.GEMINI_API_KEYS || '')
    .split(',')
    .map((k) => k.trim())
    .filter(Boolean);
  const single = process.env.GEMINI_API_KEY?.trim();
  const merged = single ? [...multi, single] : multi;
  return Array.from(new Set(merged));
}

function buildCatalogFingerprint(
  menus: IncomingMenuSummary[],
  tenants: IncomingTenantSummary[]
): string {
  const openTenants = tenants
    .filter((t) => t.isOpen)
    .map((t) => t.id)
    .sort()
    .join(',');
  const menuSig = menus
    .map((m) => `${m.id}:${m.price}`)
    .sort()
    .join('|');
  return `${openTenants}__${menuSig.length}:${menus.length}`;
}

function getFromCache(cacheKey: string): CachedChatPayload | null {
  const entry = responseCache.get(cacheKey);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    responseCache.delete(cacheKey);
    return null;
  }
  return entry;
}

function saveToCache(cacheKey: string, payload: Omit<CachedChatPayload, 'expiresAt'>) {
  if (responseCache.size >= MAX_CACHE_ENTRIES) {
    const firstKey = responseCache.keys().next().value;
    if (firstKey) responseCache.delete(firstKey);
  }
  responseCache.set(cacheKey, {
    ...payload,
    expiresAt: Date.now() + CACHE_TTL_MS,
  });
}

function compactText(text: string, maxLen = 60): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  return clean.length > maxLen ? `${clean.slice(0, maxLen)}…` : clean;
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const message = typeof body?.message === 'string' ? body.message.trim() : '';
    // Batasi history maksimal 4 pesan terakhir agar hemat token input
    const history: IncomingHistoryItem[] = Array.isArray(body?.history)
      ? body.history.slice(-4)
      : [];
    const availableMenus: IncomingMenuSummary[] = Array.isArray(body?.availableMenus)
      ? body.availableMenus
      : [];
    const tenants: IncomingTenantSummary[] = Array.isArray(body?.tenants)
      ? body.tenants
      : [];

    if (!message) {
      return NextResponse.json(
        { error: 'Pesan tidak boleh kosong.' },
        { status: 400 }
      );
    }

    // Filter moderasi NLP lapis pertama di server sebelum memanggil LLM
    const profanityCheck = detectProfanity(message);
    if (profanityCheck.isAbusive) {
      return NextResponse.json({
        mode: 'moderation',
        isAbusive: true,
        banHours: 2,
        reply:
          'Pesan Anda terdeteksi mengandung bahasa kasar atau tidak pantas. Fitur Asisten Menu diblokir sementara selama 2 jam.',
        detectedTags: ['Pelanggaran Bahasa'],
        recommendations: [],
      });
    }

    const validMenuIds = new Set(availableMenus.map((m) => m.id));
    const canUseCache = history.length <= 1;
    const normalizedMsg = message.toLowerCase().replace(/\s+/g, ' ');
    const cacheKey = canUseCache
      ? `${normalizedMsg}__${buildCatalogFingerprint(availableMenus, tenants)}`
      : '';

    if (canUseCache) {
      const cached = getFromCache(cacheKey);
      if (cached) {
        return NextResponse.json({
          mode: cached.mode,
          cached: true,
          reply: cached.reply,
          recommendations: cached.recommendations,
          detectedTags: cached.detectedTags,
        });
      }
    }

    const n8nWebhookUrl = process.env.N8N_CHAT_WEBHOOK_URL?.trim();

    // Jalur 1 (Opsional): Jika user menyambungkan workflow n8n (lokal atau cloud)
    if (n8nWebhookUrl) {
      try {
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 12000);
        const n8nRes = await fetch(n8nWebhookUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: controller.signal,
          body: JSON.stringify({
            message,
            history,
            tenants,
            availableMenus,
          }),
        });
        clearTimeout(timeout);

        if (n8nRes.ok) {
          const data = await n8nRes.json();
          const reply =
            typeof data?.reply === 'string' && data.reply.trim()
              ? data.reply.trim()
              : typeof data?.output === 'string'
              ? data.output.trim()
              : '';

          if (reply) {
            const rawRecs: unknown[] = Array.isArray(data?.recommendations)
              ? data.recommendations
              : Array.isArray(data?.menuIds)
              ? data.menuIds.map((id: string) => ({
                  menuId: id,
                  matchPercent: 95,
                  reason: 'Rekomendasi n8n AI',
                }))
              : [];

            const recommendations: AIRecommendation[] = rawRecs
              .map((entry): AIRecommendation | null => {
                if (!entry || typeof entry !== 'object') return null;
                const obj = entry as Record<string, unknown>;
                const id = String(obj.menuId || '');
                if (!validMenuIds.has(id)) return null;
                return {
                  menuId: id,
                  matchPercent: Math.min(99, Math.max(70, Number(obj.matchPercent) || 92)),
                  reason: String(obj.reason || 'Rekomendasi Asisten AI'),
                };
              })
              .filter((x): x is AIRecommendation => x !== null)
              .slice(0, 4);

            const detectedTags: string[] = Array.isArray(data?.detectedTags)
              ? data.detectedTags.map(String).slice(0, 4)
              : [];

            if (canUseCache) {
              saveToCache(cacheKey, {
                mode: 'n8n',
                reply,
                recommendations,
                detectedTags,
              });
            }

            return NextResponse.json({
              mode: 'n8n',
              reply,
              recommendations,
              detectedTags,
            });
          }
        }
      } catch (err) {
        console.warn('n8n webhook gagal/timeout, lanjut fallback:', err);
      }
    }

    // Jalur 2 (Utama): Multi-Key Rotation Google Gemini API (hemat token + anti-limit)
    const geminiKeys = getConfiguredGeminiKeys();
    const now = Date.now();
    const healthyKeys = geminiKeys.filter(
      (k) => (limitedKeysUntil.get(k) || 0) <= now
    );
    const keysToTry = healthyKeys.length > 0 ? healthyKeys : geminiKeys;

    if (keysToTry.length > 0) {
      const model = process.env.GEMINI_MODEL?.trim() || 'gemini-2.5-flash';

      // Format katalog ringkas agar hemat ~45% token TPM
      const menuCatalogLines = availableMenus
        .map(
          (m) =>
            `${m.id}|${m.name}|${m.tenantName}|Rp${m.price}|${m.category}|p:${
              m.spicyLevel || 0
            }|${m.isPopular ? 'fav|' : ''}${compactText(m.description, 55)}`
        )
        .join('\n');

      const tenantLines = tenants
        .map(
          (t) =>
            `${t.name}:${t.isOpen ? 'BUKA' : 'TUTUP'}${t.hours ? `(${t.hours})` : ''}`
        )
        .join('; ');

      const systemPrompt = `Kamu "Asisten Menu SBC Food" UIN Raden Fatah Palembang.
Aturan:
1. Jawab ramah, ringkas (2-3 kalimat, Bahasa Indonesia santai sopan).
2. Jika pesan mengandung makian/kata kasar/vulgar/kelamin/pelecehan: set isAbusive:true, tegur tegas diblokir 2 jam, recommendations:[].
3. Jika hanya sapaan ("hai","halo")/terima kasih: isAbusive:false, balas ramah, recommendations:[].
4. Jika tanya menu/curhat lapar/hemat: pilih HANYA id valid dari MENU TERSEDIA (max 3-4), patuhi negasi ("tidak pedas"=>p:0 tanpa sambal/geprek) & budget.
5. Info order: klik "+ Pesan" -> Keranjang -> isi nama & meja -> bayar QRIS Sentral/Tunai Kasir BLU.

STAN: ${tenantLines || 'Memuat'}
MENU TERSEDIA (id|nama|stan|harga|kat|pedas|ket):
${menuCatalogLines || 'Kosong'}`;

      const contents = [
        ...history.map((h) => ({
          role: h.sender === 'user' ? 'user' : 'model',
          parts: [{ text: h.text }],
        })),
        {
          role: 'user',
          parts: [{ text: message }],
        },
      ];

      for (const apiKey of keysToTry) {
        try {
          const controller = new AbortController();
          const timeout = setTimeout(() => controller.abort(), 14000);

          const geminiRes = await fetch(
            `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
              model
            )}:generateContent?key=${encodeURIComponent(apiKey)}`,
            {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              signal: controller.signal,
              body: JSON.stringify({
                systemInstruction: {
                  parts: [{ text: systemPrompt }],
                },
                contents,
                generationConfig: {
                  temperature: 0.5,
                  responseMimeType: 'application/json',
                  responseSchema: {
                    type: 'OBJECT',
                    properties: {
                      isAbusive: {
                        type: 'BOOLEAN',
                        description:
                          'True jika pesan berisi umpatan kasar, kata vulgar/kelamin, atau pelecehan.',
                      },
                      reply: {
                        type: 'STRING',
                        description: 'Balasan obrolan ramah dalam Bahasa Indonesia.',
                      },
                      detectedTags: {
                        type: 'ARRAY',
                        items: { type: 'STRING' },
                        description:
                          'Maksimal 3 tag singkat maksud pembeli, misal Sapaan, Tidak Pedas, Budget <= 15rb.',
                      },
                      recommendations: {
                        type: 'ARRAY',
                        items: {
                          type: 'OBJECT',
                          properties: {
                            menuId: {
                              type: 'STRING',
                              description: 'ID menu PERSIS seperti di MENU TERSEDIA.',
                            },
                            matchPercent: {
                              type: 'INTEGER',
                              description: 'Skor kecocokan 70-99.',
                            },
                            reason: {
                              type: 'STRING',
                              description: 'Alasan singkat max 5 kata.',
                            },
                          },
                          required: ['menuId', 'matchPercent', 'reason'],
                        },
                      },
                    },
                    required: ['isAbusive', 'reply', 'detectedTags', 'recommendations'],
                  },
                },
              }),
            }
          );

          clearTimeout(timeout);

          if (geminiRes.ok) {
            const payload = await geminiRes.json();
            const rawText =
              payload?.candidates?.[0]?.content?.parts?.[0]?.text || '';
            if (rawText) {
              const parsed = JSON.parse(rawText);
              const isAbusive = Boolean(parsed?.isAbusive);
              if (isAbusive) {
                return NextResponse.json({
                  mode: 'gemini',
                  isAbusive: true,
                  banHours: 2,
                  reply:
                    typeof parsed?.reply === 'string' && parsed.reply.trim()
                      ? parsed.reply.trim()
                      : 'Mohon gunakan bahasa yang sopan. Fitur chat diblokir sementara selama 2 jam.',
                  recommendations: [],
                  detectedTags: ['Moderasi AI', 'Diblokir 2 Jam'],
                });
              }

              const reply =
                typeof parsed?.reply === 'string' && parsed.reply.trim()
                  ? parsed.reply.trim()
                  : 'Halo! Ada menu di SBC Food yang ingin kamu cari?';

              const recommendations: AIRecommendation[] = Array.isArray(
                parsed?.recommendations
              )
                ? parsed.recommendations
                    .map((r: Record<string, unknown>): AIRecommendation | null => {
                      const id = String(r?.menuId || '');
                      if (!validMenuIds.has(id)) return null;
                      return {
                        menuId: id,
                        matchPercent: Math.min(
                          99,
                          Math.max(70, Number(r?.matchPercent) || 92)
                        ),
                        reason: String(r?.reason || 'Pilihan AI SBC'),
                      };
                    })
                    .filter((x: AIRecommendation | null): x is AIRecommendation => x !== null)
                    .slice(0, 4)
                : [];

              const detectedTags: string[] = Array.isArray(parsed?.detectedTags)
                ? parsed.detectedTags.map(String).filter(Boolean).slice(0, 3)
                : [];

              if (canUseCache) {
                saveToCache(cacheKey, {
                  mode: 'gemini',
                  reply,
                  recommendations,
                  detectedTags,
                });
              }

              return NextResponse.json({
                mode: 'gemini',
                reply,
                recommendations,
                detectedTags,
              });
            }
          } else {
            if (geminiRes.status === 429 || geminiRes.status === 503) {
              limitedKeysUntil.set(apiKey, Date.now() + KEY_COOLDOWN_MS);
            }
            const errText = await geminiRes.text().catch(() => '');
            console.warn(
              'Gemini API non-OK, rotasi key/fallback:',
              geminiRes.status,
              errText.slice(0, 200)
            );
          }
        } catch (err) {
          console.warn('Gemini API error/timeout, rotasi key/fallback:', err);
        }
      }
    }

    // Jalur 3: Fallback ke mesin NLP lokal di client jika semua key limit / belum ada API key / offline
    return NextResponse.json({
      mode: 'local',
      configured: Boolean(geminiKeys.length > 0 || n8nWebhookUrl),
    });
  } catch (error) {
    console.error('Error in /api/nlp-chat:', error);
    return NextResponse.json({ mode: 'local' });
  }
}
