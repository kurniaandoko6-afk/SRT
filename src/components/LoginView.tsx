import { useState } from 'react';
import { signInWithPopup } from 'firebase/auth';
import { LogOut, ShieldAlert, ShieldCheck } from 'lucide-react';
import { auth, googleProvider } from '../firebase';
import { parseReadableError } from '../services/firestoreApi';

interface LoginViewProps {
  loginSchoolName: string;
  initialError?: string;
  deniedEmail?: string;
  verifying?: boolean;
  onClearDenied?: () => void;
}

function mapFirebaseAuthError(err: unknown): string {
  const code = (err as { code?: string })?.code || '';
  const host = typeof window !== 'undefined' ? window.location.hostname : '';
  switch (code) {
    case 'auth/unauthorized-domain':
      return `Domain "${host}" belum diizinkan untuk Login Google di Firebase. Buka Firebase Console > Authentication > Settings > Authorized domains, lalu tambahkan "${host}".`;
    case 'auth/popup-blocked':
      return 'Jendela popup Login Google diblokir oleh browser. Izinkan popup untuk situs ini lalu tekan tombol lagi.';
    case 'auth/popup-closed-by-user':
    case 'auth/cancelled-popup-request':
      return 'Login Google dibatalkan. Silakan tekan tombol lagi untuk masuk.';
    case 'auth/operation-not-allowed':
      return 'Login Google belum diaktifkan pada proyek Firebase ini (Authentication > Sign-in method > Google).';
    case 'auth/account-exists-with-different-credential':
      return 'Email ini sudah terdaftar menggunakan metode login berbeda di Firebase. Gunakan metode login yang sesuai atau hubungi Admin.';
    case 'auth/network-request-failed':
      return 'Koneksi jaringan ke server Google gagal. Periksa koneksi internet Anda lalu coba lagi.';
    case 'auth/web-storage-unsupported':
      return 'Penyimpanan browser diblokir. Aktifkan cookie/penyimpanan untuk situs ini atau buka di tab browser biasa.';
    default:
      return parseReadableError(err, 'Gagal masuk dengan akun Google.');
  }
}

export function LoginView({
  loginSchoolName,
  initialError = '',
  deniedEmail = '',
  verifying = false,
  onClearDenied,
}: LoginViewProps) {
  const [popupLoading, setPopupLoading] = useState(false);
  const [localError, setLocalError] = useState('');

  const handleGoogleLogin = async () => {
    setLocalError('');
    onClearDenied?.();
    setPopupLoading(true);
    try {
      // Autentikasi tunggal: verifikasi & pemuatan data otomatis ditangani onAuthStateChanged di App.tsx
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      setLocalError(mapFirebaseAuthError(err));
    } finally {
      setPopupLoading(false);
    }
  };

  const loading = popupLoading || verifying;
  const activeError = localError || initialError;
  const activeBlocked = localError ? '' : deniedEmail;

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
                <p className="font-display font-bold text-base text-white">Google Auth</p>
                <p className="text-slate-300/80 mt-0.5">Daftar email resmi</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Right Login Card */}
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

          <div className="bg-white border border-slate-200/90 rounded-2xl p-7 sm:p-8 shadow-[0_18px_45px_-18px_rgba(11,37,69,0.18)] space-y-6">
            <div className="space-y-2">
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0B2545] bg-[#0B2545]/5 border border-[#0B2545]/10 px-2.5 py-1 rounded-full">
                <ShieldCheck className="w-3.5 h-3.5 text-[#C99A2E]" />
                Masuk Terverifikasi Google
              </div>
              <h2 className="font-display text-2xl font-bold text-[#0B2545] tracking-tight">
                Masuk ke SRT-DiHatiKu
              </h2>
              <p className="text-sm text-slate-600 leading-relaxed">
                Gunakan akun Google resmi yang telah didaftarkan oleh Administrator <strong>{loginSchoolName}</strong>.
              </p>
            </div>

            {activeError && (
              <div className="rounded-xl border border-red-200 bg-red-50 p-3.5 text-xs text-red-800 space-y-1.5">
                <div className="flex items-start gap-2">
                  <ShieldAlert className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                  <div className="space-y-1">
                    <p className="font-semibold">
                      {activeBlocked ? 'Akses Akun Google Ditolak' : 'Gagal Masuk'}
                    </p>
                    <p className="leading-relaxed break-words">{activeError}</p>
                    {activeBlocked && (
                      <p className="text-[11px] text-red-700/90">
                        Hubungi Admin sekolah untuk mendaftarkan email{' '}
                        <span className="font-mono font-semibold">{activeBlocked}</span> pada menu Akun Pengguna.
                      </p>
                    )}
                  </div>
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={handleGoogleLogin}
              disabled={loading}
              className="w-full flex items-center justify-center gap-3 px-4 py-3.5 rounded-xl bg-white border-2 border-slate-200 hover:border-[#0B2545]/40 hover:bg-slate-50 text-sm font-semibold text-slate-800 shadow-sm transition-all disabled:opacity-60 cursor-pointer"
            >
              <svg className="w-5 h-5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="#4285F4"
                  d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                />
                <path
                  fill="#34A853"
                  d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                />
                <path
                  fill="#EA4335"
                  d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                />
              </svg>
              {loading
                ? 'Memverifikasi akun Google...'
                : activeBlocked
                ? 'Ganti Akun Google Lain'
                : 'Masuk dengan Akun Google'}
            </button>

            {activeBlocked && (
              <div className="flex justify-center">
                <button
                  type="button"
                  onClick={handleGoogleLogin}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-[#0B2545] cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  Pilih ulang akun Google
                </button>
              </div>
            )}

            <div className="pt-4 border-t border-slate-100 text-xs text-slate-500 space-y-1 leading-relaxed">
              <p>
                Akses menu otomatis dibatasi sesuai peran akun yang terdaftar (<strong>Admin</strong>, <strong>Guru</strong>, <strong>Wali Asuh</strong>, <strong>Wali Asrama</strong>, atau <strong>Tendik</strong>).
              </p>
              <p>
                Tidak menggunakan kata sandi manual — autentikasi terverifikasi langsung melalui Google.
              </p>
            </div>
          </div>

          <p className="text-center text-xs text-slate-500">
            &copy; {new Date().getFullYear()} {loginSchoolName}
          </p>
        </div>
      </div>
    </div>
  );
}
