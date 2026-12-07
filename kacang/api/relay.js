export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ ok: false, error: 'Method not allowed' });
  }

  const backend1Url = process.env.BACKEND_1_URL; // contoh: https://yanz-ai-engine.vercel.app/api/ai
  if (!backend1Url) {
    return res.status(500).json({ ok: false, error: 'BACKEND_1_URL belum dikonfigurasi' });
  }

  try {
    const { prompt, pageText, selectedText, imageBase64, imageMimeType } = req.body || {};

    // Batasi ukuran payload gambar agar aman di serverless request
    if (imageBase64 && imageBase64.length > 6_000_000) {
      return res.status(413).json({
        ok: false,
        error: 'Ukuran gambar terlalu besar. Kompres atau pilih gambar lebih kecil.'
      });
    }

    const headers = { 'Content-Type': 'application/json' };
    if (process.env.RELAY_SECRET) {
      headers['x-relay-secret'] = process.env.RELAY_SECRET;
    }

    const upstream = await fetch(backend1Url, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        prompt: String(prompt || '').slice(0, 4000),
        pageText: String(pageText || '').slice(0, 10000),
        selectedText: String(selectedText || '').slice(0, 5000),
        imageBase64: imageBase64 || '',
        imageMimeType: imageMimeType || 'image/jpeg'
      })
    });

    const result = await upstream.json();
    if (!upstream.ok || result.error) {
      return res.status(upstream.status || 502).json({
        ok: false,
        error: result.error || 'Gagal menghubungi Backend 1'
      });
    }

    return res.status(200).json({
      ok: true,
      reply: result.reply,
      model: result.model,
      via: 'backend-2-relay'
    });
  } catch (err) {
    return res.status(500).json({
      ok: false,
      error: err.message || 'Relay gateway error'
    });
  }
}
