import { useState } from 'react';
import { ArrowRight, Eye, EyeOff, Lock, ShieldCheck, User } from 'lucide-react';
import { apiFetch } from '../api';
import type { BootstrapPayload, SessionUser } from '../types';

interface LoginViewProps {
  needsSetup: boolean;
  loginSchoolName: string;
  onAuthenticated: (token: string, user: SessionUser, data: BootstrapPayload) => void;
}

export function LoginView({ needsSetup, loginSchoolName, onAuthenticated }: LoginViewProps) {
  const [username, setUsername] = useState(needsSetup ? 'admin' : '');
  const [namaLengkap, setNamaLengkap] = useState('Administrator SRT 2');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [createRoleAccounts, setCreateRoleAccounts] = useState(true);
  const [showPwd, setShowPwd] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (needsSetup) {
      if (password.length < 6) {
        setError('Password minimal 6 karakter.');
        return;
      }
      if (password !== confirmPassword) {
        setError('Konfirmasi password tidak cocok.');
        return;
      }
    }
    setLoading(true);
    try {
      const endpoint = needsSetup ? '/api/auth/setup' : '/api/auth/login';
      const body = needsSetup
        ? { username, namaLengkap, password, createRoleAccounts }
        : { username, password };
      const res = await apiFetch<{ token: string; user: SessionUser; data: BootstrapPayload }>(
        endpoint,
        {
          method: 'POST',
          body: JSON.stringify(body),
        }
      );
      onAuthenticated(res.token, res.user, res.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal masuk ke sistem.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F4F6FA] flex items-stretch">
      {/* Left Architectural Panel with Deep Navy & Gold Institutional Accent */}
      <div className="hidden lg:flex lg:w-[48%] relative overflow-hidden bg-[#0B2545]">
        <img
          src="/src/assets/images/campus_lhokseumawe_1798686453816.jpg"
          alt="Kampus Sekolah Rakyat Terintegrasi 2 Kota Lhokseumawe"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover scale-[1.02] opacity-75"
        />
        <div className="absolute inset-0 bg-gradient-to-br from-[#071930]/88 via-[#0B2545]/60 to-[#071930]/95" />
        <div
          className="absolute inset-x-0 bottom-0 h-px opacity-50"
          style={{
            background:
              'linear-gradient(90deg, transparent, #E5BA54, transparent)',
          }}
        />

        <div className="relative z-10 flex flex-col justify-between p-12 text-white w-full">
          {/* Crest & App Title */}
          <div className="flex items-center gap-4">
            <div className="w-16 h-16 rounded-2xl bg-white p-1.5 shadow-[0_12px_28px_rgba(0,0,0,0.28)] ring-2 ring-[#E5BA54]/50 shrink-0">
              <img
                src="/assets/aistudio/photo_2026-10-31_03-13-28_e449c48d.jpg"
                alt="Logo Sekolah Rakyat Terintegrasi Kota Lhokseumawe"
                referrerPolicy="no-referrer"
                className="w-full h-full object-contain"
              />
            </div>
            <div>
              <p className="font-display font-bold text-xl tracking-tight leading-tight">
                SRT-DiHatiKu
              </p>
              <p className="text-xs text-[#E5BA54] font-medium mt-0.5 tracking-wide">
                Basis Data Sekolah & Asrama Terintegrasi
              </p>
            </div>
          </div>

          {/* Editorial Headline */}
          <div className="max-w-lg space-y-5">
            <div className="w-12 h-0.5 bg-[#E5BA54] rounded-full" />
            <h1 className="font-display text-[34px] font-bold leading-[1.18] tracking-tight text-balance">
              {loginSchoolName}
            </h1>
            <p className="text-[14.5px] text-slate-200/90 leading-relaxed">
              Platform terpadu untuk pengelolaan siswa, guru, wali asuh, wali asrama, tenaga kependidikan, presensi QR pembelajaran, serta pemantauan asrama jenjang SRD, SRMP, dan SRMA.
            </p>
            <div className="pt-4 border-t border-white/15 grid grid-cols-3 gap-4 text-xs">
              <div>
                <p className="font-display font-bold text-base text-[#E5BA54]">SRD · SRMP · SRMA</p>
                <p className="text-slate-300/80 mt-0.5">Tiga jenjang terpadu</p>
              </div>
              <div>
                <p className="font-display font-bold text-base text-white">Presensi QR</p>
                <p className="text-slate-300/80 mt-0.5">Laporan jadwal live</p>
              </div>
              <div>
                <p className="font-display font-bold text-base text-white">SHA-256</p>
                <p className="text-slate-300/80 mt-0.5">Tab AkunPengguna</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Right Auth Form Panel */}
      <div className="flex-1 flex flex-col justify-center items-center px-6 py-10 relative">
        <div className="w-full max-w-[440px] animate-page-in">
          {/* Mobile Brand Header */}
          <div className="flex items-center gap-3.5 mb-7 lg:hidden">
            <div className="w-14 h-14 rounded-2xl bg-white p-1 border border-slate-200 shadow-sm shrink-0">
              <img
                src="/assets/aistudio/photo_2026-10-31_03-13-28_e449c48d.jpg"
                alt="Logo Sekolah Rakyat Terintegrasi Kota Lhokseumawe"
                referrerPolicy="no-referrer"
                className="w-full h-full object-contain"
              />
            </div>
            <div>
              <p className="font-display font-bold text-lg text-[#0B2545] leading-tight">
                SRT-DiHatiKu
              </p>
              <p className="text-xs text-slate-600 leading-snug mt-0.5">{loginSchoolName}</p>
            </div>
          </div>

          <div className="bg-white border border-slate-200/90 rounded-2xl p-7 sm:p-9 shadow-[0_20px_50px_-24px_rgba(11,37,69,0.18)]">
            <div className="mb-7">
              <p className="text-xs font-semibold text-[#C99A2E] mb-1.5">
                {loginSchoolName}
              </p>
              <h2 className="font-display text-2xl font-bold text-[#0B2545] tracking-tight">
                {needsSetup ? 'Aktivasi Akun Admin Pertama' : 'Selamat Datang Kembali'}
              </h2>
              <p className="text-sm text-slate-500 mt-1.5 leading-relaxed">
                {needsSetup
                  ? 'Buat akun Administrator utama yang tersimpan dengan hash SHA-256 pada tabel AkunPengguna.'
                  : 'Masuk menggunakan username dan password terdaftar untuk mengakses dashboard SRT-DiHatiKu.'}
              </p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              {needsSetup && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Nama Lengkap Admin
                  </label>
                  <input
                    type="text"
                    required
                    value={namaLengkap}
                    onChange={(e) => setNamaLengkap(e.target.value)}
                    placeholder="Contoh: Kepala Sekolah / Operator"
                    className="w-full px-3.5 py-2.5 text-sm bg-slate-50/70 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-4 focus:ring-[#0B2545]/10 focus:border-[#0B2545] transition-all"
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Username
                </label>
                <div className="relative">
                  <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    required
                    autoComplete="username"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="Masukkan username"
                    className="w-full pl-10 pr-3.5 py-2.5 text-sm bg-slate-50/70 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-4 focus:ring-[#0B2545]/10 focus:border-[#0B2545] transition-all"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Password
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type={showPwd ? 'text' : 'password'}
                    required
                    autoComplete={needsSetup ? 'new-password' : 'current-password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={needsSetup ? 'Minimal 6 karakter' : 'Masukkan password'}
                    className="w-full pl-10 pr-10 py-2.5 text-sm bg-slate-50/70 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-4 focus:ring-[#0B2545]/10 focus:border-[#0B2545] transition-all"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPwd((v) => !v)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-[#0B2545] transition-colors cursor-pointer"
                    aria-label={showPwd ? 'Sembunyikan password' : 'Lihat password'}
                  >
                    {showPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {needsSetup && (
                <>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Ulangi Password
                    </label>
                    <input
                      type={showPwd ? 'text' : 'password'}
                      required
                      autoComplete="new-password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Ulangi password"
                      className="w-full px-3.5 py-2.5 text-sm bg-slate-50/70 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-4 focus:ring-[#0B2545]/10 focus:border-[#0B2545] transition-all"
                    />
                  </div>
                  <label className="flex items-start gap-2.5 text-xs text-slate-600 bg-slate-50 border border-slate-200 rounded-xl p-3.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={createRoleAccounts}
                      onChange={(e) => setCreateRoleAccounts(e.target.checked)}
                      className="mt-0.5 accent-[#0B2545]"
                    />
                    <span className="leading-relaxed">
                      Sekaligus siapkan akun peran contoh (<strong>guru</strong>, <strong>waliasuh</strong>, <strong>waliasrama</strong>, <strong>tendik</strong>) dengan password yang sama untuk uji coba pembatasan menu.
                    </span>
                  </label>
                </>
              )}

              {error && (
                <div className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-xl px-3.5 py-2.5">
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full group inline-flex items-center justify-center gap-2 py-3 px-4 bg-[#0B2545] hover:bg-[#10325C] disabled:opacity-60 text-white text-sm font-semibold rounded-xl shadow-[0_8px_20px_-8px_rgba(11,37,69,0.5)] transition-all duration-200 cursor-pointer"
              >
                <span>
                  {loading
                    ? 'Memverifikasi...'
                    : needsSetup
                    ? 'Aktifkan Akun & Masuk Dashboard'
                    : 'Masuk ke Dashboard'}
                </span>
                {!loading && (
                  <ArrowRight className="w-4 h-4 text-[#E5BA54] transition-transform duration-200 group-hover:translate-x-0.5" />
                )}
              </button>
            </form>

            <div className="mt-6 pt-4 border-t border-slate-100 flex items-center gap-2.5 text-xs text-slate-500">
              <ShieldCheck className="w-4 h-4 text-[#0E7A5F] shrink-0" />
              <span>Akses menu dibatasi otomatis sesuai peran akun pada tab AkunPengguna.</span>
            </div>
          </div>

          <p className="text-center text-xs text-slate-400 mt-6">
            © 2026 {loginSchoolName}
          </p>
        </div>
      </div>
    </div>
  );
}
