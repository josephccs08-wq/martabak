export default async function handler(req, res) {
  // Konfigurasi CORS agar bisa diakses dari Bookmarklet
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");

  if (req.method === "OPTIONS") return res.status(200).end();
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return res.status(500).json({ error: "GEMINI_API_KEY belum diatur di Vercel" });

  try {
    // Menangkap prompt, image, dan model dari request body
    const { prompt, image, model } = req.body || {};
    
    // Validasi: minimal harus ada prompt atau gambar
    if (!prompt && !image) {
      return res.status(400).json({ error: "Prompt atau Gambar wajib diisi" });
    }

    const cleanModel = String(model || "gemini-1.5-flash").replace(/^models\//, "");
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(cleanModel)}:generateContent?key=${encodeURIComponent(apiKey)}`;

    // Menyusun struktur data untuk Gemini API
    const parts = [];
    
    // 1. Masukkan Teks (jika ada)
    if (prompt) {
        parts.push({ text: prompt });
    }
    
    // 2. Masukkan Gambar (jika ada)
    if (image && image.data && image.mimeType) {
        parts.push({
            inlineData: {
                mimeType: image.mimeType, // contoh: image/jpeg, image/png
                data: image.data          // String Base64 tanpa prefix data:image/...
            }
        });
    }

    // Tembak API Gemini
    const upstream = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ parts: parts }],
        generationConfig: { temperature: 0.1 } // Suhu rendah agar jawaban konsisten
      })
    });

    const data = await upstream.json().catch(() => ({}));
    
    if (!upstream.ok) {
      return res.status(upstream.status).json({ error: data?.error?.message || "Gagal memanggil Gemini API" });
    }

    const answer = String(data?.candidates?.[0]?.content?.parts?.[0]?.text || "").trim();
    return res.status(200).json({ answer });
    
  } catch (err) {
    return res.status(500).json({ error: err?.message || "Kesalahan server internal" });
  }
}
