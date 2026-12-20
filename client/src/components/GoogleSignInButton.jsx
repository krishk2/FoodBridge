import React, { useEffect, useRef, useState } from 'react';
import { get, post } from '../api/client.js';

export default function GoogleSignInButton({ role = 'recipient', onSuccess, onError }) {
  const containerRef = useRef(null);
  const [clientId, setClientId] = useState(import.meta.env.VITE_GOOGLE_CLIENT_ID || '');
  const [checked, setChecked] = useState(Boolean(import.meta.env.VITE_GOOGLE_CLIENT_ID));

  useEffect(() => {
    if (clientId) return;
    get('/auth/config')
      .then((res) => setClientId(res.googleClientId || ''))
      .catch(() => {})
      .finally(() => setChecked(true));
  }, [clientId]);

  useEffect(() => {
    if (!clientId || !containerRef.current) return undefined;
    let cancelled = false;

    const mount = () => {
      if (cancelled || !window.google?.accounts?.id || !containerRef.current) return false;
      window.google.accounts.id.initialize({
        client_id: clientId,
        callback: async ({ credential }) => {
          try {
            const data = await post('/auth/google', { idToken: credential, role });
            onSuccess?.(data);
          } catch (err) {
            onError?.(err.message);
          }
        },
      });
      containerRef.current.innerHTML = '';
      window.google.accounts.id.renderButton(containerRef.current, {
        theme: 'outline',
        size: 'large',
        width: 320,
        text: 'continue_with',
      });
      return true;
    };

    if (!mount()) {
      const timer = setInterval(() => {
        if (mount()) clearInterval(timer);
      }, 250);
      return () => {
        cancelled = true;
        clearInterval(timer);
      };
    }

    return () => {
      cancelled = true;
    };
  }, [clientId, role, onSuccess, onError]);

  if (!checked) return null;

  return (
    <div className="oauth-box">
      <div className="oauth-divider">
        <span>or continue with Google</span>
      </div>
      {clientId ? (
        <div ref={containerRef} className="oauth-btn-slot" />
      ) : (
        <div className="oauth-placeholder">
          Google OAuth ready — add <code>GOOGLE_CLIENT_ID</code> in <code>server/.env</code> to
          enable one-click sign-in.
        </div>
      )}
    </div>
  );
}
