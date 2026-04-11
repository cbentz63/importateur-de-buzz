-- ============================================================================
-- IMPORTATEUR DE BUZZ — SCHÉMA SUPABASE COMPLET
-- Date : 3 avril 2026
-- Version : 1.0
-- 
-- Ce script crée toutes les tables, relations, index et données de référence.
-- Il est exécuté automatiquement lors de l'onboarding (Écran 2 — Connexion Supabase).
-- ============================================================================

-- ============================================================================
-- 1. TYPES ENUM
-- ============================================================================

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

CREATE TYPE clone_model AS ENUM ('seedance_1_5_pro', 'kling_3_0', 'grok_imagine');

CREATE TYPE publication_status AS ENUM ('draft', 'scheduled', 'publishing', 'published', 'error');

CREATE TYPE tiktok_privacy AS ENUM ('public', 'friends', 'private');


-- ============================================================================
-- 2. TABLES SYSTÈME
-- ============================================================================

-- Paramètres globaux de l'app (1 seul row)
CREATE TABLE app_settings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  -- Paramètres Radar par défaut
  default_country country_code DEFAULT 'FR',
  default_trends_count integer DEFAULT 5,
  default_videos_count integer DEFAULT 10,
  default_enrichment text DEFAULT 'top5', -- off, top5, top10, all
  -- Timestamps
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Aide contextuelle + liens vidéo Vimeo
CREATE TABLE help_content (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  section_id text UNIQUE NOT NULL, -- ex: onboarding_supabase, radar_search_topics
  title text NOT NULL,
  description text,
  vimeo_url text,
  -- Tips contextuels (P4 Publication)
  is_tip boolean DEFAULT false, -- true = tips proactif, false = aide statique
  tip_condition text, -- ex: audio_original_kept, no_hashtags, ai_not_declared
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Historique consolidé des trends (sparklines 30+ jours)
CREATE TABLE trend_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  hashtag_name text NOT NULL,
  country text NOT NULL,
  date date NOT NULL,
  value real NOT NULL, -- 0.0 à 1.0
  scraped_at timestamptz DEFAULT now(),
  UNIQUE (hashtag_name, country, date) -- UPSERT : dédoublonnage automatique
);


-- ============================================================================
-- 3. TABLES RADAR — ENTRÉES (Recherches lancées)
-- ============================================================================

-- Recherches de trends (hashtags, creators, videos, sounds)
CREATE TABLE search_trends (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  trend_type trend_type NOT NULL,
  country country_code NOT NULL,
  max_results integer DEFAULT 5,
  status search_status DEFAULT 'draft',
  -- Apify
  apify_run_id text,
  apify_dataset_id text,
  results_count integer DEFAULT 0,
  error_message text,
  -- Timestamps
  created_at timestamptz DEFAULT now(),
  last_run_at timestamptz,
  scraped_at timestamptz -- pour la fraîcheur des données
);

-- Recherches par mots-clés
CREATE TABLE search_topics (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  search_query text NOT NULL,
  country country_code DEFAULT 'FR',
  max_results integer DEFAULT 10,
  search_sorting integer DEFAULT 1, -- 0=relevance, 1=most_liked, 3=date
  search_date_posted integer DEFAULT 0, -- 0=all, 1=yesterday, 2=week, 3=month, 4=3months, 5=6months
  status search_status DEFAULT 'draft',
  -- Apify
  apify_run_id text,
  apify_dataset_id text,
  results_count integer DEFAULT 0,
  error_message text,
  -- Source de la recherche
  source_type text DEFAULT 'manual', -- manual, from_trend, from_import
  source_trend_candidate_id uuid, -- FK vers trend_candidate qui a généré ce topic
  -- Timestamps
  created_at timestamptz DEFAULT now(),
  last_run_at timestamptz,
  scraped_at timestamptz
);


-- ============================================================================
-- 4. TABLES RADAR — RÉSULTATS (Données scrapées)
-- ============================================================================

