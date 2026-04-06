-- ============================================================================
-- IMPORTATEUR DE BUZZ — SETUP COMPLET DE LA BASE SUPABASE
-- Version : 2.0 (inclut video_analyses)
--
-- Ce fichier regroupe TOUTES les tables nécessaires au fonctionnement de l'app.
-- Exécuter dans le SQL Editor de Supabase lors de l'onboarding.
-- ============================================================================


-- ============================================================================
-- 1. TYPES ENUM
-- ============================================================================

CREATE TYPE IF NOT EXISTS country_code AS ENUM (
  'US', 'GB', 'FR', 'DE', 'ES', 'IT', 'NL', 'BE', 'CH', 'CA', 'AU',
  'BR', 'JP', 'KR', 'MX', 'IN', 'PT', 'PL', 'SE', 'NO'
);
CREATE TYPE IF NOT EXISTS search_status AS ENUM ('draft', 'running', 'done', 'error');
CREATE TYPE IF NOT EXISTS trend_type AS ENUM ('hashtag', 'creator', 'video', 'sound');
CREATE TYPE IF NOT EXISTS decision_type AS ENUM ('keep', 'discard');
CREATE TYPE IF NOT EXISTS selected_by_type AS ENUM ('user', 'ai', 'manual+ai');
CREATE TYPE IF NOT EXISTS analysis_status AS ENUM ('empty', 'queued', 'running', 'done', 'error');
CREATE TYPE IF NOT EXISTS clone_status AS ENUM ('empty', 'running', 'done', 'error');
CREATE TYPE IF NOT EXISTS clone_mode AS ENUM ('faithful', 'intelligent', 'brand');
CREATE TYPE IF NOT EXISTS clone_model AS ENUM ('seedance_1_5_pro', 'kling_3_0', 'grok_imagine', 'seedance_2_0_fast', 'seedance_2_0');
CREATE TYPE IF NOT EXISTS publication_status AS ENUM ('draft', 'scheduled', 'publishing', 'published', 'error');
CREATE TYPE IF NOT EXISTS tiktok_privacy AS ENUM ('public', 'friends', 'private');


-- ============================================================================
-- 2. TABLES SYSTÈME
-- ============================================================================

CREATE TABLE IF NOT EXISTS app_settings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  default_country country_code DEFAULT 'FR',
  default_trends_count integer DEFAULT 5,
  default_videos_count integer DEFAULT 10,
  default_enrichment text DEFAULT 'top5',
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

CREATE TABLE IF NOT EXISTS help_content (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  section_id text UNIQUE NOT NULL,
  title text NOT NULL,
  description text,
  vimeo_url text,
  action_url text,
  action_label text,
  is_tip boolean DEFAULT false,
  tip_condition text,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

CREATE TABLE IF NOT EXISTS trend_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  hashtag_name text NOT NULL,
  country text NOT NULL,
  date date NOT NULL,
  value real NOT NULL,
  scraped_at timestamptz DEFAULT now(),
  UNIQUE (hashtag_name, country, date)
);


-- ============================================================================
-- 3. TABLES RADAR
-- ============================================================================

CREATE TABLE IF NOT EXISTS search_trends (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  trend_type trend_type NOT NULL,
  country country_code NOT NULL,
  max_results integer DEFAULT 5,
  status search_status DEFAULT 'draft',
  apify_run_id text,
  apify_dataset_id text,
  results_count integer DEFAULT 0,
  error_message text,
  created_at timestamptz DEFAULT now(),
  last_run_at timestamptz,
  scraped_at timestamptz
);

CREATE TABLE IF NOT EXISTS search_topics (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  search_query text NOT NULL,
  country country_code DEFAULT 'FR',
  max_results integer DEFAULT 10,
  search_sorting integer DEFAULT 1,
  search_date_posted integer DEFAULT 0,
  status search_status DEFAULT 'draft',
  apify_run_id text,
  apify_dataset_id text,
  results_count integer DEFAULT 0,
  error_message text,
  source_type text DEFAULT 'manual',
  source_trend_candidate_id uuid,
  created_at timestamptz DEFAULT now(),
  last_run_at timestamptz,
  scraped_at timestamptz
);

