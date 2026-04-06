// ============================================================
// validate-keys.js — Route POST /api/validate-keys
// À ajouter dans server.js (ou importer comme module)
// ============================================================

/**
 * Ajouter dans server.js :
 *   const { handleValidateKeys } = require('./routes/validate-keys');
 *   app.post('/api/validate-keys', handleValidateKeys);
 */

async function handleValidateKeys(req, res) {
  const { api_keys } = req.body;

  if (!api_keys) {
    return res.status(400).json({ error: 'api_keys manquant dans le body' });
  }

  const results = {};

  // --- KIE.ai ---
  if (api_keys.kie?.trim()) {
    try {
      const r = await fetch('https://api.kie.ai/v1/user/info', {
        headers: { Authorization: `Bearer ${api_keys.kie}` },
      });
      results.kie = r.ok ? 'ok' : 'error';
    } catch {
      results.kie = 'error';
    }
  } else {
    results.kie = 'error';
  }

  // --- Cloudinary (test upload preset ou simple ping) ---
  const cld = api_keys.cloudinary || {};
  if (cld.cloud_name?.trim() && cld.api_key?.trim() && cld.api_secret?.trim()) {
    try {
      // Ping via usage API
      const auth = Buffer.from(`${cld.api_key}:${cld.api_secret}`).toString('base64');
      const r = await fetch(
        `https://api.cloudinary.com/v1_1/${cld.cloud_name}/usage`,
        { headers: { Authorization: `Basic ${auth}` } }
      );
      const ok = r.ok;
      results.cloudinary_cloud_name = ok ? 'ok' : 'error';
      results.cloudinary_api_key = ok ? 'ok' : 'error';
      results.cloudinary_api_secret = ok ? 'ok' : 'error';
    } catch {
      results.cloudinary_cloud_name = 'error';
      results.cloudinary_api_key = 'error';
      results.cloudinary_api_secret = 'error';
    }
  } else {
    results.cloudinary_cloud_name = cld.cloud_name?.trim() ? 'ok' : 'error';
    results.cloudinary_api_key = cld.api_key?.trim() ? 'ok' : 'error';
    results.cloudinary_api_secret = cld.api_secret?.trim() ? 'ok' : 'error';
  }

  // --- fal.ai ---
  if (api_keys.fal?.trim()) {
    try {
      const r = await fetch('https://rest.fal.ai/tokens/current', {
        headers: { Authorization: `Key ${api_keys.fal}` },
      });
      results.fal = r.ok ? 'ok' : 'error';
    } catch {
      results.fal = 'error';
    }
  } else {
    results.fal = 'error';
  }

  return res.json({ results });
}

module.exports = { handleValidateKeys };
