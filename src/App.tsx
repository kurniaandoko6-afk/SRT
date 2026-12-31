import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BellRing,
  BookOpen,
  Building2,
  ClipboardCheck,
  Database,
  GraduationCap,
  HeartHandshake,
  Home,
  LayoutDashboard,
  LogOut,
  Menu,
  QrCode,
  School,
  Shield,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { onAuthStateChanged, signOut } from 'firebase/auth';
import { auth } from './firebase';
import { apiFetch } from './api';
import {
  loadBootstrapData,
  setCurrentSessionUser,
  verifyRegisteredGoogleUser,
} from './services/firestoreApi';
import {
  ROLE_ALLOWED_PAGES,
  type BootstrapPayload,
  type PageKey,
  type SessionUser,
} from './types';
import { daysDifferenceFromToday } from './utils/whatsapp';
import { AkunSheetsPage } from './components/AkunSheetsPage';
import { BerandaPage } from './components/BerandaPage';
import { KelasPage } from './components/KelasPage';
import { LiveAsramaPage } from './components/LiveAsramaPage';
import { LivePresensiPage } from './components/LivePresensiPage';
import { LiveSekolahPage } from './components/LiveSekolahPage';
import { LoginView } from './components/LoginView';
import { MapelJadwalPage } from './components/MapelJadwalPage';
import { PengingatPage } from './components/PengingatPage';
import { PresensiQrPage } from './components/PresensiQrPage';
import { SiswaPage } from './components/SiswaPage';
import { StaffPage } from './components/StaffPage';

interface NavItem {
  key: PageKey;
  label: string;
  group: string;
  icon: React.ComponentType<{ className?: string }>;
}

const NAV_ITEMS: NavItem[] = [
  { key: 'beranda', label: 'Beranda', group: 'Utama', icon: LayoutDashboard },
  { key: 'live-sekolah', label: 'Live Siswa Sekolah', group: 'Pemantauan Live', icon: School },
  { key: 'live-presensi', label: 'Live Presensi', group: 'Pemantauan Live', icon: ClipboardCheck },
  { key: 'live-asrama', label: 'Live Update Asrama', group: 'Pemantauan Live', icon: Home },
  { key: 'pengingat', label: 'Pengingat Batas Waktu', group: 'Pemantauan Live', icon: BellRing },
  { key: 'presensi-qr', label: 'Presensi QR Siswa', group: 'Akademik', icon: QrCode },
  { key: 'kelas', label: 'Kelas', group: 'Akademik', icon: Building2 },
  { key: 'mapel-jadwal', label: 'Mapel & Jadwal', group: 'Akademik', icon: BookOpen },
  { key: 'siswa', label: 'Data Siswa', group: 'Basis Data', icon: GraduationCap },
  { key: 'guru', label: 'Data Guru', group: 'Basis Data', icon: UserCheck },
  { key: 'wali-asuh', label: 'Data Wali Asuh', group: 'Basis Data', icon: HeartHandshake },
  { key: 'wali-asrama', label: 'Data Wali Asrama', group: 'Basis Data', icon: Users },
  { key: 'tendik', label: 'Data Tendik', group: 'Basis Data', icon: Database },
  { key: 'akun-sheets', label: 'Akun & Apps Script', group: 'Pengaturan', icon: Shield },
];

