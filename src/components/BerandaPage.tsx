import { useMemo } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  BellRing,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  GraduationCap,
  HeartHandshake,
  Home,
  QrCode,
  UserCheck,
  Users,
} from 'lucide-react';
import type { BootstrapPayload, PageKey, StatusAsramaType } from '../types';
import {
  daysDifferenceFromToday,
  formatIndonesianDate,
  getHariIniIndonesia,
  getTodayISO,
} from '../utils/whatsapp';

interface BerandaPageProps {
  data: BootstrapPayload;
  allowedPages: PageKey[];
  onNavigate: (page: PageKey) => void;
}

export function BerandaPage({ data, allowedPages, onNavigate }: BerandaPageProps) {
  const today = getTodayISO();
  const hariIni = getHariIniIndonesia();

  const stats = useMemo(() => {
    const byJenjang = {
      SRD: data.siswa.filter((s) => s.jenjang === 'SRD').length,
      SRMP: data.siswa.filter((s) => s.jenjang === 'SRMP').length,
      SRMA: data.siswa.filter((s) => s.jenjang === 'SRMA').length,
    };

    const jadwalToday = data.jadwal.filter((j) => j.hari === hariIni);
    const scannedSet = new Set(
      data.sesiScan.filter((sc) => sc.tanggal === today && sc.sudahScan).map((sc) => sc.jadwalId)
    );
    const sudahScan = jadwalToday.filter((j) => scannedSet.has(j.id)).length;
    const scanPct = jadwalToday.length > 0 ? Math.round((sudahScan / jadwalToday.length) * 100) : 0;

    const latestByStudent = new Map<string, (typeof data.statusAsrama)[number]>();
    [...data.statusAsrama]
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
      .forEach((rec) => {
        if (!latestByStudent.has(rec.siswaId)) latestByStudent.set(rec.siswaId, rec);
      });

    let diAsrama = 0;
    let pulang = 0;
    let sakitPulang = 0;
    let sakitAsrama = 0;
    for (const s of data.siswa) {
      const latest = latestByStudent.get(s.id);
      const st: StatusAsramaType = latest && !latest.sudahKembali ? latest.status : 'Di Asrama';
      if (st === 'Di Asrama') diAsrama++;
      else if (st === 'Pulang') pulang++;
      else if (st === 'Sakit (Pulang ke Rumah)') sakitPulang++;
      else sakitAsrama++;
    }

    const overdueCount = data.statusAsrama.filter((r) => {
      if (r.sudahKembali) return false;
      if (r.status !== 'Pulang' && r.status !== 'Sakit (Pulang ke Rumah)') return false;
      const diff = daysDifferenceFromToday(r.tanggalSelesai);
      return diff !== null && diff <= 0;
    }).length;

    return {
      byJenjang,
      totalJadwalToday: jadwalToday.length,
      sudahScan,
      scanPct,
      diAsrama,
      pulang,
      sakitPulang,
      sakitAsrama,
      overdueCount,
      jadwalToday,
      scannedSet,
    };
  }, [data, hariIni, today]);

  const kelasMap = useMemo(() => new Map(data.kelas.map((k) => [k.id, k])), [data.kelas]);
  const mapelMap = useMemo(() => new Map(data.mapel.map((m) => [m.id, m])), [data.mapel]);
  const siswaMap = useMemo(() => new Map(data.siswa.map((s) => [s.id, s])), [data.siswa]);

  const urgentDeadlines = useMemo(
    () =>
      data.statusAsrama
        .filter((r) => !r.sudahKembali && (r.status === 'Pulang' || r.status === 'Sakit (Pulang ke Rumah)'))
        .map((r) => ({ rec: r, diff: daysDifferenceFromToday(r.tanggalSelesai) }))
        .sort((a, b) => (a.diff ?? 99) - (b.diff ?? 99))
        .slice(0, 4),
    [data.statusAsrama]
  );

  const totalSiswa = Math.max(1, data.siswa.length);
  const srdPct = Math.round((stats.byJenjang.SRD / totalSiswa) * 100);
  const srmpPct = Math.round((stats.byJenjang.SRMP / totalSiswa) * 100);
  const srmaPct = Math.round((stats.byJenjang.SRMA / totalSiswa) * 100);

  return (
    <div className="space-y-6">
      {/* Executive Welcome Hero Banner */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#0B2545] via-[#0F2F56] to-[#081C36] text-white p-6 sm:p-8 shadow-[0_18px_40px_-20px_rgba(11,37,69,0.55)]">
        <div
          className="absolute -right-24 -top-24 w-72 h-72 rounded-full opacity-15 pointer-events-none"
          style={{ background: 'radial-gradient(circle, #E5BA54 0%, transparent 70%)' }}
        />
        <div
          className="absolute inset-x-0 bottom-0 h-px opacity-40"
          style={{ background: 'linear-gradient(90deg, transparent, #E5BA54, transparent)' }}
        />

        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <p className="text-xs font-medium text-[#E5BA54]">
              {data.settings.schoolName} · Tahun Ajaran {data.settings.tahunAjaran} ({data.settings.semester})
            </p>
            <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-balance">
              Selamat datang, {data.user.namaLengkap}
            </h1>
            <p className="text-sm text-slate-200/85 leading-relaxed">
              Pantau kegiatan belajar, pelaksanaan scan barcode presensi siswa, serta kondisi asrama pada hari {hariIni}, {formatIndonesianDate(today)}.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            {allowedPages.includes('presensi-qr') && (
              <button
                type="button"
                onClick={() => onNavigate('presensi-qr')}
                className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold bg-[#E5BA54] hover:bg-[#D7AA40] text-[#071930] rounded-xl transition-all duration-200 cursor-pointer shadow-sm whitespace-nowrap"
              >
                <QrCode className="w-4 h-4" />
                Presensi QR
              </button>
            )}
            {allowedPages.includes('live-asrama') && (
              <button
                type="button"
                onClick={() => onNavigate('live-asrama')}
                className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold bg-white/10 hover:bg-white/18 text-white border border-white/15 rounded-xl transition-all duration-200 cursor-pointer whitespace-nowrap"
              >
                <Home className="w-4 h-4 text-[#E5BA54]" />
                Update Asrama
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Primary KPI Grid with subtle dynamic hover lift */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4">
        <button
          type="button"
          onClick={() => allowedPages.includes('siswa') && onNavigate('siswa')}
          className="text-left surface-card surface-card-interactive rounded-2xl p-5 cursor-pointer group"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Total Siswa Aktif</span>
            <GraduationCap className="w-4 h-4 text-[#0B2545]/60 group-hover:text-[#0B2545] transition-colors" />
          </div>
          <p className="font-display text-3xl font-bold text-[#0B2545] mt-2 tabular-nums">
            {data.siswa.length}
          </p>
          <div className="mt-3 flex h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
            <div className="bg-[#0B2545] transition-all duration-500" style={{ width: `${srdPct}%` }} />
            <div className="bg-[#C99A2E] transition-all duration-500" style={{ width: `${srmpPct}%` }} />
            <div className="bg-[#0E7A5F] transition-all duration-500" style={{ width: `${srmaPct}%` }} />
          </div>
          <p className="text-[11px] text-slate-500 mt-2 tabular-nums">
            SRD {stats.byJenjang.SRD} · SRMP {stats.byJenjang.SRMP} · SRMA {stats.byJenjang.SRMA}
          </p>
        </button>

        <button
          type="button"
          onClick={() => allowedPages.includes('live-presensi') && onNavigate('live-presensi')}
          className="text-left surface-card surface-card-interactive rounded-2xl p-5 cursor-pointer group"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Scan Jadwal ({hariIni})</span>
            <ClipboardCheck className="w-4 h-4 text-[#0E7A5F]/70 group-hover:text-[#0E7A5F] transition-colors" />
          </div>
          <p className="font-display text-3xl font-bold text-[#0E7A5F] mt-2 tabular-nums">
            {stats.sudahScan}/{stats.totalJadwalToday}
          </p>
          <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
            <div
              className="h-full bg-[#0E7A5F] rounded-full transition-all duration-500"
              style={{ width: `${stats.scanPct}%` }}
            />
          </div>
          <p className="text-[11px] text-slate-500 mt-2 tabular-nums">
            {stats.scanPct}% sesi telah discan barcode
          </p>
        </button>

        <button
          type="button"
          onClick={() => allowedPages.includes('live-asrama') && onNavigate('live-asrama')}
          className="text-left surface-card surface-card-interactive rounded-2xl p-5 cursor-pointer group"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Siswa di Asrama</span>
            <Home className="w-4 h-4 text-[#0B2545]/60 group-hover:text-[#0B2545] transition-colors" />
          </div>
          <p className="font-display text-3xl font-bold text-[#0B2545] mt-2 tabular-nums">
            {stats.diAsrama}
          </p>
          <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
            <div
              className="h-full bg-[#0B2545] rounded-full transition-all duration-500"
              style={{ width: `${Math.round((stats.diAsrama / totalSiswa) * 100)}%` }}
            />
          </div>
          <p className="text-[11px] text-slate-500 mt-2 tabular-nums">
            Pulang {stats.pulang + stats.sakitPulang} · Sakit Asrama {stats.sakitAsrama}
          </p>
        </button>

        <button
          type="button"
          onClick={() => allowedPages.includes('pengingat') && onNavigate('pengingat')}
          className="text-left surface-card surface-card-interactive rounded-2xl p-5 cursor-pointer group"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Batas Waktu Kembali</span>
            <BellRing
              className={`w-4 h-4 transition-colors ${
                stats.overdueCount > 0 ? 'text-red-600' : 'text-emerald-600'
              }`}
            />
          </div>
          <p
            className={`font-display text-3xl font-bold mt-2 tabular-nums ${
              stats.overdueCount > 0 ? 'text-red-700' : 'text-emerald-700'
            }`}
          >
            {stats.overdueCount}
          </p>
          <p className="text-[11px] text-slate-500 mt-4 flex items-center gap-1">
            {stats.overdueCount > 0 ? 'Perlu konfirmasi hari ini' : 'Semua izin terkendali'}
            <ArrowUpRight className="w-3 h-3" />
          </p>
        </button>
      </div>

      {/* Main Split Panels */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Live Presensi Snapshot */}
        <div className="lg:col-span-7 surface-card rounded-2xl overflow-hidden flex flex-col">
          <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
            <div>
              <h2 className="font-display font-bold text-base text-[#0B2545]">
                Status Scan Barcode Jadwal Hari Ini
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Menampilkan pelaksanaan scan barcode presensi siswa per jadwal pelajaran
              </p>
            </div>
            {allowedPages.includes('live-presensi') && (
              <button
                type="button"
                onClick={() => onNavigate('live-presensi')}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#0B2545] hover:text-[#C99A2E] transition-colors cursor-pointer whitespace-nowrap"
              >
                Lihat Semua
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
          <div className="divide-y divide-slate-100">
            {stats.jadwalToday.slice(0, 6).map((j) => {
              const k = kelasMap.get(j.kelasId);
              const m = mapelMap.get(j.mapelId);
              const done = stats.scannedSet.has(j.id);
              return (
                <div
                  key={j.id}
                  className="px-6 py-3.5 flex items-center justify-between gap-4 hover:bg-slate-50/80 transition-colors"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-900 truncate">
                      {k?.namaKelas} · {m?.namaMapel}
                    </p>
                    <p className="text-[11px] font-mono text-slate-500 tabular-nums mt-0.5">
                      {j.waktuMulai}–{j.waktuSelesai} · {k?.jenjang} · Ruang {j.ruang || '-'}
                    </p>
                  </div>
                  <span
                    className={`inline-flex items-center gap-1.5 text-xs font-semibold whitespace-nowrap shrink-0 ${
                      done ? 'text-emerald-700' : 'text-red-700'
                    }`}
                  >
                    {done ? (
                      <>
                        <CheckCircle2 className="w-4 h-4" />
                        Sudah Scan
                      </>
                    ) : (
                      <>
                        <Clock className="w-4 h-4" />
                        Belum Scan
                      </>
                    )}
                  </span>
                </div>
              );
            })}
            {stats.jadwalToday.length === 0 && (
              <p className="py-12 text-center text-sm text-slate-500">
                Belum ada jadwal pelajaran hari ini.
              </p>
            )}
          </div>
        </div>

        {/* Pengingat Snapshot */}
        <div className="lg:col-span-5 surface-card rounded-2xl overflow-hidden flex flex-col">
          <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
            <div>
              <h2 className="font-display font-bold text-base text-[#0B2545]">
                Pengingat Batas Waktu
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Izin pulang & sakit (pulang ke rumah)
              </p>
            </div>
            {allowedPages.includes('pengingat') && (
              <button
                type="button"
                onClick={() => onNavigate('pengingat')}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#0B2545] hover:text-[#C99A2E] transition-colors cursor-pointer whitespace-nowrap"
              >
                Kelola
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
          <div className="divide-y divide-slate-100 flex-1">
            {urgentDeadlines.map(({ rec, diff }) => {
              const s = siswaMap.get(rec.siswaId);
              const late = diff !== null && diff < 0;
              const todayDue = diff === 0;
              return (
                <div
                  key={rec.id}
                  className="px-6 py-3.5 hover:bg-slate-50/80 transition-colors space-y-1"
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-semibold text-slate-900 truncate">
                      {s?.nama || 'Siswa'}
                    </p>
                    <span
                      className={`text-xs font-semibold whitespace-nowrap ${
                        late ? 'text-red-700' : todayDue ? 'text-amber-700' : 'text-sky-700'
                      }`}
                    >
                      {late && diff !== null
                        ? `Terlambat ${Math.abs(diff)} hr`
                        : todayDue
                        ? 'Hari ini'
                        : `Sisa ${diff} hr`}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500">
                    {rec.status} · Batas {formatIndonesianDate(rec.tanggalSelesai)}
                  </p>
                </div>
              );
            })}
            {urgentDeadlines.length === 0 && (
              <p className="py-12 text-center text-sm text-slate-500">
                Seluruh siswa telah berada di asrama.
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Interactive Staff Summary Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
        {[
          { key: 'guru' as PageKey, label: 'Data Guru', count: data.guru.length, Icon: UserCheck },
          { key: 'wali-asuh' as PageKey, label: 'Wali Asuh', count: data.waliAsuh.length, Icon: HeartHandshake },
          { key: 'wali-asrama' as PageKey, label: 'Wali Asrama', count: data.waliAsrama.length, Icon: Users },
          { key: 'tendik' as PageKey, label: 'Tenaga Kependidikan', count: data.tendik.length, Icon: GraduationCap },
        ].map(({ key, label, count, Icon }) => (
          <button
            key={key}
            type="button"
            onClick={() => allowedPages.includes(key) && onNavigate(key)}
            className="surface-card surface-card-interactive rounded-xl px-4 py-3.5 flex items-center justify-between gap-2 text-left cursor-pointer"
          >
            <span className="flex items-center gap-2.5 text-xs font-medium text-slate-600 min-w-0">
              <Icon className="w-4 h-4 text-[#C99A2E] shrink-0" />
              <span className="truncate">{label}</span>
            </span>
            <span className="font-mono text-sm font-bold text-[#0B2545] tabular-nums shrink-0">
              {count}
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}