CREATE TABLE IF NOT EXISTS trend_candidates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  search_trend_id uuid NOT NULL REFERENCES search_trends(id) ON DELETE CASCADE,
  trend_external_id text,
  trend_name text NOT NULL,
  trend_type trend_type NOT NULL,
  country text NOT NULL,
  trend_url text,
  industry_name text,
  rank integer,
  rank_diff integer DEFAULT 0,
  marked_as_new boolean DEFAULT false,
  video_count integer DEFAULT 0,
  view_count bigint DEFAULT 0,
  views_per_video integer DEFAULT 0,
  follower_count integer,
  liked_count integer,
  author text,
  duration integer,
  cover_url text,
  trending_histogram jsonb,
  related_creators jsonb,
  is_promoted boolean DEFAULT false,
  trend_score integer DEFAULT 0,
  acceleration real,
  decision decision_type,
  created_at timestamptz DEFAULT now(),
  scraped_at timestamptz DEFAULT now()
);

CREATE TABLE IF NOT EXISTS video_candidates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  search_topic_id uuid REFERENCES search_topics(id) ON DELETE SET NULL,
  search_trend_id uuid REFERENCES search_trends(id) ON DELETE SET NULL,
  video_external_id text,
  clean_url text,
  web_video_url text,
  thumbnail_url text,
  account text,
  followers integer,
  is_verified boolean DEFAULT false,
  views bigint DEFAULT 0,
  likes integer DEFAULT 0,
  comments integer DEFAULT 0,
  shares integer DEFAULT 0,
  saves integer DEFAULT 0,
  engagement_rate real DEFAULT 0,
  priority_score integer DEFAULT 0,
  is_enriched boolean DEFAULT false,
  caption text,
  hashtags text,
  hashtags_json jsonb,
  published_at timestamptz,
  duration integer,
  is_ad boolean DEFAULT false,
  is_slideshow boolean DEFAULT false,
  music_id text,
  music_name text,
  music_author text,
  music_original boolean,
  music_play_url text,
  music_cover_url text,
  decision decision_type,
  created_at timestamptz DEFAULT now(),
  scraped_at timestamptz DEFAULT now()
);

CREATE TABLE IF NOT EXISTS selected_videos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  video_candidate_id uuid REFERENCES video_candidates(id) ON DELETE SET NULL,
  selection_reason text DEFAULT 'User selection',
  selected_by selected_by_type DEFAULT 'user',
  selected_at timestamptz DEFAULT now(),
  analysis_status analysis_status DEFAULT 'empty',
  analysis_report jsonb,
  analysis_summary text,
  analysis_model text DEFAULT 'gemini-2.5-flash',
  clone_status clone_status DEFAULT 'empty',
  clone_mode clone_mode,
  clone_model clone_model,
  keep_original_audio boolean DEFAULT true,
  target_language text DEFAULT 'fr',
  creative_description text,
  brand_product_photo_url text,
  brand_product_description text,
  clone_report jsonb,
  clone_video_url text,
  clone_cost real,
  publication_status publication_status DEFAULT 'draft',
  publication_caption text,
  publication_cover_timestamp_ms integer,
  publication_scheduled_at timestamptz,
  publication_privacy tiktok_privacy DEFAULT 'public',
  publication_allow_comments boolean DEFAULT true,
  publication_allow_duets boolean DEFAULT false,
  publication_allow_stitch boolean DEFAULT false,
  publication_is_ai_generated boolean DEFAULT true,
  publication_uploadpost_job_id text,
  publication_tiktok_url text,
  published_at timestamptz,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);


-- ============================================================================
-- 4. TABLE ANALYSES GEMINI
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
  updated_at timestamptz DEFAULT now(),
  CONSTRAINT video_analyses_tiktok_url_unique UNIQUE (tiktok_url)
);


