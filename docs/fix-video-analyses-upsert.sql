-- Fix doublons video_analyses
-- Exécuter dans le SQL Editor de Supabase

-- 1. Supprimer les doublons (garder la ligne la plus récente par tiktok_url)
DELETE FROM video_analyses a
USING video_analyses b
WHERE a.tiktok_url = b.tiktok_url
  AND a.created_at < b.created_at;

-- 2. Ajouter la contrainte UNIQUE sur tiktok_url
ALTER TABLE video_analyses
  ADD CONSTRAINT video_analyses_tiktok_url_unique UNIQUE (tiktok_url);
