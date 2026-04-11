-- ============================================================================
-- MIGRATION : Fix des types JSONB sur recreation_jobs
-- ============================================================================
-- À exécuter si vous obtenez l'erreur :
--   "Invalid input syntax for type integer: '[]'"
--   ou "column ... is of type integer but expression is of type jsonb"
--
-- Ce script corrige les colonnes qui auraient pu être créées en INTEGER
-- par un ancien script au lieu de JSONB.
-- ============================================================================

-- 1. Corriger clips_requested (doit être jsonb)
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'recreation_jobs' AND column_name = 'clips_requested' AND data_type != 'jsonb'
  ) THEN
    ALTER TABLE recreation_jobs DROP COLUMN clips_requested;
    ALTER TABLE recreation_jobs ADD COLUMN clips_requested jsonb NOT NULL DEFAULT '[]';
    RAISE NOTICE 'clips_requested recréée en jsonb';
  END IF;
END $$;

-- 2. Corriger brand_proposal_chosen (doit être jsonb)
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'recreation_jobs' AND column_name = 'brand_proposal_chosen' AND data_type != 'jsonb'
  ) THEN
    ALTER TABLE recreation_jobs DROP COLUMN brand_proposal_chosen;
    ALTER TABLE recreation_jobs ADD COLUMN brand_proposal_chosen jsonb;
    RAISE NOTICE 'brand_proposal_chosen recréée en jsonb';
  END IF;
END $$;

-- 3. Corriger frames_urls (doit être jsonb)
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'recreation_jobs' AND column_name = 'frames_urls' AND data_type != 'jsonb'
  ) THEN
    ALTER TABLE recreation_jobs DROP COLUMN frames_urls;
    ALTER TABLE recreation_jobs ADD COLUMN frames_urls jsonb DEFAULT '[]';
    RAISE NOTICE 'frames_urls recréée en jsonb';
  END IF;
END $$;

-- 4. Corriger clips_urls (doit être jsonb)
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'recreation_jobs' AND column_name = 'clips_urls' AND data_type != 'jsonb'
  ) THEN
    ALTER TABLE recreation_jobs DROP COLUMN clips_urls;
    ALTER TABLE recreation_jobs ADD COLUMN clips_urls jsonb DEFAULT '[]';
    RAISE NOTICE 'clips_urls recréée en jsonb';
  END IF;
END $$;

-- 5. Corriger brand_brief (doit être jsonb)
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'recreation_jobs' AND column_name = 'brand_brief' AND data_type != 'jsonb'
  ) THEN
    ALTER TABLE recreation_jobs DROP COLUMN brand_brief;
    ALTER TABLE recreation_jobs ADD COLUMN brand_brief jsonb;
    RAISE NOTICE 'brand_brief recréée en jsonb';
  END IF;
END $$;

-- 6. Corriger progress_data (doit être jsonb)
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'recreation_jobs' AND column_name = 'progress_data' AND data_type != 'jsonb'
  ) THEN
    ALTER TABLE recreation_jobs DROP COLUMN progress_data;
    ALTER TABLE recreation_jobs ADD COLUMN progress_data jsonb DEFAULT '{"steps":[]}';
    RAISE NOTICE 'progress_data recréée en jsonb';
  END IF;
END $$;

-- 7. Ajouter les colonnes manquantes si absentes (pour les anciennes installations)
ALTER TABLE recreation_jobs ADD COLUMN IF NOT EXISTS progress_data jsonb DEFAULT '{"steps":[]}';
ALTER TABLE recreation_jobs ADD COLUMN IF NOT EXISTS brand_brief jsonb;
ALTER TABLE recreation_jobs ADD COLUMN IF NOT EXISTS brand_proposal_chosen jsonb;
ALTER TABLE recreation_jobs ADD COLUMN IF NOT EXISTS asset_zero_url text;
ALTER TABLE recreation_jobs ADD COLUMN IF NOT EXISTS source_audio_tag text;
ALTER TABLE recreation_jobs ADD COLUMN IF NOT EXISTS final_video_url text;
ALTER TABLE recreation_jobs ADD COLUMN IF NOT EXISTS error_message text;

-- 8. Ajouter les colonnes manquantes sur video_analyses
ALTER TABLE video_analyses ADD COLUMN IF NOT EXISTS video_download_url text;

-- ============================================================================
-- FIN DE LA MIGRATION
-- ============================================================================
