'use client';

import { useState, useEffect, FormEvent } from 'react';
import Link from 'next/link';

interface Profile {
  name?: string;
  surname?: string;
  operator?: string;
  country?: string;
  spamScore?: number;
}

interface SearchResult {
  success: boolean;
  phoneNumber?: string;
  profile?: Profile | null;
  tags?: string[];
  tagsError?: string;
  profileError?: string;
  error?: string;
}

interface HistoryItem {
  phone: string;
  name: string;
}

export default function GetcontactPage() {
  const [phoneNumber, setPhoneNumber] = useState('');
  const [loading, setLoading] = useState(false);
  const [statusMessage, setStatusMessage] = useState('');
  const [result, setResult] = useState<SearchResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [history, setHistory] = useState<HistoryItem[]>([]);

  // Load history from localStorage safely on mount (client-side only)
  useEffect(() => {
    try {
      const stored = localStorage.getItem('getcontact_history');
      if (stored) {
        setHistory(JSON.parse(stored));
      }
    } catch (e) {
      console.error('Failed to read search history:', e);
    }
  }, []);

  const saveToHistory = (phone: string, name: string) => {
    try {
      const filtered = history.filter((item) => item.phone !== phone);
      const updated = [{ phone, name: name || 'Nama tidak ditemukan' }, ...filtered].slice(0, 8);
      setHistory(updated);
      localStorage.setItem('getcontact_history', JSON.stringify(updated));
    } catch (e) {
      console.error('Failed to write search history:', e);
    }
  };

  const handleSearch = async (e: FormEvent) => {
    e.preventDefault();
    if (!phoneNumber.trim()) return;
    await triggerSearch(phoneNumber.trim());
  };

  const triggerSearch = async (numberToSearch: string) => {
    setLoading(true);
    setError(null);
    setResult(null);
    setStatusMessage(`Mencari data Getcontact untuk nomor ${numberToSearch}...`);

    try {
      const response = await fetch('/api/getkontak/search', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ phoneNumber: numberToSearch }),
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.error || 'Gagal mengambil detail kontak.');
      }

      setResult(data);
      
      let nameResult = 'Hanya Tag';
      if (data.profile) {
        nameResult = `${data.profile.name || ''} ${data.profile.surname || ''}`.trim() || 'No Name';
      }
      saveToHistory(data.phoneNumber || numberToSearch, nameResult);
    } catch (err: any) {
      console.error(err);
      setError(err.message || 'Terjadi kesalahan sistem.');
    } finally {
      setLoading(false);
    }
  };

  const clickHistoryItem = (item: HistoryItem) => {
    const rawNumber = item.phone.startsWith('+') ? item.phone.substring(1) : item.phone;
    setPhoneNumber(rawNumber);
    triggerSearch(item.phone);
  };

  return (
    <div className="px-margin-mobile md:px-margin-desktop max-w-4xl mx-auto py-8">
      {/* Header section with branding & navigation to admin settings */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-10 pb-6 border-b border-white/5">
        <div>
          <div className="flex items-center gap-3 mb-2">
            <div className="w-1.5 h-8 primary-gradient rounded-full"></div>
            <h1 className="font-display-lg text-3xl font-extrabold tracking-tight text-white">
              GetContact <span className="text-primary">Lookup</span>
            </h1>
          </div>
          <p className="text-on-surface-variant text-sm">
            Cari tag nama dan identitas nomor telepon tak dikenal secara instan.
          </p>
        </div>
        
        <Link 
          href="/getkontak/admin" 
          className="flex items-center justify-center gap-2 px-5 py-2.5 bg-surface-container hover:bg-surface-container-high border border-outline-variant/30 text-on-surface rounded-xl font-bold transition-all text-xs text-decoration-none w-fit self-start sm:self-center"
        >
          <span className="material-symbols-outlined text-sm">settings</span>
          Admin Panel
        </Link>
      </div>

      {/* Main search form */}
      <section className="bg-surface-container/30 border border-white/5 rounded-2xl p-6 md:p-8 backdrop-blur-md mb-8">
        <form onSubmit={handleSearch} className="relative">
          <div className="flex flex-col sm:flex-row gap-4">
            <div className="flex-grow flex items-center bg-background border border-white/10 focus-within:border-primary/50 focus-within:shadow-[0_0_15px_rgba(139,92,246,0.15)] rounded-xl px-4 py-3.5 transition-all">
              <span className="text-on-surface-variant font-bold mr-2 text-lg select-none">+</span>
              <input
                type="text"
                value={phoneNumber}
                onChange={(e) => setPhoneNumber(e.target.value)}
                placeholder="Masukkan nomor (misal: 62812345678 atau 0812345678)"
                required
                autoComplete="off"
                className="w-full bg-transparent border-none outline-none text-white text-base placeholder-on-surface-variant/50"
              />
            </div>
            
            <button
              type="submit"
              disabled={loading}
              className="primary-gradient text-white px-8 py-3.5 rounded-xl font-bold hover:opacity-90 active:scale-98 transition-all flex items-center justify-center gap-2 shadow-lg shadow-primary/20 text-sm disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <span className="material-symbols-outlined text-base">search</span>
              <span>Cari Nomor</span>
            </button>
          </div>
        </form>
      </section>

      {/* Loading state indicator */}
      {loading && (
        <div className="flex flex-col items-center justify-center py-12 bg-surface-container/20 rounded-2xl border border-white/5 animate-pulse mb-8">
          <div className="w-10 h-10 border-4 border-primary/20 border-t-primary rounded-full animate-spin mb-4"></div>
          <p className="text-on-surface-variant text-sm font-medium">{statusMessage}</p>
        </div>
      )}

      {/* Error state view */}
      {error && (
        <div className="bg-red-500/10 border border-red-500/20 text-red-400 p-6 rounded-2xl mb-8 flex items-start gap-4">
          <span className="material-symbols-outlined text-red-400 mt-0.5">error</span>
          <div className="flex-grow">
            <h4 className="font-bold text-sm mb-1">Gagal Menjalankan Pencarian</h4>
            <p className="text-xs text-red-400/80 leading-relaxed">
              {error.includes('credentials are not configured') ? (
                <span>
                  Kredensial Getcontact belum dikonfigurasi. Silakan masuk ke{' '}
                  <Link href="/getkontak/admin" className="text-primary hover:underline font-bold">
                    Admin Panel
                  </Link>{' '}
                  untuk mengkonfigurasi token dan key.
                </span>
              ) : (
                error
              )}
            </p>
          </div>
        </div>
      )}

      {/* Search results view */}
      {result && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8 animate-fade-in">
          {/* Profile Card Section */}
          <div className="md:col-span-1 bg-surface-container/30 border border-white/5 rounded-2xl p-6 flex flex-col items-center text-center">
            <div className="w-20 h-20 rounded-full primary-gradient flex items-center justify-center text-white font-extrabold text-3xl shadow-xl shadow-primary/10 mb-4 select-none">
              {result.profile
                ? (result.profile.name || result.profile.surname || '?').charAt(0).toUpperCase()
                : 'T'}
            </div>
            
            <h2 className="font-bold text-white text-lg mb-1 leading-tight">
              {result.profile
                ? `${result.profile.name || ''} ${result.profile.surname || ''}`.trim() || 'Tanpa Nama'
                : 'Hanya Tag'}
            </h2>
            <p className="text-xs text-on-surface-variant mb-6">
              {result.profile ? 'Verified Getcontact User' : 'Profil tidak tersedia'}
            </p>

            <div className="w-full space-y-4 text-left border-t border-white/5 pt-6 text-xs">
              <div className="flex justify-between items-center py-1">
                <span className="text-on-surface-variant font-medium">Nomor</span>
                <span className="text-white font-bold select-all">{result.phoneNumber || phoneNumber}</span>
              </div>
              <div className="flex justify-between items-center py-1">
                <span className="text-on-surface-variant font-medium">Provider</span>
                <span className="text-white font-medium">{result.profile?.operator || '-'}</span>
              </div>
              <div className="flex justify-between items-center py-1">
                <span className="text-on-surface-variant font-medium">Negara</span>
                <span className="text-white font-medium">{result.profile?.country || '-'}</span>
              </div>
              <div className="flex justify-between items-center py-1">
                <span className="text-on-surface-variant font-medium">Spam Score</span>
                <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                  result.profile?.spamScore && result.profile.spamScore > 50
                    ? 'bg-red-500/10 text-red-400 border border-red-500/20'
                    : 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                }`}>
                  {result.profile?.spamScore ? `${result.profile.spamScore}%` : 'Low'}
                </span>
              </div>
            </div>
          </div>

          {/* Tags List Card Section */}
          <div className="md:col-span-2 bg-surface-container/30 border border-white/5 rounded-2xl p-6">
            <div className="flex items-center gap-2.5 mb-2">
              <h3 className="font-bold text-white text-base">Tag Komunitas</h3>
              <span className="px-2 py-0.5 rounded-full primary-gradient text-[10px] text-white font-bold">
                {result.tags?.length || 0}
              </span>
            </div>
            <p className="text-on-surface-variant text-xs mb-6">
              Nama-nama yang disimpan oleh kontak lain di buku telepon mereka untuk nomor ini.
            </p>

            {(!result.tags || result.tags.length === 0) ? (
              <div className="text-center py-12 bg-black/10 rounded-xl border border-white/5">
                <span className="material-symbols-outlined text-on-surface-variant/40 text-3xl mb-2">contact_support</span>
                <p className="text-on-surface-variant text-xs">
                  {result.tagsError 
                    ? `Gagal memuat tag: ${result.tagsError}` 
                    : 'Tidak ada tag komunitas yang ditemukan untuk nomor ini.'}
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-[300px] overflow-y-auto pr-2 custom-scrollbar">
                {result.tags.map((tag, idx) => (
                  <div 
                    key={idx} 
                    className="px-4 py-2.5 bg-surface-container/40 hover:bg-surface-container border border-white/5 hover:border-primary/20 rounded-xl text-white text-xs font-medium transition-all truncate"
                    title={tag}
                  >
                    {tag}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* History and informational panel */}
      <section className="bg-surface-container/30 border border-white/5 rounded-2xl p-6">
        <h3 className="font-bold text-white text-base mb-4 flex items-center gap-2">
          <span className="material-symbols-outlined text-sm">history</span>
          Pencarian Terbaru
        </h3>
        
        {history.length === 0 ? (
          <p className="text-on-surface-variant text-xs">Belum ada riwayat pencarian terbaru.</p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {history.map((item, idx) => (
              <button
                key={idx}
                onClick={() => clickHistoryItem(item)}
                className="w-full text-left px-4 py-3 bg-surface-container/20 hover:bg-surface-container/50 border border-white/5 hover:border-primary/30 rounded-xl flex justify-between items-center group transition-all"
              >
                <div className="flex flex-col min-w-0 pr-2">
                  <span className="text-white text-xs font-semibold select-none group-hover:text-primary transition-colors">
                    {item.phone}
                  </span>
                  <span className="text-on-surface-variant text-[10px] truncate">
                    {item.name}
                  </span>
                </div>
                <span className="material-symbols-outlined text-on-surface-variant group-hover:text-primary transition-colors text-xs select-none opacity-0 group-hover:opacity-100 transform translate-x-1 group-hover:translate-x-0 duration-200">
                  arrow_forward
                </span>
              </button>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
