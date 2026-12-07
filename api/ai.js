export default async function handler(req, res) {
  if (req.method === 'OPTIONS') {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, x-relay-secret');
    return res.status(200).end();
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  // Opsional: lindungi agar hanya dipanggil oleh Backend 2
  const expectedSecret = process.env.RELAY_SECRET;
  if (expectedSecret && req.headers['x-relay-secret'] !== expectedSecret) {
    return res.status(401).json({ error: 'Unauthorized relay call' });
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return res.status(500).json({ error: 'GEMINI_API_KEY belum diatur di Vercel' });
  }

  try {
    const {
      prompt = '',
      pageText = '',
      selectedText = '',
      imageBase64 = '',
      imageMimeType = 'image/jpeg'
    } = req.body || {};

    if (!prompt.trim() && !imageBase64) {
      return res.status(400).json({ error: 'Pertanyaan atau gambar wajib diisi' });
    }

    const composedText = [
      'Kamu adalah asisten AI yang menjawab dengan bahasa Indonesia yang jelas, ringkas, dan akurat.',
      selectedText ? `TEKS DIPILIH:\n${String(selectedText).slice(0, 5000)}` : '',
      pageText ? `KONTEKS HALAMAN:\n${String(pageText).slice(0, 10000)}` : '',
      `PERTANYAAN:\n${prompt || 'Jelaskan gambar ini.'}`
    ]
      .filter(Boolean)
      .join('\n\n');

    const parts = [{ text: composedText }];

    if (imageBase64) {
      const cleanBase64 = imageBase64.includes(',')
        ? imageBase64.split(',')[1]
        : imageBase64;
      parts.push({
        inlineData: {
          mimeType: imageMimeType || 'image/jpeg',
          data: cleanBase64
        }
      });
    }

    const model = process.env.GEMINI_MODEL || 'gemini-2.5-flash';
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;

    const geminiRes = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ role: 'user', parts }]
      })
    });

    const data = await geminiRes.json();
    if (!geminiRes.ok) {
      return res.status(geminiRes.status).json({
        error: data?.error?.message || `Gemini HTTP ${geminiRes.status}`
      });
    }

    const reply =
      data?.candidates?.[0]?.content?.parts
        ?.map((p) => p.text || '')
        .join('')
        .trim() || 'Tidak ada respons dari model.';

    return res.status(200).json({ ok: true, model, reply });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Internal AI error' });
  }
}
