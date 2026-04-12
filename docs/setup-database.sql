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
  video_download_url text,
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
  mode text NOT NULL CHECK (mode IN ('faithful', 'smart', 'brand')),
  model text NOT NULL,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'validating', 'extracting', 'generating', 'assembling', 'done', 'error')),
  progress_data jsonb DEFAULT '{"steps":[]}',
  brand_brief jsonb,
  brand_proposal_chosen jsonb,
  clips_requested jsonb NOT NULL DEFAULT '[]',
  frames_urls jsonb DEFAULT '[]',
  clips_urls jsonb DEFAULT '[]',
  final_video_url text,
  asset_zero_url text,
  source_audio_tag text,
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

INSERT INTO help_content (section_id, title, description, vimeo_url, action_url, action_label, is_tip, tip_condition) VALUES
('onboarding_welcome', 'Bienvenue dans Importateur de Buzz', 'Découvrez comment installer et configurer votre application en moins de 60 minutes.', NULL, NULL, NULL, false, NULL),
('onboarding_supabase', 'Connexion à Supabase', 'Créez votre compte Supabase gratuit et récupérez votre URL de projet et votre clé anon. Rendez-vous sur supabase.com, créez un nouveau projet, puis copiez l''URL et la clé anon depuis les paramètres API.', 'https://vimeo.com/1180055332/765afad629', 'https://supabase.com/', 'Créer un compte Supabase', false, NULL),
('onboarding_apify', 'Clé API Apify', 'Créez votre compte Apify et récupérez votre token API pour le scraping TikTok.', 'https://vimeo.com/1182350617', 'https://www.apify.com?fpr=m6ekuk', 'Créer un compte Apify', false, NULL),
('onboarding_gemini', 'Clé API Gemini', 'Accédez à Google AI Studio pour obtenir votre clé API Gemini (gratuit, 500 req/jour).', 'https://vimeo.com/1182350643', 'https://aistudio.google.com/apikey', 'Obtenir une clé Gemini', false, NULL),
('onboarding_cloudinary', 'Configuration Cloudinary', 'Créez votre compte Cloudinary pour le stockage média et l''extraction de frames.', 'https://vimeo.com/1182350751', 'https://cloudinary.com/users/register_free', 'Créer un compte Cloudinary', false, NULL),
('onboarding_kie', 'Configuration KIE.ai', 'Créez votre compte KIE.ai pour la génération vidéo IA (Seedance, Kling, Grok).', 'https://vimeo.com/1182350668', 'https://kie.ai/?ref=01a6e7a9b1f6b02439d36fd87083904c', 'Obtenir une clé KIE.ai', false, NULL),
('onboarding_fal', 'Configuration Fal.ai', 'Créez votre compte Fal.ai pour l''assemblage et le montage vidéo final.', 'https://vimeo.com/1182350782', 'https://fal.ai/dashboard/keys', 'Obtenir une clé Fal.ai', false, NULL),
('radar_overview', 'Comment fonctionne le Radar', 'Le Radar détecte les tendances TikTok par hashtags, mots-clés ou URL. Il utilise Apify pour scraper les données et calcule un Trend Score basé sur le rang, le momentum, la fraîcheur, le volume et la qualité des vidéos.', 'https://vimeo.com/1182350831', NULL, NULL, false, NULL),
('radar_hashtags', 'Radar Hashtags', 'Détectez les hashtags trending par pays. Le Trend Score combine le rang, le momentum, le volume et l''accélération.', NULL, NULL, NULL, false, NULL),
('radar_search', 'Recherche par mots-clés', 'Recherchez des vidéos par mot-clé avec tri par pertinence, likes ou date.', NULL, NULL, NULL, false, NULL),
('radar_import', 'Import par URL', 'Collez l''URL d''une vidéo TikTok pour l''analyser et découvrir son contexte.', NULL, NULL, NULL, false, NULL),
('radar_sound', 'Sound Radar', 'Les sons détectés dans les vidéos scrapées. Les sons Original indiquent un potentiel format trend.', NULL, NULL, NULL, false, NULL),
('videos_overview', 'Liste des vidéos', 'Les vidéos sont triées par Priority Score (100 pts). Le score combine vues, partages, saves, overperformance et engagement. Les scores avec ~ indiquent que le profil n''a pas été enrichi.', NULL, NULL, NULL, false, NULL),
('analysis_marketing', 'Analyse Marketing', 'Rapport complet : hook, structure narrative, rythme, rétention, engagement. Téléchargeable en MD.', 'https://vimeo.com/1182350873', NULL, NULL, false, NULL),
('clone_overview', 'Comment fonctionne le clonage', 'Le clonage analyse la vidéo source avec Gemini, extrait les frames clés, génère de nouveaux clips via IA, puis assemble le tout en une vidéo finale.', 'https://vimeo.com/1182350973', NULL, NULL, false, NULL),
('clone_faithful', 'Clone Fidèle', 'Reproduit la vidéo quasi à l''identique. Seule modification : la langue.', NULL, NULL, NULL, false, NULL),
('clone_intelligent', 'Clone Intelligent', 'Même structure, votre style. Décrivez ce que vous voulez.', NULL, NULL, NULL, false, NULL),
('clone_brand', 'Adaptation Marque', 'Même mécanique virale, au service de votre marque.', NULL, NULL, NULL, false, NULL),
('clone_audio', 'Audio de la vidéo', 'Cochez pour conserver la musique/voix de la vidéo source. Recommandé quand la musique EST la trend.', NULL, NULL, NULL, false, NULL),
('clone_model', 'Choix du modèle IA', 'Seedance 1.5 Pro ($0.10/clip) pour le meilleur rapport qualité/prix. Kling 3.0 ($0.60) pour la cohérence premium. Seedance 2.0 ($1.03) pour l''ultra qualité avec 9 images de référence.', NULL, NULL, NULL, false, NULL),
('tip_manual_publish', 'Publier votre vidéo sur TikTok', 'Comment publier manuellement votre vidéo clonée sur TikTok en attendant la publication automatique.', NULL, NULL, NULL, false, NULL),
('onboarding_ready', 'C''est prêt — Premiers pas', 'Votre application est installée. Découvrez par où commencer et comment naviguer.', NULL, NULL, NULL, false, NULL)
ON CONFLICT (section_id) DO NOTHING;


-- ============================================================================
-- FIN DU SCRIPT
-- Tables : 9 (app_settings, help_content, trend_history, search_trends,
--              search_topics, trend_candidates, video_candidates,
--              selected_videos, video_analyses)
-- Index : 11
-- Fonctions : update_updated_at, purge_old_data
-- ============================================================================