-- Tendances brutes remontées par Apify
CREATE TABLE trend_candidates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  search_trend_id uuid NOT NULL REFERENCES search_trends(id) ON DELETE CASCADE,
  -- Identité
  trend_external_id text, -- ID Apify de la trend
  trend_name text NOT NULL,
  trend_type trend_type NOT NULL,
  country text NOT NULL,
  trend_url text,
  industry_name text,
  -- Métriques
  rank integer,
  rank_diff integer DEFAULT 0,
  marked_as_new boolean DEFAULT false,
  video_count integer DEFAULT 0,
  view_count bigint DEFAULT 0,
  views_per_video integer DEFAULT 0,
  -- Créateurs (pour type creator)
  follower_count integer,
  liked_count integer,
  author text,
  duration integer,
  cover_url text,
  -- Données enrichies
  trending_histogram jsonb, -- [{date, value}, ...]
  related_creators jsonb, -- [{nickName, avatar, profileUrl}, ...]
  is_promoted boolean DEFAULT false,
  -- Scoring
  trend_score integer DEFAULT 0, -- 0-100
  acceleration real, -- ratio dernière valeur / moyenne 3 premiers jours
  -- Action utilisateur
  decision decision_type,
  -- Timestamps
  created_at timestamptz DEFAULT now(),
  scraped_at timestamptz DEFAULT now()
);

-- Vidéos brutes remontées par Apify (tampon avant sélection)
CREATE TABLE video_candidates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  -- Relations
  search_topic_id uuid REFERENCES search_topics(id) ON DELETE SET NULL,
  search_trend_id uuid REFERENCES search_trends(id) ON DELETE SET NULL, -- traçabilité Trend → Vidéo
  -- Identité vidéo
  video_external_id text, -- ID TikTok de la vidéo
  clean_url text,
  web_video_url text,
  thumbnail_url text,
  -- Créateur
  account text, -- authorMeta.name
  followers integer, -- authorMeta.fans (enrichi via profil)
  is_verified boolean DEFAULT false,
  -- Métriques
  views bigint DEFAULT 0, -- playCount
  likes integer DEFAULT 0, -- diggCount
  comments integer DEFAULT 0, -- commentCount
  shares integer DEFAULT 0, -- shareCount
  saves integer DEFAULT 0, -- collectCount
  engagement_rate real DEFAULT 0, -- calculé
  priority_score integer DEFAULT 0, -- 0-100
  is_enriched boolean DEFAULT false, -- true si profil scrapé
  -- Contenu
  caption text, -- text de la vidéo
  hashtags text, -- hashtags joints en texte
  hashtags_json jsonb, -- [{id, name}, ...] pour le structured data
  published_at timestamptz,
  duration integer, -- secondes
  is_ad boolean DEFAULT false,
  is_slideshow boolean DEFAULT false,
  -- Musique / Sound Radar
  music_id text, -- musicMeta.musicId — CLÉ pour tracking
  music_name text, -- musicMeta.musicName
  music_author text, -- musicMeta.musicAuthor
  music_original boolean, -- musicMeta.musicOriginal — booléen crucial
  music_play_url text, -- musicMeta.playUrl
  music_cover_url text, -- musicMeta.coverMediumUrl
  -- Action utilisateur
  decision decision_type,
  -- Timestamps
  created_at timestamptz DEFAULT now(),
  scraped_at timestamptz DEFAULT now()
);