-- ============================================================================
-- 4b. TABLE RECREATION JOBS
-- ============================================================================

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


-- ============================================================================
-- 5. INDEX
-- ============================================================================

CREATE INDEX IF NOT EXISTS idx_trend_candidates_search ON trend_candidates(search_trend_id);
CREATE INDEX IF NOT EXISTS idx_trend_candidates_score ON trend_candidates(trend_score DESC);
CREATE INDEX IF NOT EXISTS idx_video_candidates_topic ON video_candidates(search_topic_id);
CREATE INDEX IF NOT EXISTS idx_video_candidates_trend ON video_candidates(search_trend_id);
CREATE INDEX IF NOT EXISTS idx_video_candidates_score ON video_candidates(priority_score DESC);
CREATE INDEX IF NOT EXISTS idx_video_candidates_music ON video_candidates(music_id);
CREATE INDEX IF NOT EXISTS idx_selected_videos_candidate ON selected_videos(video_candidate_id);
CREATE INDEX IF NOT EXISTS idx_trend_history_lookup ON trend_history(hashtag_name, country, date);
CREATE INDEX IF NOT EXISTS idx_help_content_section ON help_content(section_id);
CREATE INDEX IF NOT EXISTS idx_video_analyses_url ON video_analyses(tiktok_url);
CREATE INDEX IF NOT EXISTS idx_video_analyses_created ON video_analyses(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_recreation_jobs_analysis ON recreation_jobs(video_analysis_id);


-- ============================================================================
-- 6. FONCTIONS UTILITAIRES
-- ============================================================================

CREATE OR REPLACE FUNCTION update_updated_at() RETURNS trigger AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE FUNCTION purge_old_data() RETURNS void AS $$
BEGIN
  DELETE FROM video_candidates WHERE scraped_at < now() - interval '30 days' AND decision IS NULL;
  DELETE FROM trend_candidates WHERE scraped_at < now() - interval '30 days' AND decision IS NULL;
  DELETE FROM search_topics WHERE scraped_at < now() - interval '30 days';
  DELETE FROM search_trends WHERE scraped_at < now() - interval '30 days';
  DELETE FROM trend_history WHERE scraped_at < now() - interval '90 days';
END;
$$ LANGUAGE plpgsql;


-- ============================================================================
-- 7. TRIGGERS
-- ============================================================================

DROP TRIGGER IF EXISTS tr_app_settings_updated ON app_settings;
CREATE TRIGGER tr_app_settings_updated BEFORE UPDATE ON app_settings
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

DROP TRIGGER IF EXISTS tr_help_content_updated ON help_content;
CREATE TRIGGER tr_help_content_updated BEFORE UPDATE ON help_content
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

DROP TRIGGER IF EXISTS tr_selected_videos_updated ON selected_videos;
CREATE TRIGGER tr_selected_videos_updated BEFORE UPDATE ON selected_videos
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

DROP TRIGGER IF EXISTS tr_video_analyses_updated ON video_analyses;
CREATE TRIGGER tr_video_analyses_updated BEFORE UPDATE ON video_analyses
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

DROP TRIGGER IF EXISTS tr_recreation_jobs_updated ON recreation_jobs;
CREATE TRIGGER tr_recreation_jobs_updated BEFORE UPDATE ON recreation_jobs
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();


-- ============================================================================
-- 8. DONNÉES INITIALES
-- ============================================================================

INSERT INTO app_settings (default_country, default_trends_count, default_videos_count, default_enrichment)
VALUES ('FR', 5, 10, 'top5')
ON CONFLICT DO NOTHING;


-- ============================================================================
-- FIN DU SCRIPT
-- Tables : 9 (app_settings, help_content, trend_history, search_trends,
--              search_topics, trend_candidates, video_candidates,
--              selected_videos, video_analyses)
-- Index : 11
-- Fonctions : update_updated_at, purge_old_data
-- ============================================================================