export default function App() {
  const [authChecking, setAuthChecking] = useState(true);
  const [authError, setAuthError] = useState('');
  const [deniedEmail, setDeniedEmail] = useState('');
  const [loginSchoolName] = useState(
    'Sekolah Rakyat Terintegrasi 2 Kota Lhokseumawe'
  );
  const [data, setData] = useState<BootstrapPayload | null>(null);
  const [activePage, setActivePage] = useState<PageKey>('beranda');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (fbUser) => {
      if (!fbUser) {
        setCurrentSessionUser(null);
        setData(null);
        setAuthChecking(false);
        return;
      }
      try {
        const session = await verifyRegisteredGoogleUser(fbUser);
        const payload = await loadBootstrapData(session);
        setAuthError('');
        setDeniedEmail('');
        setData(payload);
      } catch (err) {
        const code = (err as { code?: string })?.code || '';
        if (code === 'NOT_REGISTERED' || code === 'INACTIVE') {
          setDeniedEmail(fbUser.email || '');
          setAuthError(err instanceof Error ? err.message : 'Akun Google Anda belum terdaftar.');
        } else {
          setAuthError(err instanceof Error ? err.message : 'Gagal memverifikasi akun Google.');
        }
        setCurrentSessionUser(null);
        setData(null);
        await signOut(auth).catch(() => undefined);
      } finally {
        setAuthChecking(false);
      }
    });
    return () => unsubscribe();
  }, []);

  const refreshData = useCallback(async () => {
    try {
      const next = await apiFetch<BootstrapPayload>('/api/bootstrap');
      setData(next);
    } catch {
      setCurrentSessionUser(null);
      setData(null);
      await signOut(auth).catch(() => undefined);
    }
  }, []);

  const handleAuthenticated = (_user: SessionUser, payload: BootstrapPayload) => {
    setAuthError('');
    setDeniedEmail('');
    setData(payload);
    setActivePage('beranda');
  };

  const handleLogout = async () => {
    setCurrentSessionUser(null);
    setData(null);
    setMobileMenuOpen(false);
    setAuthError('');
    setDeniedEmail('');
    await signOut(auth).catch(() => undefined);
  };

  const allowedPages = useMemo<PageKey[]>(
    () => (data ? ROLE_ALLOWED_PAGES[data.user.role] : []),
    [data]
  );

  const visibleNav = useMemo(
    () => NAV_ITEMS.filter((item) => allowedPages.includes(item.key)),
    [allowedPages]
  );

  const navGroups = useMemo(() => {
    const groups: Array<{ title: string; items: NavItem[] }> = [];
    for (const item of visibleNav) {
      let g = groups.find((x) => x.title === item.group);
      if (!g) {
        g = { title: item.group, items: [] };
        groups.push(g);
      }
      g.items.push(item);
    }
    return groups;
  }, [visibleNav]);

  const overdueCount = useMemo(() => {
    if (!data) return 0;
    return data.statusAsrama.filter((r) => {
      if (r.sudahKembali) return false;
      if (r.status !== 'Pulang' && r.status !== 'Sakit (Pulang ke Rumah)') return false;
      const diff = daysDifferenceFromToday(r.tanggalSelesai);
      return diff !== null && diff <= 0;
    }).length;
  }, [data]);

  if (authChecking) {
    return (
      <div className="min-h-screen bg-[#F6F7F9] flex items-center justify-center p-6">
        <p className="text-sm text-slate-600">Memuat SRT-DiHatiKu...</p>
      </div>
    );
  }

  if (!data) {
    return (
      <LoginView
        loginSchoolName={loginSchoolName}
        initialError={authError}
        deniedEmail={deniedEmail}
        onAuthenticated={handleAuthenticated}
        onClearDenied={() => {
          setAuthError('');
          setDeniedEmail('');
        }}
      />
    );
  }

  const currentNav = NAV_ITEMS.find((n) => n.key === activePage) || NAV_ITEMS[0];

  const navigate = (page: PageKey) => {
    if (!allowedPages.includes(page)) return;
    setActivePage(page);
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  };

  const renderSidebarContent = () => (
    <div className="flex flex-col h-full bg-[#0B2545] text-white">
      {/* Brand Lockup */}
      <div className="px-5 py-5 border-b border-white/10 flex items-center gap-3.5 shrink-0">
        <div className="w-11 h-11 rounded-xl bg-white p-0.5 shadow-sm ring-1 ring-[#E5BA54]/50 shrink-0">
          <img
            src="/assets/aistudio/photo_2026-10-31_03-13-28_e449c48d.jpg"
            alt="Logo SRT 2 Kota Lhokseumawe"
            referrerPolicy="no-referrer"
            className="w-full h-full object-contain rounded-lg"
          />
        </div>
        <div className="min-w-0">
          <p className="font-display font-bold text-[15.5px] text-white leading-tight truncate">
            SRT-DiHatiKu
          </p>
          <p className="text-[11px] text-[#E5BA54]/90 truncate mt-0.5">
            {data.settings.schoolName}
          </p>
        </div>
      </div>

      {/* Navigation Groups */}
      <nav className="flex-1 overflow-y-auto sidebar-scroll px-3.5 py-5 space-y-5">
        {navGroups.map((group) => (
          <div key={group.title}>
            <p className="px-3 mb-2 text-[11px] font-medium text-slate-300/60">
              {group.title}
            </p>
            <div className="space-y-0.5">
              {group.items.map((item) => {
                const Icon = item.icon;
                const active = activePage === item.key;
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => navigate(item.key)}
                    className={`w-full flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-xl text-[13px] transition-all duration-150 cursor-pointer whitespace-nowrap ${
                      active
                        ? 'bg-white/14 text-white font-semibold shadow-sm'
                        : 'text-slate-200/80 hover:bg-white/8 hover:text-white font-medium'
                    }`}
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <Icon
                        className={`w-4 h-4 shrink-0 transition-colors ${
                          active ? 'text-[#E5BA54]' : 'text-slate-300/65'
                        }`}
                      />
                      <span className="truncate">{item.label}</span>
                    </span>
                    {item.key === 'pengingat' && overdueCount > 0 && (
                      <span className="text-[11px] font-mono tabular-nums font-bold text-[#E5BA54]">
                        {overdueCount}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      {/* Account Footer */}
      <div className="p-4 border-t border-white/10 shrink-0 space-y-3 bg-[#071930]/60">
        <div className="px-1">
          <p className="text-xs font-semibold text-white truncate">
            {data.user.namaLengkap}
          </p>
          <p className="text-[11px] text-slate-300/75 truncate mt-0.5">
            {data.user.username} · {data.user.role}
          </p>
        </div>
        <button
          type="button"
          onClick={handleLogout}
          className="w-full inline-flex items-center justify-center gap-2 py-2 px-3 text-xs font-semibold text-white bg-white/10 border border-white/15 hover:bg-red-600/80 hover:border-red-500 rounded-xl transition-all cursor-pointer"
        >
          <LogOut className="w-3.5 h-3.5" />
          Logout
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-transparent flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-[260px] shrink-0 bg-[#0B2545] h-screen sticky top-0 shadow-[4px_0_24px_rgba(11,37,69,0.08)] no-print">
        {renderSidebarContent()}
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-50 lg:hidden bg-[#071930]/60 backdrop-blur-[2px] no-print"
          onClick={() => setMobileMenuOpen(false)}
        >
          <aside
            className="w-[274px] max-w-[85vw] h-full bg-[#0B2545] shadow-2xl relative"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              className="absolute right-3 top-5 p-1.5 rounded-lg text-slate-300 hover:bg-white/10 cursor-pointer"
              aria-label="Tutup menu"
            >
              <X className="w-5 h-5" />
            </button>
            {renderSidebarContent()}
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Bar (frosted glass, sleek, compact <= 56px on mobile) */}
        <header className="h-14 bg-white/85 backdrop-blur-md border-b border-slate-200/80 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4 sticky top-0 z-30 no-print">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-1.5 -ml-1 rounded-lg text-[#0B2545] hover:bg-slate-100 cursor-pointer shrink-0"
              aria-label="Buka menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="hidden sm:inline text-slate-400 whitespace-nowrap">
                {data.settings.schoolName}
              </span>
              <span className="hidden sm:inline text-slate-300">/</span>
              <span className="font-display font-semibold text-[#0B2545] truncate">
                {currentNav.label}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <span className="hidden sm:inline text-xs font-medium text-slate-500 whitespace-nowrap">
              {data.user.role}
            </span>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#0B2545] hover:text-red-700 bg-slate-50 border border-slate-200 hover:border-red-200 hover:bg-red-50 rounded-lg transition-all cursor-pointer whitespace-nowrap"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Logout</span>
            </button>
          </div>
        </header>

        {/* Active Viewport with dynamic entrance key */}
        <main
          key={activePage}
          className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1380px] w-full mx-auto animate-page-in"
        >
          {activePage === 'beranda' && (
            <BerandaPage
              data={data}
              allowedPages={allowedPages}
              onNavigate={navigate}
            />
          )}
          {activePage === 'live-sekolah' && (
            <LiveSekolahPage
              siswa={data.siswa}
              kelas={data.kelas}
              jadwal={data.jadwal}
              mapel={data.mapel}
              presensiQR={data.presensiQR}
            />
          )}
          {activePage === 'live-presensi' && (
            <LivePresensiPage
              jadwal={data.jadwal}
              kelas={data.kelas}
              mapel={data.mapel}
              guru={data.guru}
              sesiScan={data.sesiScan}
            />
          )}
          {activePage === 'live-asrama' && (
            <LiveAsramaPage
              siswa={data.siswa}
              kelas={data.kelas}
              statusAsrama={data.statusAsrama}
              dataHaid={data.dataHaid}
              role={data.user.role}
              onRefresh={refreshData}
            />
          )}
          {activePage === 'pengingat' && (
            <PengingatPage
              siswa={data.siswa}
              kelas={data.kelas}
              statusAsrama={data.statusAsrama}
              role={data.user.role}
              onRefresh={refreshData}
            />
          )}
          {activePage === 'presensi-qr' && (
            <PresensiQrPage
              jadwal={data.jadwal}
              kelas={data.kelas}
              mapel={data.mapel}
              guru={data.guru}
              siswa={data.siswa}
              presensiQR={data.presensiQR}
              schoolName={data.settings.schoolName}
              onRefresh={refreshData}
            />
          )}
          {activePage === 'siswa' && (
            <SiswaPage
              siswa={data.siswa}
              kelas={data.kelas}
              waliAsuh={data.waliAsuh}
              waliAsrama={data.waliAsrama}
              role={data.user.role}
              schoolName={data.settings.schoolName}
              onRefresh={refreshData}
            />
          )}
          {activePage === 'guru' && (
            <StaffPage
              kind="guru"
              guru={data.guru}
              waliAsuh={data.waliAsuh}
              waliAsrama={data.waliAsrama}
              tendik={data.tendik}
              kelas={data.kelas}
              siswa={data.siswa}
              role={data.user.role}
              onRefresh={refreshData}
            />
          )}
          {activePage === 'wali-asuh' && (
            <StaffPage
              kind="waliAsuh"
              guru={data.guru}
              waliAsuh={data.waliAsuh}
              waliAsrama={data.waliAsrama}
              tendik={data.tendik}
              kelas={data.kelas}
              siswa={data.siswa}
              role={data.user.role}
              onRefresh={refreshData}
            />
          )}
          {activePage === 'wali-asrama' && (
            <StaffPage
              kind="waliAsrama"
              guru={data.guru}
              waliAsuh={data.waliAsuh}
              waliAsrama={data.waliAsrama}
              tendik={data.tendik}
              kelas={data.kelas}
              siswa={data.siswa}
              role={data.user.role}
              onRefresh={refreshData}
            />
          )}
          {activePage === 'tendik' && (
            <StaffPage
              kind="tendik"
              guru={data.guru}
              waliAsuh={data.waliAsuh}
              waliAsrama={data.waliAsrama}
              tendik={data.tendik}
              kelas={data.kelas}
              siswa={data.siswa}
              role={data.user.role}
              onRefresh={refreshData}
            />
          )}
          {activePage === 'kelas' && (
            <KelasPage
              kelas={data.kelas}
              guru={data.guru}
              siswa={data.siswa}
              role={data.user.role}
              onRefresh={refreshData}
            />
          )}
          {activePage === 'mapel-jadwal' && (
            <MapelJadwalPage
              mapel={data.mapel}
              jadwal={data.jadwal}
              kelas={data.kelas}
              guru={data.guru}
              role={data.user.role}
              onRefresh={refreshData}
            />
          )}
          {activePage === 'akun-sheets' && data.user.role === 'Admin' && (
            <AkunSheetsPage data={data} onRefresh={refreshData} />
          )}
        </main>
      </div>
    </div>
  );
}
