import { useMemo, useState } from 'react';
import { Edit3, Plus, Trash2 } from 'lucide-react';
import { apiFetch } from '../api';
import {
  HARI_LIST,
  TINGKAT_BY_JENJANG,
  type Guru,
  type Hari,
  type JadwalPelajaran,
  type Jenjang,
  type Kelas,
  type MataPelajaran,
  type UserRole,
} from '../types';
import { useDialog } from './ConfirmContext';
import { Modal } from './Modal';

interface MapelJadwalPageProps {
  mapel: MataPelajaran[];
  jadwal: JadwalPelajaran[];
  kelas: Kelas[];
  guru: Guru[];
  role: UserRole;
  onRefresh: () => void;
}

export function MapelJadwalPage({
  mapel,
  jadwal,
  kelas,
  guru,
  role,
  onRefresh,
}: MapelJadwalPageProps) {
  const { askConfirm, notify } = useDialog();
  const canEdit = role === 'Admin' || role === 'Tendik';
  const [tab, setTab] = useState<'jadwal' | 'mapel'>('jadwal');
  const [jenjangFilter, setJenjangFilter] = useState<'Semua' | Jenjang>('Semua');
  const [kelasFilter, setKelasFilter] = useState('Semua');
  const [hariFilter, setHariFilter] = useState<'Semua' | Hari>('Semua');

  const [mapelModal, setMapelModal] = useState(false);
  const [editingMapel, setEditingMapel] = useState<MataPelajaran | null>(null);
  const [mapelForm, setMapelForm] = useState({
    kodeMapel: '',
    namaMapel: '',
    jenjang: 'SRMP' as Jenjang,
    tingkat: 7,
    jumlahJP: 4,
    kelompok: 'Wajib' as 'Wajib' | 'Pilihan' | 'Keasramaan',
  });

  const [jadwalModal, setJadwalModal] = useState(false);
  const [editingJadwal, setEditingJadwal] = useState<JadwalPelajaran | null>(null);
  const [jadwalForm, setJadwalForm] = useState({
    hari: 'Senin' as Hari,
    jamKe: '1-2',
    waktuMulai: '07:30',
    waktuSelesai: '08:50',
    kelasId: '',
    mapelId: '',
    guruId: '',
    ruang: '',
  });
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const kelasMap = useMemo(() => new Map(kelas.map((k) => [k.id, k])), [kelas]);
  const mapelMap = useMemo(() => new Map(mapel.map((m) => [m.id, m])), [mapel]);
  const guruMap = useMemo(() => new Map(guru.map((g) => [g.id, g])), [guru]);

  const filteredMapel = useMemo(
    () =>
      mapel
        .filter((m) => jenjangFilter === 'Semua' || m.jenjang === jenjangFilter)
        .sort((a, b) => a.tingkat - b.tingkat || a.namaMapel.localeCompare(b.namaMapel)),
    [mapel, jenjangFilter]
  );

  const filteredJadwal = useMemo(
    () =>
      jadwal
        .filter((j) => {
          const k = kelasMap.get(j.kelasId);
          if (jenjangFilter !== 'Semua' && k?.jenjang !== jenjangFilter) return false;
          if (kelasFilter !== 'Semua' && j.kelasId !== kelasFilter) return false;
          if (hariFilter !== 'Semua' && j.hari !== hariFilter) return false;
          return true;
        })
        .sort(
          (a, b) =>
            HARI_LIST.indexOf(a.hari) - HARI_LIST.indexOf(b.hari) ||
            a.waktuMulai.localeCompare(b.waktuMulai)
        ),
    [jadwal, kelasMap, jenjangFilter, kelasFilter, hariFilter]
  );

  const openMapelCreate = () => {
    setEditingMapel(null);
    setMapelForm({
      kodeMapel: '',
      namaMapel: '',
      jenjang: 'SRMP',
      tingkat: 7,
      jumlahJP: 4,
      kelompok: 'Wajib',
    });
    setError('');
    setMapelModal(true);
  };

  const openMapelEdit = (m: MataPelajaran) => {
    setEditingMapel(m);
    setMapelForm({
      kodeMapel: m.kodeMapel,
      namaMapel: m.namaMapel,
      jenjang: m.jenjang,
      tingkat: m.tingkat,
      jumlahJP: m.jumlahJP,
      kelompok: m.kelompok,
    });
    setError('');
    setMapelModal(true);
  };

  const saveMapel = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      if (editingMapel) {
        await apiFetch(`/api/mapel/${editingMapel.id}`, {
          method: 'PUT',
          body: JSON.stringify(mapelForm),
        });
      } else {
        await apiFetch('/api/mapel', {
          method: 'POST',
          body: JSON.stringify(mapelForm),
        });
      }
      setMapelModal(false);
      onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan mata pelajaran.');
    } finally {
      setSaving(false);
    }
  };

  const openJadwalCreate = () => {
    setEditingJadwal(null);
    const defaultKelas = kelas[0];
    setJadwalForm({
      hari: 'Senin',
      jamKe: '1-2',
      waktuMulai: '07:30',
      waktuSelesai: '08:50',
      kelasId: defaultKelas?.id || '',
      mapelId: mapel.find((m) => !defaultKelas || m.tingkat === defaultKelas.tingkat)?.id || mapel[0]?.id || '',
      guruId: guru[0]?.id || '',
      ruang: defaultKelas?.ruang || '',
    });
    setError('');
    setJadwalModal(true);
  };

  const openJadwalEdit = (j: JadwalPelajaran) => {
    setEditingJadwal(j);
    setJadwalForm({
      hari: j.hari,
      jamKe: j.jamKe,
      waktuMulai: j.waktuMulai,
      waktuSelesai: j.waktuSelesai,
      kelasId: j.kelasId,
      mapelId: j.mapelId,
      guruId: j.guruId,
      ruang: j.ruang,
    });
    setError('');
    setJadwalModal(true);
  };

  const saveJadwal = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      if (editingJadwal) {
        await apiFetch(`/api/jadwal/${editingJadwal.id}`, {
          method: 'PUT',
          body: JSON.stringify(jadwalForm),
        });
      } else {
        await apiFetch('/api/jadwal', {
          method: 'POST',
          body: JSON.stringify(jadwalForm),
        });
      }
      setJadwalModal(false);
      onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan jadwal.');
    } finally {
      setSaving(false);
    }
  };

  const selectedKelasObj = kelasMap.get(jadwalForm.kelasId);
  const matchingMapelOptions = mapel.filter(
    (m) => !selectedKelasObj || (m.jenjang === selectedKelasObj.jenjang && m.tingkat === selectedKelasObj.tingkat)
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900 tracking-tight">
            Mata Pelajaran & Daftar Pelajaran
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Jumlah JP disesuaikan dengan tingkatan kelas di jenjang SRD, SRMP, dan SRMA. Jadwal tersinkron dengan Guru & Presensi QR.
          </p>
        </div>
        {canEdit && (
          <button
            type="button"
            onClick={tab === 'mapel' ? openMapelCreate : openJadwalCreate}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-[#0B2545] hover:bg-[#10325C] text-white rounded-lg cursor-pointer self-start md:self-auto"
          >
            <Plus className="w-4 h-4" />
            {tab === 'mapel' ? 'Tambah Mata Pelajaran' : 'Tambah Jadwal Kelas'}
          </button>
        )}
      </div>

      {/* Mode Tabs + Jenjang Filter */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="inline-flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg self-start">
          <button
            type="button"
            onClick={() => setTab('jadwal')}
            className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
              tab === 'jadwal' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Daftar Pelajaran per Kelas
          </button>
          <button
            type="button"
            onClick={() => setTab('mapel')}
            className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
              tab === 'mapel' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Mata Pelajaran & JP
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg">
            {(['Semua', 'SRD', 'SRMP', 'SRMA'] as const).map((j) => (
              <button
                key={j}
                type="button"
                onClick={() => {
                  setJenjangFilter(j);
                  setKelasFilter('Semua');
                }}
                className={`px-2.5 py-1 text-xs font-medium rounded-md cursor-pointer ${
                  jenjangFilter === j ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
                }`}
              >
                {j}
              </button>
            ))}
          </div>

          {tab === 'jadwal' && (
            <>
              <select
                value={kelasFilter}
                onChange={(e) => setKelasFilter(e.target.value)}
                className="px-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg"
              >
                <option value="Semua">Semua Kelas</option>
                {kelas
                  .filter((k) => jenjangFilter === 'Semua' || k.jenjang === jenjangFilter)
                  .map((k) => (
                    <option key={k.id} value={k.id}>
                      {k.namaKelas}
                    </option>
                  ))}
              </select>
              <select
                value={hariFilter}
                onChange={(e) => setHariFilter(e.target.value as 'Semua' | Hari)}
                className="px-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg"
              >
                <option value="Semua">Semua Hari</option>
                {HARI_LIST.map((h) => (
                  <option key={h} value={h}>
                    {h}
                  </option>
                ))}
              </select>
            </>
          )}
        </div>
      </div>

      {/* Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          {tab === 'jadwal' ? (
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[12px] font-semibold text-slate-600">
                  <th className="py-3 px-4 whitespace-nowrap">Hari & Waktu</th>
                  <th className="py-3 px-4 whitespace-nowrap">Jenjang & Kelas</th>
                  <th className="py-3 px-4 whitespace-nowrap">Mata Pelajaran</th>
                  <th className="py-3 px-4 whitespace-nowrap text-right">JP / Minggu</th>
                  <th className="py-3 px-4 whitespace-nowrap">Guru Pengampu</th>
                  <th className="py-3 px-4 whitespace-nowrap">Ruang</th>
                  {canEdit && <th className="py-3 px-4 whitespace-nowrap text-right">Aksi</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-[13px]">
                {filteredJadwal.map((j) => {
                  const k = kelasMap.get(j.kelasId);
                  const m = mapelMap.get(j.mapelId);
                  const g = guruMap.get(j.guruId);
                  return (
                    <tr key={j.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4 whitespace-nowrap">
                        <p className="font-medium text-slate-900">{j.hari}</p>
                        <p className="text-[11px] font-mono text-slate-500 tabular-nums">
                          Jam {j.jamKe} · {j.waktuMulai}–{j.waktuSelesai}
                        </p>
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <p className="font-medium text-slate-800">{k?.namaKelas || '-'}</p>
                        <p className="text-[11px] text-slate-500">
                          {k?.jenjang} · Kelas {k?.tingkat}
                        </p>
                      </td>
                      <td className="py-3 px-4">
                        <p className="font-medium text-slate-900">{m?.namaMapel || '-'}</p>
                        <p className="text-[11px] font-mono text-slate-500">{m?.kodeMapel || '-'}</p>
                      </td>
                      <td className="py-3 px-4 text-right font-mono font-semibold text-slate-800 tabular-nums">
                        {m?.jumlahJP ?? '-'} JP
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap text-slate-700">
                        {g?.nama || '-'}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap text-slate-600">{j.ruang || '-'}</td>
                      {canEdit && (
                        <td className="py-3 px-4 whitespace-nowrap text-right">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => openJadwalEdit(j)}
                              className="p-1.5 rounded-lg text-slate-600 hover:bg-slate-100 cursor-pointer"
                            >
                              <Edit3 className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={async () => {
                                const ok = await askConfirm('Hapus jadwal pelajaran ini?', {
                                  title: 'Hapus Jadwal',
                                  confirmLabel: 'Hapus',
                                  danger: true,
                                });
                                if (!ok) return;
                                await apiFetch(`/api/jadwal/${j.id}`, { method: 'DELETE' });
                                notify('Jadwal berhasil dihapus.', 'ok');
                                onRefresh();
                              }}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-red-700 hover:bg-red-50 cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      )}
                    </tr>
                  );
                })}
                {filteredJadwal.length === 0 && (
                  <tr>
                    <td colSpan={7} className="py-10 text-center text-sm text-slate-500">
                      Belum ada jadwal pelajaran pada filter ini.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          ) : (
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[12px] font-semibold text-slate-600">
                  <th className="py-3 px-4 whitespace-nowrap">Kode</th>
                  <th className="py-3 px-4 whitespace-nowrap">Mata Pelajaran</th>
                  <th className="py-3 px-4 whitespace-nowrap">Jenjang</th>
                  <th className="py-3 px-4 whitespace-nowrap">Tingkat Kelas</th>
                  <th className="py-3 px-4 whitespace-nowrap text-right">Alokasi JP</th>
                  <th className="py-3 px-4 whitespace-nowrap">Kelompok</th>
                  {canEdit && <th className="py-3 px-4 whitespace-nowrap text-right">Aksi</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-[13px]">
                {filteredMapel.map((m) => (
                  <tr key={m.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4 font-mono text-xs text-slate-600 whitespace-nowrap">
                      {m.kodeMapel}
                    </td>
                    <td className="py-3 px-4 font-medium text-slate-900">{m.namaMapel}</td>
                    <td className="py-3 px-4 text-slate-700 whitespace-nowrap">{m.jenjang}</td>
                    <td className="py-3 px-4 text-slate-700 whitespace-nowrap tabular-nums">
                      Kelas {m.tingkat}
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-semibold text-[#0B2545] tabular-nums whitespace-nowrap">
                      {m.jumlahJP} JP
                    </td>
                    <td className="py-3 px-4 text-slate-600 whitespace-nowrap">{m.kelompok}</td>
                    {canEdit && (
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openMapelEdit(m)}
                            className="p-1.5 rounded-lg text-slate-600 hover:bg-slate-100 cursor-pointer"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              const ok = await askConfirm(`Hapus mata pelajaran "${m.namaMapel}"?`, {
                                title: 'Hapus Mata Pelajaran',
                                confirmLabel: 'Hapus',
                                danger: true,
                              });
                              if (!ok) return;
                              await apiFetch(`/api/mapel/${m.id}`, { method: 'DELETE' });
                              notify('Mata pelajaran berhasil dihapus.', 'ok');
                              onRefresh();
                            }}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-red-700 hover:bg-red-50 cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {/* Modal Mapel */}
      <Modal
        open={mapelModal}
        onClose={() => setMapelModal(false)}
        title={editingMapel ? 'Edit Mata Pelajaran' : 'Tambah Mata Pelajaran per Tingkat'}
        subtitle="Atur jumlah JP spesifik sesuai jenjang dan tingkat kelas."
      >
        <form onSubmit={saveMapel} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Kode Mapel</label>
              <input
                type="text"
                required
                value={mapelForm.kodeMapel}
                onChange={(e) => setMapelForm({ ...mapelForm, kodeMapel: e.target.value })}
                placeholder="Contoh: SMA10-MAT"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Kelompok</label>
              <select
                value={mapelForm.kelompok}
                onChange={(e) =>
                  setMapelForm({
                    ...mapelForm,
                    kelompok: e.target.value as 'Wajib' | 'Pilihan' | 'Keasramaan',
                  })
                }
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
              >
                <option value="Wajib">Wajib</option>
                <option value="Pilihan">Pilihan / Peminatan</option>
                <option value="Keasramaan">Keasramaan</option>
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1">Nama Mata Pelajaran *</label>
              <input
                type="text"
                required
                value={mapelForm.namaMapel}
                onChange={(e) => setMapelForm({ ...mapelForm, namaMapel: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Jenjang</label>
              <select
                value={mapelForm.jenjang}
                onChange={(e) => {
                  const j = e.target.value as Jenjang;
                  setMapelForm({ ...mapelForm, jenjang: j, tingkat: TINGKAT_BY_JENJANG[j][0] });
                }}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
              >
                <option value="SRD">SRD</option>
                <option value="SRMP">SRMP</option>
                <option value="SRMA">SRMA</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Tingkat Kelas</label>
              <select
                value={mapelForm.tingkat}
                onChange={(e) => setMapelForm({ ...mapelForm, tingkat: Number(e.target.value) })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
              >
                {TINGKAT_BY_JENJANG[mapelForm.jenjang].map((t) => (
                  <option key={t} value={t}>
                    Kelas {t}
                  </option>
                ))}
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Jumlah JP (Jam Pelajaran per Minggu) *
              </label>
              <input
                type="number"
                min={1}
                max={20}
                required
                value={mapelForm.jumlahJP}
                onChange={(e) => setMapelForm({ ...mapelForm, jumlahJP: Number(e.target.value) })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono tabular-nums"
              />
            </div>
          </div>
          {error && <div className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg p-3">{error}</div>}
          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
            <button type="button" onClick={() => setMapelModal(false)} className="px-4 py-2 text-xs border border-slate-300 rounded-lg cursor-pointer">
              Batal
            </button>
            <button type="submit" disabled={saving} className="px-5 py-2 text-xs font-semibold text-white bg-[#0B2545] rounded-lg cursor-pointer">
              {saving ? 'Menyimpan...' : 'Simpan'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Modal Jadwal */}
      <Modal
        open={jadwalModal}
        onClose={() => setJadwalModal(false)}
        title={editingJadwal ? 'Edit Jadwal Pelajaran' : 'Tambah Jadwal Pelajaran Kelas'}
        subtitle="Daftar mata pelajaran otomatis difilter sesuai jenjang dan tingkat kelas."
      >
        <form onSubmit={saveJadwal} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Hari</label>
              <select
                value={jadwalForm.hari}
                onChange={(e) => setJadwalForm({ ...jadwalForm, hari: e.target.value as Hari })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
              >
                {HARI_LIST.map((h) => (
                  <option key={h} value={h}>
                    {h}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Jam Ke</label>
              <input
                type="text"
                value={jadwalForm.jamKe}
                onChange={(e) => setJadwalForm({ ...jadwalForm, jamKe: e.target.value })}
                placeholder="Contoh: 1-2"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Waktu Mulai</label>
              <input
                type="time"
                value={jadwalForm.waktuMulai}
                onChange={(e) => setJadwalForm({ ...jadwalForm, waktuMulai: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Waktu Selesai</label>
              <input
                type="time"
                value={jadwalForm.waktuSelesai}
                onChange={(e) => setJadwalForm({ ...jadwalForm, waktuSelesai: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Kelas</label>
              <select
                value={jadwalForm.kelasId}
                onChange={(e) => {
                  const kl = kelasMap.get(e.target.value);
                  const firstMp = mapel.find((m) => kl && m.jenjang === kl.jenjang && m.tingkat === kl.tingkat);
                  setJadwalForm({
                    ...jadwalForm,
                    kelasId: e.target.value,
                    mapelId: firstMp?.id || jadwalForm.mapelId,
                    ruang: kl?.ruang || jadwalForm.ruang,
                  });
                }}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
              >
                {kelas.map((k) => (
                  <option key={k.id} value={k.id}>
                    {k.namaKelas} ({k.jenjang} Kls {k.tingkat})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Mata Pelajaran</label>
              <select
                value={jadwalForm.mapelId}
                onChange={(e) => setJadwalForm({ ...jadwalForm, mapelId: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
              >
                {(matchingMapelOptions.length > 0 ? matchingMapelOptions : mapel).map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.namaMapel} (Kls {m.tingkat} · {m.jumlahJP} JP)
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Guru Pengampu</label>
              <select
                value={jadwalForm.guruId}
                onChange={(e) => setJadwalForm({ ...jadwalForm, guruId: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
              >
                {guru.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.nama}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Ruang</label>
              <input
                type="text"
                value={jadwalForm.ruang}
                onChange={(e) => setJadwalForm({ ...jadwalForm, ruang: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
          </div>
          {error && <div className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg p-3">{error}</div>}
          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
            <button type="button" onClick={() => setJadwalModal(false)} className="px-4 py-2 text-xs border border-slate-300 rounded-lg cursor-pointer">
              Batal
            </button>
            <button type="submit" disabled={saving} className="px-5 py-2 text-xs font-semibold text-white bg-[#0B2545] rounded-lg cursor-pointer">
              {saving ? 'Menyimpan...' : 'Simpan Jadwal'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
