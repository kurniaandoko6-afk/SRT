import { useState } from 'react';
import { ArrowRight, Eye, EyeOff, Lock, ShieldCheck, User } from 'lucide-react';
import { apiFetch } from '../api';
import type { BootstrapPayload, SessionUser } from '../types';

interface LoginViewProps {
  loginSchoolName: string;
  onAuthenticated: (token: string, user: SessionUser, data: BootstrapPayload) => void;
}

export function LoginView({ loginSchoolName, onAuthenticated }: LoginViewProps) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPwd, setShowPwd] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!username.trim() || !password) {
      setError('Username dan password wajib diisi.');
      return;
    }
    setLoading(true);
    try {
      const res = await apiFetch<{ token: string; user: SessionUser; data: BootstrapPayload }>(
        '/api/auth/login',
        {
          method: 'POST',
          body: JSON.stringify({ username: username.trim(), password }),
        }
      );
      onAuthenticated(res.token, res.user, res.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Username atau password salah.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F4F6FA] flex items-stretch">
      {/* Left Architectural Panel */}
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
            background: 'linear-gradient(90deg, transparent, #E5BA54, transparent)',
          }}
        />

        <div className="relative z-10 flex flex-col justify-between p-12 text-white w-full">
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
                Basis Data Sekolah &amp; Asrama Terintegrasi
              </p>
            </div>
          </div>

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

      {/* Right Login Form */}
      <div className="flex-1 flex flex-col justify-center items-center p-6 sm:p-10">
        <div className="w-full max-w-md space-y-6">
          {/* Mobile Header */}
          <div className="lg:hidden flex items-center gap-3">
            <div className="w-12 h-12 rounded-xl bg-white p-1 border border-slate-200 shadow-sm shrink-0">
              <img
                src="/assets/aistudio/photo_2026-10-31_03-13-28_e449c48d.jpg"
                alt="Logo SRT 2 Kota Lhokseumawe"
                referrerPolicy="no-referrer"
                className="w-full h-full object-contain"
              />
            </div>
            <div>
              <p className="font-display font-bold text-[#0B2545] text-lg leading-tight">
                SRT-DiHatiKu
              </p>
              <p className="text-xs text-slate-600 leading-snug">{loginSchoolName}</p>
            </div>
          </div>

          <form
            onSubmit={handleSubmit}
            className="bg-white border border-slate-200/90 rounded-2xl p-7 sm:p-8 shadow-[0_18px_45px_-18px_rgba(11,37,69,0.18)] space-y-5"
          >
            <div className="space-y-2">
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0B2545] bg-[#0B2545]/5 border border-[#0B2545]/10 px-2.5 py-1 rounded-full">
                <ShieldCheck className="w-3.5 h-3.5 text-[#C99A2E]" />
                Autentikasi SHA-256 AkunPengguna
              </div>
              <h2 className="font-display text-2xl font-bold text-[#0B2545] tracking-tight">
                Masuk ke SRT-DiHatiKu
              </h2>
              <p className="text-sm text-slate-600 leading-relaxed">
                Masukkan username dan password yang telah didaftarkan oleh Administrator <strong>{loginSchoolName}</strong>.
              </p>
            </div>

            {error && (
              <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700 font-medium">
                {error}
              </div>
            )}

            <div className="space-y-4">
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
                    className="w-full pl-10 pr-3.5 py-2.5 text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0B2545]/20 focus:border-[#0B2545]"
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
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Masukkan password"
                    className="w-full pl-10 pr-10 py-2.5 text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0B2545]/20 focus:border-[#0B2545]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPwd((v) => !v)}
                    aria-label={showPwd ? 'Sembunyikan password' : 'Tampilkan password'}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                  >
                    {showPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full inline-flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-[#0B2545] hover:bg-[#10325C] text-white text-sm font-semibold shadow-sm transition-colors disabled:opacity-60 cursor-pointer"
            >
              <span>{loading ? 'Memeriksa akun...' : 'Masuk ke Dashboard'}</span>
              {!loading && <ArrowRight className="w-4 h-4" />}
            </button>

            <div className="pt-4 border-t border-slate-100 text-xs text-slate-500 leading-relaxed">
              Akses menu otomatis dibatasi sesuai peran akun (<strong>Admin</strong>, <strong>Guru</strong>, <strong>Wali Asuh</strong>, <strong>Wali Asrama</strong>, atau <strong>Tendik</strong>). Hubungi Administrator bila belum memiliki akun.
            </div>
          </form>

          <p className="text-center text-xs text-slate-500">
            &copy; {new Date().getFullYear()} {loginSchoolName}
          </p>
        </div>
      </div>
    </div>
  );
}
