import { useMemo, useState } from 'react';
import { CheckCircle2, Clock } from 'lucide-react';
import {
  HARI_LIST,
  type Guru,
  type Hari,
  type JadwalPelajaran,
  type Jenjang,
  type Kelas,
  type MataPelajaran,
  type SesiScanJadwal,
} from '../types';
import { getHariIniIndonesia, getTodayISO } from '../utils/whatsapp';

interface LivePresensiPageProps {
  jadwal: JadwalPelajaran[];
  kelas: Kelas[];
  mapel: MataPelajaran[];
  guru: Guru[];
  sesiScan: SesiScanJadwal[];
}

/**
 * Laporan Live Presensi strictly displays the schedule table and whether the teacher
 * has performed student QR barcode attendance scanning or not (NOT teacher attendance).
 */
export function LivePresensiPage({
  jadwal,
  kelas,
  mapel,
  guru,
  sesiScan,
}: LivePresensiPageProps) {
  const [tanggal, setTanggal] = useState(getTodayISO());
  const [hariFilter, setHariFilter] = useState<'Semua' | Hari>(getHariIniIndonesia());
  const [jenjangFilter, setJenjangFilter] = useState<'Semua' | Jenjang>('Semua');

  const kelasMap = useMemo(() => new Map(kelas.map((k) => [k.id, k])), [kelas]);
  const mapelMap = useMemo(() => new Map(mapel.map((m) => [m.id, m])), [mapel]);
  const guruMap = useMemo(() => new Map(guru.map((g) => [g.id, g])), [guru]);

  const scannedSet = useMemo(() => {
    const s = new Set<string>();
    sesiScan.forEach((sc) => {
      if (sc.tanggal === tanggal && sc.sudahScan) s.add(sc.jadwalId);
    });
    return s;
  }, [sesiScan, tanggal]);

  const rows = useMemo(() => {
    return jadwal
      .filter((j) => {
        const k = kelasMap.get(j.kelasId);
        if (hariFilter !== 'Semua' && j.hari !== hariFilter) return false;
        if (jenjangFilter !== 'Semua' && k?.jenjang !== jenjangFilter) return false;
        return true;
      })
      .sort(
        (a, b) =>
          HARI_LIST.indexOf(a.hari) - HARI_LIST.indexOf(b.hari) ||
          a.waktuMulai.localeCompare(b.waktuMulai)
      );
  }, [jadwal, kelasMap, hariFilter, jenjangFilter]);

  const sudahCount = rows.filter((r) => scannedSet.has(r.id)).length;
  const belumCount = rows.length - sudahCount;

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-2xl font-bold text-slate-900 tracking-tight">
          Laporan Live Presensi
        </h1>
        <p className="text-sm text-slate-600 mt-1">
          Menampilkan tabel jadwal pelajaran beserta keterangan apakah guru sudah melakukan scan barcode presensi siswa atau belum.
        </p>
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-3 gap-3 sm:gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs text-slate-500">Total Jadwal</p>
          <p className="font-display text-2xl font-bold text-slate-900 mt-1 tabular-nums">
            {rows.length}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs text-emerald-700 font-medium">Sudah Scan Barcode</p>
          <p className="font-display text-2xl font-bold text-emerald-700 mt-1 tabular-nums">
            {sudahCount}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs text-red-700 font-medium">Belum Scan Barcode</p>
          <p className="font-display text-2xl font-bold text-red-700 mt-1 tabular-nums">
            {belumCount}
          </p>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center gap-3">
        <input
          type="date"
          value={tanggal}
          onChange={(e) => setTanggal(e.target.value)}
          className="px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg tabular-nums"
        />
        <select
          value={hariFilter}
          onChange={(e) => setHariFilter(e.target.value as 'Semua' | Hari)}
          className="px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg"
        >
          <option value="Semua">Semua Hari</option>
          {HARI_LIST.map((h) => (
            <option key={h} value={h}>
              {h}
            </option>
          ))}
        </select>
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
      </div>

      {/* Strict Schedule & Barcode Scan Status Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[12px] font-semibold text-slate-600">
                <th className="py-3 px-4 whitespace-nowrap">Hari / Jam</th>
                <th className="py-3 px-4 whitespace-nowrap">Jenjang & Kelas</th>
                <th className="py-3 px-4 whitespace-nowrap">Mata Pelajaran</th>
                <th className="py-3 px-4 whitespace-nowrap">Guru Pengampu</th>
                <th className="py-3 px-4 whitespace-nowrap">Keterangan Scan Barcode Presensi Siswa</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-[13px]">
              {rows.map((r) => {
                const k = kelasMap.get(r.kelasId);
                const m = mapelMap.get(r.mapelId);
                const g = guruMap.get(r.guruId);
                const sudah = scannedSet.has(r.id);
                return (
                  <tr key={r.id} className="hover:bg-slate-50/70">
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <p className="font-medium text-slate-900">{r.hari}</p>
                      <p className="text-[11px] font-mono text-slate-500 tabular-nums">
                        {r.waktuMulai}–{r.waktuSelesai} · Jam {r.jamKe}
                      </p>
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <p className="font-medium text-slate-800">{k?.namaKelas || '-'}</p>
                      <p className="text-[11px] text-slate-500">{k?.jenjang || '-'}</p>
                    </td>
                    <td className="py-3.5 px-4">
                      <p className="font-medium text-slate-900">{m?.namaMapel || '-'}</p>
                      <p className="text-[11px] text-slate-500 tabular-nums">
                        Ruang {r.ruang || '-'} · {m?.jumlahJP ?? '-'} JP
                      </p>
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap text-slate-700">
                      {g?.nama || '-'}
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      {sudah ? (
                        <span className="inline-flex items-center gap-2 text-xs font-semibold text-emerald-700">
                          <CheckCircle2 className="w-4 h-4 shrink-0" />
                          Sudah melakukan scan barcode presensi siswa
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-2 text-xs font-semibold text-red-700">
                          <Clock className="w-4 h-4 shrink-0" />
                          Belum melakukan scan barcode presensi siswa
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
              {rows.length === 0 && (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-sm text-slate-500">
                    Tidak ada jadwal pelajaran untuk filter hari dan jenjang ini.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
