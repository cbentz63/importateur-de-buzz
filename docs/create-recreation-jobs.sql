-- Table recreation_jobs — Suivi des jobs de recréation vidéo
-- Exécuter dans le SQL Editor de Supabase

CREATE TABLE IF NOT EXISTS recreation_jobs (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  video_analysis_id uuid REFERENCES video_analyses(id) ON DELETE CASCADE,
  mode text NOT NULL CHECK (mode IN ('faithful', 'smart')),
  model text NOT NULL,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'validating', 'extracting', 'generating', 'assembling', 'done', 'error')),
  clips_requested jsonb NOT NULL DEFAULT '[]',
  frames_urls jsonb DEFAULT '[]',
  clips_urls jsonb DEFAULT '[]',
  final_video_url text,
  error_message text,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_recreation_jobs_analysis ON recreation_jobs(video_analysis_id);

DROP TRIGGER IF EXISTS tr_recreation_jobs_updated ON recreation_jobs;
CREATE TRIGGER tr_recreation_jobs_updated BEFORE UPDATE ON recreation_jobs
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();
