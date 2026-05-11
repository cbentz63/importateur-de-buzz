import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';

export default function Restore() {
  const navigate = useNavigate();
  const [status, setStatus] = useState('loading');

  useEffect(() => {
    async function restore() {
      try {
        const res = await fetch('/api/load-env');
        if (!res.ok) throw new Error('Fetch failed');
        const env = await res.json();

        if (!env.SUPABASE_URL) {
          setStatus('empty');
          return;
        }

        const mapping = {
          SUPABASE_URL: 'supabase_url',
          SUPABASE_ANON_KEY: 'supabase_anon_key',
          APIFY_TOKEN: 'apify_token',
          GEMINI_KEY: 'gemini_key',
          KIE_KEY: 'kie_key',
          CLOUDINARY_CLOUD_NAME: 'cloudinary_cloud_name',
          CLOUDINARY_API_KEY: 'cloudinary_api_key',
          CLOUDINARY_API_SECRET: 'cloudinary_api_secret',
          FAL_KEY: 'fal_key'
        };

        let restored = 0;
        for (const [envKey, localKey] of Object.entries(mapping)) {
          if (env[envKey]) {
            localStorage.setItem(localKey, env[envKey]);
            restored++;
          }
        }

        if (restored > 0) {
          setStatus('success');
          setTimeout(() => navigate('/radar'), 1500);
        } else {
          setStatus('empty');
        }
      } catch (e) {
        setStatus('error');
      }
    }
    restore();
  }, [navigate]);

  return (
    <div style={{
      minHeight: '100vh',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      background: 'linear-gradient(135deg, #FFF5F0 0%, #FFFFFF 100%)'
    }}>
      <div style={{
        background: 'white',
        borderRadius: '16px',
        padding: '48px',
        maxWidth: '480px',
        textAlign: 'center',
        boxShadow: '0 4px 24px rgba(0,0,0,0.08)'
      }}>
        {status === 'loading' && (
          <>
            <div style={{ fontSize: '48px', marginBottom: '16px' }}>⏳</div>
            <h2 style={{ color: '#0D2240', marginBottom: '8px' }}>Restauration en cours...</h2>
            <p style={{ color: '#666' }}>Récupération de votre configuration</p>
          </>
        )}
        {status === 'success' && (
          <>
            <div style={{ fontSize: '48px', marginBottom: '16px' }}>✅</div>
            <h2 style={{ color: '#0D2240', marginBottom: '8px' }}>Configuration restaurée !</h2>
            <p style={{ color: '#666' }}>Redirection vers le Radar...</p>
          </>
        )}
        {status === 'empty' && (
          <>
            <div style={{ fontSize: '48px', marginBottom: '16px' }}>🔑</div>
            <h2 style={{ color: '#0D2240', marginBottom: '8px' }}>Aucune configuration trouvée</h2>
            <p style={{ color: '#666', marginBottom: '24px' }}>Vous devez faire l'installation pour la première fois.</p>
            <button
              onClick={() => navigate('/onboarding')}
              style={{
                background: '#E85D22',
                color: 'white',
                border: 'none',
                borderRadius: '8px',
                padding: '12px 32px',
                fontSize: '16px',
                fontWeight: 'bold',
                cursor: 'pointer'
              }}
            >
              Commencer l'installation
            </button>
          </>
        )}
        {status === 'error' && (
          <>
            <div style={{ fontSize: '48px', marginBottom: '16px' }}>⚠️</div>
            <h2 style={{ color: '#0D2240', marginBottom: '8px' }}>Erreur de restauration</h2>
            <p style={{ color: '#666', marginBottom: '24px' }}>Le serveur n'est peut-être pas encore prêt. Attendez quelques secondes et réessayez.</p>
            <button
              onClick={() => window.location.reload()}
              style={{
                background: '#E85D22',
                color: 'white',
                border: 'none',
                borderRadius: '8px',
                padding: '12px 32px',
                fontSize: '16px',
                fontWeight: 'bold',
                cursor: 'pointer'
              }}
            >
              Réessayer
            </button>
          </>
        )}
      </div>
    </div>
  );
}