-- Vidéos sélectionnées (pour analyse, clone, publication)
CREATE TABLE selected_videos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  -- Relation vers video_candidates (PAS de duplication de champs)
  video_candidate_id uuid REFERENCES video_candidates(id) ON DELETE SET NULL,
  -- Sélection
  selection_reason text DEFAULT 'User selection',
  selected_by selected_by_type DEFAULT 'user',
  selected_at timestamptz DEFAULT now(),
  -- ANALYSE MARKETING (optionnelle)
  analysis_status analysis_status DEFAULT 'empty',
  analysis_report jsonb, -- JSON 12 sections Gemini
  analysis_summary text, -- Markdown "Autopsie du Buzz" en français
  analysis_model text DEFAULT 'gemini-2.5-flash', -- ou openrouter/claude/gpt
  -- CLONE
  clone_status clone_status DEFAULT 'empty',
  clone_mode clone_mode,
  clone_model clone_model,
  -- Paramètres clone
  keep_original_audio boolean DEFAULT true,
  target_language text DEFAULT 'fr',
  creative_description text, -- Mode intelligent : descriptif libre
  brand_product_photo_url text, -- Mode marque : photo produit (Cloudinary)
  brand_product_description text, -- Mode marque : description produit
  -- Résultat clone
  clone_report jsonb, -- JSON : characters, scenes, clip_plan, prompts séquentiels
  clone_video_url text, -- URL Cloudinary vidéo finale
  clone_cost real, -- coût estimé en $
  -- PUBLICATION TIKTOK
  publication_status publication_status DEFAULT 'draft',
  publication_caption text, -- description avec #hashtags
  publication_cover_timestamp_ms integer, -- frame pour la vignette
  publication_scheduled_at timestamptz, -- null = maintenant
  publication_privacy tiktok_privacy DEFAULT 'public',
  publication_allow_comments boolean DEFAULT true,
  publication_allow_duets boolean DEFAULT false,
  publication_allow_stitch boolean DEFAULT false,
  publication_is_ai_generated boolean DEFAULT true,
  publication_uploadpost_job_id text, -- ID du job UploadPost
  publication_tiktok_url text, -- URL TikTok après publication
  published_at timestamptz,
  -- Timestamps
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);


-- ============================================================================
-- 5. INDEX
-- ============================================================================

-- Performance : recherches fréquentes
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


-- ============================================================================
-- 6. DONNÉES DE RÉFÉRENCE — HELP CONTENT
-- ============================================================================

INSERT INTO help_content (section_id, title, description, vimeo_url, is_tip, tip_condition) VALUES
-- Onboarding
('onboarding_welcome', 'Bienvenue dans Importateur de Buzz', 'Découvrez comment installer et configurer votre application en moins de 60 minutes.', NULL, false, NULL),
('onboarding_supabase', 'Connexion à Supabase', 'Créez votre compte Supabase gratuit et récupérez votre URL de projet et votre clé anon.', NULL, false, NULL),
('onboarding_apify', 'Clé API Apify', 'Créez votre compte Apify et récupérez votre token API pour le scraping TikTok.', NULL, false, NULL),
('onboarding_gemini', 'Clé API Gemini', 'Accédez à Google AI Studio pour obtenir votre clé API Gemini (gratuit, 500 req/jour).', NULL, false, NULL),
('onboarding_cloudinary', 'Configuration Cloudinary', 'Créez votre compte Cloudinary pour le stockage média et l''extraction de frames.', NULL, false, NULL),
('onboarding_kie', 'Configuration KIE.ai', 'Créez votre compte KIE.ai pour la génération vidéo IA (Seedance, Kling, Grok).', NULL, false, NULL),
('onboarding_fal', 'Configuration Fal.ai', 'Créez votre compte Fal.ai pour l''assemblage et le montage vidéo final.', NULL, false, NULL),
('onboarding_uploadpost', 'Configuration UploadPost', 'Créez votre compte UploadPost pour la publication automatique sur TikTok.', NULL, false, NULL),

-- Radar
('radar_hashtags', 'Radar Hashtags', 'Détectez les hashtags trending par pays. Le Trend Score combine le rang, le momentum, le volume et l''accélération.', NULL, false, NULL),
('radar_search', 'Recherche par mots-clés', 'Recherchez des vidéos par mot-clé avec tri par pertinence, likes ou date.', NULL, false, NULL),
('radar_import', 'Import par URL', 'Collez l''URL d''une vidéo TikTok pour l''analyser et découvrir son contexte (hashtags, son, etc.).', NULL, false, NULL),
('radar_sound', 'Sound Radar', 'Les sons détectés automatiquement dans les vidéos scrapées. Les sons "Original" indiquent un potentiel format trend.', NULL, false, NULL),

