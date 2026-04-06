// Script SQL d'installation Supabase — copié depuis docs/IDB_SUPABASE_SCHEMA_V1.sql
// Ce fichier est importé par l'onboarding pour permettre à l'utilisateur de copier le script.

export const SQL_INSTALL_SCRIPT = `-- ============================================================================
-- IMPORTATEUR DE BUZZ — SCHÉMA SUPABASE COMPLET
-- Date : 3 avril 2026
-- Version : 1.0
-- ============================================================================

-- 1. TYPES ENUM
CREATE TYPE country_code AS ENUM (
  'US', 'GB', 'FR', 'DE', 'ES', 'IT', 'NL', 'BE', 'CH', 'CA', 'AU',
  'BR', 'JP', 'KR', 'MX', 'IN', 'PT', 'PL', 'SE', 'NO'
);

CREATE TYPE search_status AS ENUM ('draft', 'running', 'done', 'error');
CREATE TYPE trend_type AS ENUM ('hashtag', 'creator', 'video', 'sound');
CREATE TYPE decision_type AS ENUM ('keep', 'discard');
CREATE TYPE selected_by_type AS ENUM ('user', 'ai', 'manual+ai');
CREATE TYPE analysis_status AS ENUM ('empty', 'queued', 'running', 'done', 'error');
CREATE TYPE clone_status AS ENUM ('empty', 'running', 'done', 'error');
CREATE TYPE clone_mode AS ENUM ('faithful', 'intelligent', 'brand');
CREATE TYPE clone_model AS ENUM ('seedance_1_5_pro', 'kling_3_0', 'grok_imagine', 'seedance_2_0_fast', 'seedance_2_0');
CREATE TYPE publication_status AS ENUM ('draft', 'scheduled', 'publishing', 'published', 'error');
CREATE TYPE tiktok_privacy AS ENUM ('public', 'friends', 'private');

-- 2. TABLES SYSTÈME
CREATE TABLE app_settings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  default_country country_code DEFAULT 'FR',
  default_trends_count integer DEFAULT 5,
  default_videos_count integer DEFAULT 10,
  default_enrichment text DEFAULT 'top5',
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

CREATE TABLE help_content (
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

CREATE TABLE trend_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  hashtag_name text NOT NULL,
  country text NOT NULL,
  date date NOT NULL,
  value real NOT NULL,
  scraped_at timestamptz DEFAULT now(),
  UNIQUE (hashtag_name, country, date)
);

-- 3. TABLES RADAR
CREATE TABLE search_trends (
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

CREATE TABLE search_topics (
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

-- 4. TABLES RÉSULTATS
CREATE TABLE trend_candidates (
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

CREATE TABLE video_candidates (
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

CREATE TABLE selected_videos (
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

-- 5. INDEX
CREATE INDEX idx_trend_candidates_search ON trend_candidates(search_trend_id);
CREATE INDEX idx_trend_candidates_decision ON trend_candidates(decision);
CREATE INDEX idx_trend_candidates_score ON trend_candidates(trend_score DESC);
CREATE INDEX idx_video_candidates_topic ON video_candidates(search_topic_id);
CREATE INDEX idx_video_candidates_trend ON video_candidates(search_trend_id);
CREATE INDEX idx_video_candidates_decision ON video_candidates(decision);
CREATE INDEX idx_video_candidates_score ON video_candidates(priority_score DESC);
CREATE INDEX idx_video_candidates_music ON video_candidates(music_id);
CREATE INDEX idx_video_candidates_music_original ON video_candidates(music_original) WHERE music_original = true;
CREATE INDEX idx_selected_videos_candidate ON selected_videos(video_candidate_id);
CREATE INDEX idx_selected_videos_analysis ON selected_videos(analysis_status);
CREATE INDEX idx_selected_videos_clone ON selected_videos(clone_status);
CREATE INDEX idx_selected_videos_publication ON selected_videos(publication_status);
CREATE INDEX idx_trend_history_lookup ON trend_history(hashtag_name, country, date);
CREATE INDEX idx_trend_history_scraped ON trend_history(scraped_at);
CREATE INDEX idx_help_content_section ON help_content(section_id);

-- 6. DONNÉES DE RÉFÉRENCE
INSERT INTO help_content (section_id, title, description, vimeo_url, action_url, action_label, is_tip, tip_condition) VALUES
('onboarding_welcome', 'Bienvenue dans Importateur de Buzz', 'Découvrez comment installer et configurer votre application en moins de 60 minutes.', NULL, NULL, NULL, false, NULL),
('onboarding_supabase', 'Connexion à Supabase', 'Créez votre compte Supabase gratuit et récupérez votre URL de projet et votre clé anon. Rendez-vous sur supabase.com, créez un nouveau projet, puis copiez l''URL et la clé anon depuis les paramètres API.', 'https://vimeo.com/1180055332/765afad629', 'https://supabase.com/', 'Créer un compte Supabase', false, NULL),
('onboarding_apify', 'Clé API Apify', 'Créez votre compte Apify et récupérez votre token API pour le scraping TikTok.', NULL, 'https://www.apify.com?fpr=m6ekuk', 'Créer un compte Apify', false, NULL),
('onboarding_gemini', 'Clé API Gemini', 'Accédez à Google AI Studio pour obtenir votre clé API Gemini (gratuit, 500 req/jour).', NULL, 'https://aistudio.google.com/apikey', 'Obtenir une clé Gemini', false, NULL),
('onboarding_cloudinary', 'Configuration Cloudinary', 'Créez votre compte Cloudinary pour le stockage média et l''extraction de frames.', NULL, 'https://cloudinary.com/users/register_free', 'Créer un compte Cloudinary', false, NULL),
('onboarding_kie', 'Configuration KIE.ai', 'Créez votre compte KIE.ai pour la génération vidéo IA (Seedance, Kling, Grok).', NULL, 'https://kie.ai/?ref=01a6e7a9b1f6b02439d36fd87083904c', 'Obtenir une clé KIE.ai', false, NULL),
('onboarding_fal', 'Configuration Fal.ai', 'Créez votre compte Fal.ai pour l''assemblage et le montage vidéo final.', NULL, 'https://fal.ai/dashboard/keys', 'Obtenir une clé Fal.ai', false, NULL),
('onboarding_uploadpost', 'Configuration UploadPost', 'Créez votre compte UploadPost pour la publication automatique sur TikTok.', NULL, 'https://www.upload-post.com/?linkId=lp_144414&sourceId=nanakia&tenantId=upload-post-app', 'Créer un compte UploadPost', false, NULL),
('onboarding_openrouter', 'Configuration OpenRouter', 'Créez votre compte OpenRouter pour accéder à Claude, GPT et d''autres modèles IA avancés (optionnel).', NULL, 'https://openrouter.ai/', 'Créer un compte OpenRouter', false, NULL),
('radar_overview', 'Comment fonctionne le Radar', 'Le Radar détecte les tendances TikTok par hashtags, mots-clés ou URL. Il utilise Apify pour scraper les données et calcule un Trend Score basé sur le rang, le momentum, la fraîcheur, le volume et la qualité des vidéos.', NULL, NULL, NULL, false, NULL),
('radar_hashtags', 'Radar Hashtags', 'Détectez les hashtags trending par pays. Le Trend Score combine le rang, le momentum, le volume et l''accélération.', NULL, NULL, NULL, false, NULL),
('radar_search', 'Recherche par mots-clés', 'Recherchez des vidéos par mot-clé avec tri par pertinence, likes ou date.', NULL, NULL, NULL, false, NULL),
('radar_import', 'Import par URL', 'Collez l''URL d''une vidéo TikTok pour l''analyser et découvrir son contexte.', NULL, NULL, NULL, false, NULL),
('radar_sound', 'Sound Radar', 'Les sons détectés dans les vidéos scrapées. Les sons Original indiquent un potentiel format trend.', NULL, NULL, NULL, false, NULL),
('videos_overview', 'Liste des vidéos', 'Les vidéos sont triées par Priority Score (100 pts). Le score combine vues, partages, saves, overperformance et engagement. Les scores avec ~ indiquent que le profil n''a pas été enrichi.', NULL, NULL, NULL, false, NULL),
('analysis_marketing', 'Analyse Marketing', 'Rapport complet : hook, structure narrative, rythme, rétention, engagement. Téléchargeable en MD.', NULL, NULL, NULL, false, NULL),
('clone_overview', 'Comment fonctionne le clonage', 'Le clonage analyse la vidéo source avec Gemini, extrait les frames clés, génère de nouveaux clips via IA, puis assemble le tout en une vidéo finale.', NULL, NULL, NULL, false, NULL),
('clone_faithful', 'Clone Fidèle', 'Reproduit la vidéo quasi à l''identique. Seule modification : la langue.', NULL, NULL, NULL, false, NULL),
('clone_intelligent', 'Clone Intelligent', 'Même structure, votre style. Décrivez ce que vous voulez.', NULL, NULL, NULL, false, NULL),
('clone_brand', 'Adaptation Marque', 'Même mécanique virale, au service de votre produit.', NULL, NULL, NULL, false, NULL),
('clone_audio', 'Audio de la vidéo', 'Cochez pour conserver la musique/voix de la vidéo source. Recommandé quand la musique EST la trend.', NULL, NULL, NULL, false, NULL),
('clone_model', 'Choix du modèle IA', 'Seedance 1.5 Pro (~$0.10/clip) est recommandé. Kling 3.0 (~$0.60/clip) offre une meilleure cohérence.', NULL, NULL, NULL, false, NULL),
('publication_overview', 'Publier sur TikTok', 'Publiez votre vidéo clonée sur TikTok via UploadPost. Ajoutez description, hashtags, vignette et programmez la publication.', NULL, NULL, NULL, false, NULL),
('pub_tip_music', 'Taguez la musique manuellement', 'Si TikTok ne détecte pas le son, taguez-le manuellement dans l''app.', NULL, NULL, NULL, true, 'audio_original_kept'),
('pub_tip_ai_label', 'Déclarez le contenu IA', 'On recommande de cocher Contenu IA pour éviter toute pénalité.', NULL, NULL, NULL, true, 'ai_not_declared'),
('pub_tip_hashtags', 'Ajoutez des hashtags', 'Les vidéos avec 3-5 hashtags ont un meilleur référencement.', NULL, NULL, NULL, true, 'no_hashtags'),
('pub_tip_duration', 'Vidéo longue = meilleur CPM', 'Les vidéos de plus de 60s génèrent plus de revenus.', NULL, NULL, NULL, true, 'video_over_60s'),
('pub_tip_manual_tag', 'Comment taguer un son manuellement', 'Ouvrez votre vidéo dans l''app TikTok, cliquez Ajouter un son...', NULL, NULL, NULL, false, NULL);

INSERT INTO app_settings (default_country, default_trends_count, default_videos_count, default_enrichment)
VALUES ('FR', 5, 10, 'top5');

-- 7. FONCTIONS UTILITAIRES
CREATE OR REPLACE FUNCTION purge_old_data() RETURNS void AS $$
BEGIN
  DELETE FROM video_candidates WHERE scraped_at < now() - interval '30 days' AND decision IS NULL;
  DELETE FROM trend_candidates WHERE scraped_at < now() - interval '30 days' AND decision IS NULL;
  DELETE FROM search_topics WHERE scraped_at < now() - interval '30 days';
  DELETE FROM search_trends WHERE scraped_at < now() - interval '30 days';
  DELETE FROM trend_history WHERE scraped_at < now() - interval '90 days';
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE FUNCTION update_updated_at() RETURNS trigger AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER tr_app_settings_updated BEFORE UPDATE ON app_settings
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();
CREATE TRIGGER tr_help_content_updated BEFORE UPDATE ON help_content
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();
CREATE TRIGGER tr_selected_videos_updated BEFORE UPDATE ON selected_videos
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

-- Table analyses Gemini (cache des rapports)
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
CREATE INDEX IF NOT EXISTS idx_video_analyses_url ON video_analyses(tiktok_url);
CREATE INDEX IF NOT EXISTS idx_video_analyses_created ON video_analyses(created_at DESC);
CREATE TRIGGER tr_video_analyses_updated BEFORE UPDATE ON video_analyses
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();
-- FIN DU SCRIPT — 9 tables, 13 index
`;

