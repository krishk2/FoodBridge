import React, { createContext, useContext, useEffect, useState } from 'react';
import { get } from '../api/client.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(() => Boolean(localStorage.getItem('foodbridge_token')));

  useEffect(() => {
    const token = localStorage.getItem('foodbridge_token');
    if (!token) {
      setLoading(false);
      return;
    }
    get('/auth/me')
      .then((d) => setUser(d.user))
      .catch(() => {
        localStorage.removeItem('foodbridge_token');
        setUser(null);
      })
      .finally(() => setLoading(false));
  }, []);

  function login(data) {
    localStorage.setItem('foodbridge_token', data.token);
    setUser(data.user);
    setLoading(false);
  }

  function logout() {
    localStorage.removeItem('foodbridge_token');
    setUser(null);
  }

  return (
    <AuthContext.Provider value={{ user, loading, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);