-- Analyse
('analysis_marketing', 'Analyse Marketing', 'Rapport complet : hook, structure narrative, rythme, rétention, engagement. Téléchargeable en MD/TXT.', NULL, false, NULL),

-- Clone
('clone_faithful', 'Clone Fidèle', 'Reproduit la vidéo quasi à l''identique. Seule modification : la langue.', NULL, false, NULL),
('clone_intelligent', 'Clone Intelligent', 'Même structure, votre style. Décrivez ce que vous voulez et recevez les prompts séquentiels.', NULL, false, NULL),
('clone_brand', 'Adaptation Marque', 'Même mécanique virale, au service de votre produit. Fournissez photo + description.', NULL, false, NULL),
('clone_audio', 'Audio de la vidéo', 'Cochez pour conserver la musique/voix de la vidéo source. Recommandé quand la musique EST la trend.', NULL, false, NULL),
('clone_model', 'Choix du modèle IA', 'Seedance 1.5 Pro (~$0.10/clip) est recommandé. Kling 3.0 (~$0.60/clip) offre une meilleure cohérence de personnages.', NULL, false, NULL),

-- Publication — Tips contextuels
('pub_tip_music', 'Taguez la musique manuellement', 'L''audio de la trend est intégré dans votre vidéo. Si TikTok ne le détecte pas automatiquement, taguez le son manuellement dans l''app TikTok. Cette fonction est exclusive à l''app.', NULL, true, 'audio_original_kept'),
('pub_tip_ai_label', 'Déclarez le contenu IA', 'TikTok peut détecter le contenu généré par IA. On recommande de cocher "Contenu IA" pour éviter toute pénalité.', NULL, true, 'ai_not_declared'),
('pub_tip_hashtags', 'Ajoutez des hashtags', 'Les vidéos avec 3-5 hashtags pertinents ont un meilleur référencement dans la recherche TikTok.', NULL, true, 'no_hashtags'),
('pub_tip_duration', 'Vidéo longue = meilleur CPM', 'Les vidéos de plus de 60 secondes génèrent plus de revenus via le TikTok Creator Rewards Program.', NULL, true, 'video_over_60s'),
('pub_tip_manual_tag', 'Comment taguer un son manuellement', 'Étape par étape : après publication, ouvrez votre vidéo dans l''app TikTok, cliquez sur "Ajouter un son"...', NULL, false, NULL);

-- Paramètres par défaut (1 seul row)
INSERT INTO app_settings (default_country, default_trends_count, default_videos_count, default_enrichment) 
VALUES ('FR', 5, 10, 'top5');


-- ============================================================================
-- 7. FONCTIONS UTILITAIRES
-- ============================================================================

-- Purge automatique des données > 30 jours (appelée au lancement de l'app)
CREATE OR REPLACE FUNCTION purge_old_data() RETURNS void AS $$
BEGIN
  DELETE FROM video_candidates WHERE scraped_at < now() - interval '30 days' AND decision IS NULL;
  DELETE FROM trend_candidates WHERE scraped_at < now() - interval '30 days' AND decision IS NULL;
  DELETE FROM search_topics WHERE scraped_at < now() - interval '30 days';
  DELETE FROM search_trends WHERE scraped_at < now() - interval '30 days';
  DELETE FROM trend_history WHERE scraped_at < now() - interval '90 days';
END;
$$ LANGUAGE plpgsql;

-- Mise à jour automatique du updated_at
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


-- ============================================================================
-- FIN DU SCRIPT
-- ============================================================================
-- Tables créées : 8
--   Système    : app_settings, help_content, trend_history
--   Radar      : search_trends, search_topics, trend_candidates, video_candidates
--   Traitement : selected_videos
-- 
-- Index créés : 12
-- Données pré-chargées : 24 help_content + 1 app_settings
-- Fonctions : purge_old_data(), update_updated_at()
-- ============================================================================
