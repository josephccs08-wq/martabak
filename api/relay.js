export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'POST') return res.status(405).json({ ok: false, error: 'Method not allowed' });

  try {
    const { prompt, pageText, selectedText, imageBase64, imageMimeType } = req.body || {};

    if (imageBase64 && String(imageBase64).length > 6_000_000) {
      return res.status(413).json({ ok: false, error: 'Ukuran gambar terlalu besar' });
    }

    const proto = req.headers['x-forwarded-proto'] || 'https';
    const host = req.headers.host || 'martabak-ten.vercel.app';
    const aiUrl = `${proto}://${host}/api/ai`;

    const headers = { 'Content-Type': 'application/json' };
    if (process.env.RELAY_SECRET) {
      headers['x-relay-secret'] = process.env.RELAY_SECRET;
    }

    const resp = await fetch(aiUrl, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        prompt: String(prompt || '').slice(0, 4000),
        pageText: String(pageText || '').slice(0, 8000),
        selectedText: String(selectedText || '').slice(0, 4000),
        imageBase64: imageBase64 || '',
        imageMimeType: imageMimeType || 'image/jpeg'
      })
    });

    const json = await resp.json();
    if (!resp.ok || !json.ok) {
      return res.status(resp.status || 502).json({
        ok: false,
        error: json.error || 'Gagal memproses di Backend 1'
      });
    }

    return res.status(200).json({
      ok: true,
      reply: json.reply,
      model: json.model
    });
  } catch (e) {
    return res.status(500).json({ ok: false, error: e.message || 'Relay error' });
  }
}
