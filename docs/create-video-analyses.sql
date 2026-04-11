-- ============================================================================
-- IMPORTATEUR DE BUZZ — Table video_analyses
-- Stocke les rapports d'analyse Gemini pour éviter les appels redondants.
-- Exécuter dans le SQL Editor de Supabase.
-- ============================================================================

CREATE TABLE IF NOT EXISTS video_analyses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tiktok_url text NOT NULL,
  tiktok_video_id text,
  account_name text,
  video_metadata jsonb,
  analysis jsonb,
  cloning jsonb,
  summary text,
  priority_score integer,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Index pour recherche rapide par URL
CREATE INDEX IF NOT EXISTS idx_video_analyses_url ON video_analyses(tiktok_url);

-- Index pour tri par date
CREATE INDEX IF NOT EXISTS idx_video_analyses_created ON video_analyses(created_at DESC);

-- Trigger updated_at automatique (réutilise la fonction existante)
CREATE TRIGGER tr_video_analyses_updated
  BEFORE UPDATE ON video_analyses
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();
