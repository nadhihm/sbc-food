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

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const message = typeof body?.message === 'string' ? body.message.trim() : '';
    const history: IncomingHistoryItem[] = Array.isArray(body?.history)
      ? body.history.slice(-8)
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

    // Jalur 2 (Utama): Langsung Google Gemini API (Free Tier Google AI Studio)
    const geminiApiKey = process.env.GEMINI_API_KEY?.trim();
    if (geminiApiKey) {
      const model = process.env.GEMINI_MODEL?.trim() || 'gemini-2.5-flash';
      const menuCatalogLines = availableMenus
        .map(
          (m) =>
            `- id:"${m.id}" | "${m.name}" (${m.tenantName}) | Rp ${m.price} | kategori:${m.category} | pedas:${
              m.spicyLevel || 0
            } | populer:${Boolean(m.isPopular)} | ket: ${m.description}`
        )
        .join('\n');

      const tenantLines = tenants
        .map(
          (t) =>
            `- ${t.name} (${t.location}): ${t.isOpen ? 'BUKA' : 'TUTUP'}${
              t.hours ? ` [${t.hours} WIB]` : ''
            }`
        )
        .join('\n');

      const systemPrompt = `Kamu adalah "Asisten Menu SBC Food", asisten virtual ramah dan cerdas untuk foodcourt kampus Sentra Bisnis Center (SBC) BLU UIN Raden Fatah Palembang.

ATURAN PENTING:
1. Gaya bahasa: ramah, hangat, santai sopan ala asisten kampus Indonesia, ringkas (maksimal 2-4 kalimat kecuali ditanya detail).
2. Jika pesan pembeli mengandung makian, kata kasar, umpatan, kata vulgar/alat kelamin, pelecehan seksual, atau penghinaan serius: isi "isAbusive": true, balas dengan teguran tegas bahwa chat diblokir sementara selama 2 jam, dan kosongkan "recommendations": [].
3. Jika pembeli hanya menyapa ("hai", "halo", "assalamualaikum", "pagi", dll), bertanya kabar, atau berterima kasih ("makasih", "oke"), isi "isAbusive": false, balaslah dengan ramah dan tanyakan mau cari makanan/minuman apa — KOSONGKAN array "recommendations" ([]).
4. Jika pembeli curhat santai ("bingung mau makan apa", "lagi bokek", "laper banget"), balas dengan empati/ramah dan boleh beri maksimal 3 rekomendasi menu yang paling relevan dari MENU TERSEDIA.
5. DILARANG mengarang menu, harga, atau menuId yang tidak ada di daftar MENU TERSEDIA di bawah.
6. Perhatikan negasi & budget pembeli (misal "tidak pedas" -> hanya pilih pedas:0 dan tidak mengandung sambal/geprek; "dibawah 15rb" -> harga <= 15000).
7. Cara pemesanan di aplikasi: klik "+ Pesan" -> buka Keranjang -> isi nama & meja -> bayar QRIS Sentral atau Tunai di Kasir Sentral BLU.

STATUS STAN SAAT INI:
${tenantLines || '- Data stan sedang dimuat'}

DAFTAR MENU TERSEDIA SAAT INI:
${menuCatalogLines || '- Belum ada menu tersedia'}`;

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

      try {
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 14000);

        const geminiRes = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
            model
          )}:generateContent?key=${encodeURIComponent(geminiApiKey)}`,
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
                      description: 'True jika pesan berisi umpatan kasar, kata vulgar/kelamin, atau pelecehan.',
                    },
                    reply: {
                      type: 'STRING',
                      description: 'Balasan obrolan ramah dalam Bahasa Indonesia.',
                    },
                    detectedTags: {
                      type: 'ARRAY',
                      items: { type: 'STRING' },
                      description: 'Maksimal 3 tag singkat maksud pembeli, misal Sapaan, Tidak Pedas, Budget <= 15rb.',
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

            return NextResponse.json({
              mode: 'gemini',
              reply,
              recommendations,
              detectedTags,
            });
          }
        } else {
          const errText = await geminiRes.text().catch(() => '');
          console.warn('Gemini API returned non-OK:', geminiRes.status, errText);
        }
      } catch (err) {
        console.warn('Gemini API error/timeout, jatuh ke fallback lokal:', err);
      }
    }

    // Jalur 3: Fallback ke mesin NLP lokal di client jika belum ada API key / sedang offline
    return NextResponse.json({
      mode: 'local',
      configured: Boolean(geminiApiKey || n8nWebhookUrl),
    });
  } catch (error) {
    console.error('Error in /api/nlp-chat:', error);
    return NextResponse.json({ mode: 'local' });
  }
}
