import { useMemo, useState } from 'react';
import { CheckCircle2, Search } from 'lucide-react';
import type {
  JadwalPelajaran,
  Jenjang,
  Kelas,
  MataPelajaran,
  PresensiQR,
  Siswa,
} from '../types';
import { getTodayISO } from '../utils/whatsapp';
import { AvatarFramed } from './AvatarFramed';
import { WhatsAppButton } from './WhatsAppButton';

interface LiveSekolahPageProps {
  siswa: Siswa[];
  kelas: Kelas[];
  jadwal: JadwalPelajaran[];
  mapel: MataPelajaran[];
  presensiQR: PresensiQR[];
}

export function LiveSekolahPage({
  siswa,
  kelas,
  jadwal,
  mapel,
  presensiQR,
}: LiveSekolahPageProps) {
  const [tanggal, setTanggal] = useState(getTodayISO());
  const [jenjangFilter, setJenjangFilter] = useState<'Semua' | Jenjang>('Semua');
  const [search, setSearch] = useState('');

  const kelasMap = useMemo(() => new Map(kelas.map((k) => [k.id, k])), [kelas]);
  const jadwalMap = useMemo(() => new Map(jadwal.map((j) => [j.id, j])), [jadwal]);
  const mapelMap = useMemo(() => new Map(mapel.map((m) => [m.id, m])), [mapel]);

  const scansToday = useMemo(
    () => presensiQR.filter((p) => p.tanggal === tanggal),
    [presensiQR, tanggal]
  );

  const latestScanByStudent = useMemo(() => {
    const map = new Map<string, PresensiQR>();
    for (const sc of scansToday) {
      if (!map.has(sc.siswaId)) map.set(sc.siswaId, sc);
    }
    return map;
  }, [scansToday]);

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return siswa
      .filter((s) => {
        if (jenjangFilter !== 'Semua' && s.jenjang !== jenjangFilter) return false;
        if (!q) return true;
        return s.nama.toLowerCase().includes(q) || s.nis.toLowerCase().includes(q);
      })
      .map((s) => ({ siswa: s, scan: latestScanByStudent.get(s.id) }))
      .sort((a, b) => Number(Boolean(b.scan)) - Number(Boolean(a.scan)));
  }, [siswa, jenjangFilter, search, latestScanByStudent]);

  const totalHadir = rows.filter((r) => Boolean(r.scan)).length;

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-2xl font-bold text-slate-900 tracking-tight">
          Live Update Siswa di Sekolah
        </h1>
        <p className="text-sm text-slate-600 mt-1">
          Daftar siswa yang mengikuti kegiatan pembelajaran di sekolah berdasarkan hasil scan barcode QR.
        </p>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 sm:gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs text-slate-500">Total Siswa Terfilter</p>
          <p className="font-display text-2xl font-bold text-slate-900 mt-1 tabular-nums">
            {rows.length}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs text-emerald-700 font-medium">Terdeteksi Scan QR</p>
          <p className="font-display text-2xl font-bold text-emerald-700 mt-1 tabular-nums">
            {totalHadir}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4 col-span-2 sm:col-span-1">
          <p className="text-xs text-slate-500">Belum Tercatat Scan</p>
          <p className="font-display text-2xl font-bold text-slate-700 mt-1 tabular-nums">
            {rows.length - totalHadir}
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <input
          type="date"
          value={tanggal}
          onChange={(e) => setTanggal(e.target.value)}
          className="px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg tabular-nums"
        />
        <div className="inline-flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg">
          {(['Semua', 'SRD', 'SRMP', 'SRMA'] as const).map((j) => (
            <button
              key={j}
              type="button"
              onClick={() => setJenjangFilter(j)}
              className={`px-3 py-1 text-xs font-medium rounded-md cursor-pointer ${
                jenjangFilter === j ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
              }`}
            >
              {j}
            </button>
          ))}
        </div>
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari nama atau NIS siswa..."
            className="w-full pl-9 pr-3 py-2 text-xs bg-white border border-slate-300 rounded-lg"
          />
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[12px] font-semibold text-slate-600">
                <th className="py-3 px-4 whitespace-nowrap">Siswa</th>
                <th className="py-3 px-4 whitespace-nowrap">Jenjang & Kelas</th>
                <th className="py-3 px-4 whitespace-nowrap">Status Pembelajaran</th>
                <th className="py-3 px-4 whitespace-nowrap">Sesi & Waktu Scan</th>
                <th className="py-3 px-4 whitespace-nowrap">Kontak WA Ortu</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-[13px]">
              {rows.map(({ siswa: s, scan }) => {
                const k = kelasMap.get(s.kelasId);
                const jd = scan ? jadwalMap.get(scan.jadwalId) : undefined;
                const mp = jd ? mapelMap.get(jd.mapelId) : undefined;
                return (
                  <tr key={s.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-3 min-w-[200px]">
                        <AvatarFramed
                          name={s.nama}
                          photoUrl={s.photoUrl}
                          photoZoom={s.photoZoom}
                          photoOffsetX={s.photoOffsetX}
                          photoOffsetY={s.photoOffsetY}
                          size="sm"
                        />
                        <div>
                          <p className="font-medium text-slate-900">{s.nama}</p>
                          <p className="text-[11px] font-mono text-slate-500 tabular-nums">
                            {s.nis}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      {k?.namaKelas || '-'} <span className="text-slate-400">· {s.jenjang}</span>
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      {scan ? (
                        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
                          <CheckCircle2 className="w-4 h-4" />
                          Mengikuti Pembelajaran ({scan.status})
                        </span>
                      ) : (
                        <span className="text-xs text-slate-500">Belum scan barcode hari ini</span>
                      )}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap text-xs text-slate-600">
                      {scan ? (
                        <div>
                          <p className="font-medium text-slate-800">{mp?.namaMapel || '-'}</p>
                          <p className="font-mono text-[11px] text-slate-500 tabular-nums">
                            {scan.waktuScan} · {scan.scannedByNama}
                          </p>
                        </div>
                      ) : (
                        <span className="text-slate-400">-</span>
                      )}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <WhatsAppButton phone={s.noHpOrtu} label="Chat WA" compact />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
