export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, x-relay-secret');

  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'POST') return res.status(405).json({ ok: false, error: 'Method not allowed' });

  const secret = process.env.RELAY_SECRET;
  if (secret && req.headers['x-relay-secret'] !== secret) {
    return res.status(401).json({ ok: false, error: 'Unauthorized' });
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return res.status(500).json({ ok: false, error: 'GEMINI_API_KEY belum di-set di Vercel' });
  }

  try {
    const {
      prompt = '',
      pageText = '',
      selectedText = '',
      imageBase64 = '',
      imageMimeType = 'image/jpeg'
    } = req.body || {};

    if (!String(prompt).trim() && !imageBase64) {
      return res.status(400).json({ ok: false, error: 'Teks atau gambar wajib diisi' });
    }

    const textPrompt = [
      'Jawab dalam bahasa Indonesia yang jelas, ringkas, dan akurat.',
      selectedText ? `TEKS DIPILIH:\n${String(selectedText).slice(0, 4000)}` : '',
      pageText ? `KONTEKS HALAMAN:\n${String(pageText).slice(0, 8000)}` : '',
      `PERTANYAAN:\n${String(prompt || 'Jelaskan gambar ini.')}`
    ].filter(Boolean).join('\n\n');

    const parts = [{ text: textPrompt }];

    if (imageBase64) {
      const rawB64 = String(imageBase64).includes(',')
        ? String(imageBase64).split(',')[1]
        : String(imageBase64);
      parts.push({
        inlineData: {
          mimeType: imageMimeType || 'image/jpeg',
          data: rawB64
        }
      });
    }

    const model = process.env.GEMINI_MODEL || 'gemini-2.5-flash';
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;

    const r = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ contents: [{ role: 'user', parts }] })
    });

    const data = await r.json();
    if (!r.ok) {
      return res.status(r.status).json({
        ok: false,
        error: data?.error?.message || `Gemini HTTP ${r.status}`
      });
    }

    const reply =
      data?.candidates?.[0]?.content?.parts
        ?.map((p) => p.text || '')
        .join('')
        .trim() || 'Respons kosong.';

    return res.status(200).json({ ok: true, reply, model });
  } catch (e) {
    return res.status(500).json({ ok: false, error: e.message || 'Server error' });
  }
}
