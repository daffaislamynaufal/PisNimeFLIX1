'use client';

import { useState, useEffect, FormEvent } from 'react';
import Link from 'next/link';

export default function AdminPage() {
  const [isAuthenticated, setIsAuthenticated] = useState<boolean | null>(null);
  
  // Login states
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loginError, setLoginError] = useState<string | null>(null);
  const [loginLoading, setLoginLoading] = useState(false);

  // Config states
  const [token, setToken] = useState('');
  const [finalKey, setFinalKey] = useState('');
  const [configMessage, setConfigMessage] = useState<{ text: string; type: 'success' | 'error' } | null>(null);
  const [configLoading, setConfigLoading] = useState(false);

  // Verification of authentication state
  const checkAuth = async () => {
    try {
      const response = await fetch('/api/getkontak/config');
      if (response.status === 401) {
        setIsAuthenticated(false);
      } else {
        const data = await response.json();
        if (data.success) {
          setToken(data.token || '');
          setFinalKey(data.finalKey || '');
          setIsAuthenticated(true);
        } else {
          setIsAuthenticated(false);
        }
      }
    } catch (err) {
      console.error(err);
      setIsAuthenticated(false);
    }
  };

  useEffect(() => {
    checkAuth();
  }, []);

  const handleLogin = async (e: FormEvent) => {
    e.preventDefault();
    if (!username.trim() || !password.trim()) {
      setLoginError('Username dan password wajib diisi.');
      return;
    }

    setLoginLoading(true);
    setLoginError(null);

    try {
      const response = await fetch('/api/getkontak/login', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ username, password }),
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.error || 'Username atau password salah.');
      }

      setUsername('');
      setPassword('');
      await checkAuth();
    } catch (err: any) {
      setLoginError(err.message || 'Terjadi kesalahan saat masuk.');
    } finally {
      setLoginLoading(false);
    }
  };

  const handleLogout = async () => {
    try {
      const response = await fetch('/api/getkontak/logout', { method: 'POST' });
      const data = await response.json();
      if (data.success) {
        setIsAuthenticated(false);
        setToken('');
        setFinalKey('');
      }
    } catch (err) {
      console.error('Logout error:', err);
    }
  };

  const handleSaveConfig = async (e: FormEvent) => {
    e.preventDefault();
    if (!token.trim() || !finalKey.trim()) {
      setConfigMessage({ text: 'Token dan Final Key wajib diisi.', type: 'error' });
      return;
    }

    setConfigLoading(true);
    setConfigMessage(null);

    try {
      const response = await fetch('/api/getkontak/config', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ token, finalKey }),
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.error || 'Gagal menyimpan konfigurasi.');
      }

      setConfigMessage({ text: 'Konfigurasi berhasil disimpan!', type: 'success' });
      setTimeout(() => setConfigMessage(null), 4000);
    } catch (err: any) {
      setConfigMessage({ text: err.message || 'Gagal menyimpan ke server.', type: 'error' });
    } finally {
      setConfigLoading(false);
    }
  };

  // Render initial page loader while auth status is unknown
  if (isAuthenticated === null) {
    return (
      <div className="flex flex-col items-center justify-center py-24 min-h-[50vh]">
        <div className="w-10 h-10 border-4 border-primary/20 border-t-primary rounded-full animate-spin mb-4"></div>
        <p className="text-on-surface-variant text-sm">Memuat halaman konfigurasi...</p>
      </div>
    );
  }

  return (
    <div className="px-margin-mobile md:px-margin-desktop max-w-xl mx-auto py-8">
      {/* Header section with back link */}
      <div className="flex items-center gap-3 mb-2">
        <Link 
          href="/getkontak" 
          className="text-on-surface-variant hover:text-primary transition-colors flex items-center justify-center mr-1"
          title="Kembali ke Lookup"
        >
          <span className="material-symbols-outlined text-lg">arrow_back</span>
        </Link>
        <div className="w-1.5 h-8 primary-gradient rounded-full"></div>
        <h1 className="font-display-lg text-2xl font-extrabold tracking-tight text-white">
          Admin <span className="text-primary">Panel</span>
        </h1>
      </div>
      <p className="text-on-surface-variant text-xs mb-8 ml-8">
        Kelola kredensial token dan finalKey untuk query API Getcontact.
      </p>

      {/* LOGIN SECTION */}
      {!isAuthenticated && (
        <section className="bg-surface-container/30 border border-white/5 rounded-2xl p-6 md:p-8 backdrop-blur-md">
          <h2 className="font-bold text-white text-base mb-6 flex items-center gap-2">
            <span className="material-symbols-outlined text-sm">lock</span>
            Admin Authentication
          </h2>

          {loginError && (
            <div className="bg-red-500/10 border border-red-500/20 text-red-400 p-4 rounded-xl mb-6 text-xs flex items-center gap-2">
              <span className="material-symbols-outlined text-sm">error</span>
              <span>{loginError}</span>
            </div>
          )}

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="block text-on-surface-variant text-xs font-bold mb-2 uppercase tracking-wide">
                Username
              </label>
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Masukkan username"
                required
                className="w-full bg-background border border-white/10 focus:border-primary/50 focus:shadow-[0_0_15px_rgba(139,92,246,0.15)] rounded-xl px-4 py-3 text-white text-xs outline-none transition-all"
              />
            </div>

            <div>
              <label className="block text-on-surface-variant text-xs font-bold mb-2 uppercase tracking-wide">
                Password
              </label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Masukkan password"
                required
                className="w-full bg-background border border-white/10 focus:border-primary/50 focus:shadow-[0_0_15px_rgba(139,92,246,0.15)] rounded-xl px-4 py-3 text-white text-xs outline-none transition-all"
              />
            </div>

            <button
              type="submit"
              disabled={loginLoading}
              className="w-full primary-gradient text-white py-3.5 rounded-xl font-bold hover:opacity-90 active:scale-98 transition-all flex items-center justify-center gap-2 shadow-lg shadow-primary/20 text-xs disabled:opacity-50"
            >
              <span>{loginLoading ? 'Memproses...' : 'Masuk Admin'}</span>
            </button>
          </form>
        </section>
      )}

      {/* CONFIGURATION SECTION */}
      {isAuthenticated && (
        <section className="bg-surface-container/30 border border-white/5 rounded-2xl p-6 md:p-8 backdrop-blur-md">
          <div className="flex justify-between items-center mb-6">
            <h2 className="font-bold text-white text-base flex items-center gap-2">
              <span className="material-symbols-outlined text-sm">settings_input_component</span>
              Kredensial API
            </h2>
            <button
              onClick={handleLogout}
              className="text-red-400 hover:text-red-300 font-bold text-xs flex items-center gap-1.5 transition-colors border border-red-500/20 bg-red-500/5 hover:bg-red-500/10 px-3 py-1.5 rounded-lg"
            >
              <span className="material-symbols-outlined text-xs">logout</span>
              Logout
            </button>
          </div>

          {configMessage && (
            <div className={`p-4 rounded-xl mb-6 text-xs flex items-center gap-2 border ${
              configMessage.type === 'success'
                ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400'
                : 'bg-red-500/10 border-red-500/20 text-red-400'
            }`}>
              <span className="material-symbols-outlined text-sm">
                {configMessage.type === 'success' ? 'check_circle' : 'error'}
              </span>
              <span>{configMessage.text}</span>
            </div>
          )}

          <form onSubmit={handleSaveConfig} className="space-y-5">
            <div>
              <label className="block text-on-surface-variant text-xs font-bold mb-2 uppercase tracking-wide">
                Getcontact Token (X-Token)
              </label>
              <textarea
                value={token}
                onChange={(e) => setToken(e.target.value)}
                placeholder="Masukkan token Getcontact dari request headers"
                required
                rows={3}
                className="w-full bg-background border border-white/10 focus:border-primary/50 focus:shadow-[0_0_15px_rgba(139,92,246,0.15)] rounded-xl px-4 py-3 text-white text-xs outline-none transition-all font-mono resize-y"
              />
            </div>

            <div>
              <label className="block text-on-surface-variant text-xs font-bold mb-2 uppercase tracking-wide">
                Final Key (AES Decryption Key)
              </label>
              <input
                type="text"
                value={finalKey}
                onChange={(e) => setFinalKey(e.target.value)}
                placeholder="Masukkan final key hex (32, 48, atau 64 karakter)"
                required
                className="w-full bg-background border border-white/10 focus:border-primary/50 focus:shadow-[0_0_15px_rgba(139,92,246,0.15)] rounded-xl px-4 py-3 text-white text-xs outline-none transition-all font-mono"
              />
            </div>

            <button
              type="submit"
              disabled={configLoading}
              className="w-full primary-gradient text-white py-3.5 rounded-xl font-bold hover:opacity-90 active:scale-98 transition-all flex items-center justify-center gap-2 shadow-lg shadow-primary/20 text-xs disabled:opacity-50"
            >
              <span>{configLoading ? 'Menyimpan...' : 'Simpan Konfigurasi'}</span>
            </button>
          </form>
        </section>
      )}
    </div>
  );
}