// Script de migration pour bases existantes (ajoute les nouvelles colonnes + URLs affiliation)
export const SQL_MIGRATION_HELP_COLUMNS = `
ALTER TABLE help_content ADD COLUMN IF NOT EXISTS action_url TEXT DEFAULT NULL;
ALTER TABLE help_content ADD COLUMN IF NOT EXISTS action_label TEXT DEFAULT NULL;

UPDATE help_content SET
  vimeo_url = 'https://vimeo.com/1180055332/765afad629',
  action_url = 'https://supabase.com/',
  action_label = 'Créer un compte Supabase'
WHERE section_id = 'onboarding_supabase';

UPDATE help_content SET action_url = 'https://www.apify.com?fpr=m6ekuk', action_label = 'Créer un compte Apify' WHERE section_id = 'onboarding_apify';
UPDATE help_content SET action_url = 'https://aistudio.google.com/apikey', action_label = 'Obtenir une clé Gemini' WHERE section_id = 'onboarding_gemini';
UPDATE help_content SET action_url = 'https://cloudinary.com/users/register_free', action_label = 'Créer un compte Cloudinary' WHERE section_id = 'onboarding_cloudinary';
UPDATE help_content SET action_url = 'https://kie.ai/?ref=01a6e7a9b1f6b02439d36fd87083904c', action_label = 'Obtenir une clé KIE.ai' WHERE section_id = 'onboarding_kie';
UPDATE help_content SET action_url = 'https://fal.ai/dashboard/keys', action_label = 'Obtenir une clé Fal.ai' WHERE section_id = 'onboarding_fal';
UPDATE help_content SET action_url = 'https://www.upload-post.com/?linkId=lp_144414&sourceId=nanakia&tenantId=upload-post-app', action_label = 'Créer un compte UploadPost' WHERE section_id = 'onboarding_uploadpost';

INSERT INTO help_content (section_id, title, description, action_url, action_label, is_tip) VALUES
  ('onboarding_openrouter', 'Configuration OpenRouter', 'Créez votre compte OpenRouter pour accéder à Claude, GPT et d''autres modèles IA avancés (optionnel).', 'https://openrouter.ai/', 'Créer un compte OpenRouter', false),
  ('radar_overview', 'Comment fonctionne le Radar', 'Le Radar détecte les tendances TikTok par hashtags, mots-clés ou URL.', NULL, NULL, false),
  ('videos_overview', 'Liste des vidéos', 'Les vidéos sont triées par Priority Score (100 pts).', NULL, NULL, false),
  ('clone_overview', 'Comment fonctionne le clonage', 'Le clonage analyse la vidéo source avec Gemini, extrait les frames, génère des clips IA.', NULL, NULL, false),
  ('publication_overview', 'Publier sur TikTok', 'Publiez votre vidéo clonée sur TikTok via UploadPost.', NULL, NULL, false)
ON CONFLICT (section_id) DO NOTHING;
`;

