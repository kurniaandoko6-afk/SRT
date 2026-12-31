import { useMemo, useState } from 'react';
import { Download, Edit3, Plus, QrCode, Search, Trash2 } from 'lucide-react';
import { apiFetch } from '../api';
import type {
  Jenjang,
  Kelas,
  PhotoFraming,
  Siswa,
  UserRole,
  WaliAsrama,
  WaliAsuh,
} from '../types';
import { downloadCsv } from '../utils/whatsapp';
import { AvatarFramed } from './AvatarFramed';
import { useDialog } from './ConfirmContext';
import { Modal } from './Modal';
import { PhotoZoomEditor } from './PhotoZoomEditor';
import { QrCardModal } from './QrCardModal';
import { WhatsAppButton } from './WhatsAppButton';

interface SiswaPageProps {
  siswa: Siswa[];
  kelas: Kelas[];
  waliAsuh: WaliAsuh[];
  waliAsrama: WaliAsrama[];
  role: UserRole;
  schoolName: string;
  onRefresh: () => void;
}

const EMPTY_FORM: Omit<Siswa, 'id' | 'qrCode'> & { qrCode?: string } = {
  nis: '',
  nisn: '',
  nama: '',
  jenisKelamin: 'L',
  jenjang: 'SRD',
  kelasId: '',
  noHp: '',
  noHpOrtu: '',
  namaOrtu: '',
  alamat: '',
  kamarAsrama: '',
  waliAsuhIds: [],
  waliAsramaIds: [],
  photoUrl: '',
  photoZoom: 1,
  photoOffsetX: 0,
  photoOffsetY: 0,
};

export function SiswaPage({
  siswa,
  kelas,
  waliAsuh,
  waliAsrama,
  role,
  schoolName,
  onRefresh,
}: SiswaPageProps) {
  const { askConfirm, notify } = useDialog();
  const canEdit = role === 'Admin' || role === 'Tendik';
  const [jenjangFilter, setJenjangFilter] = useState<'Semua' | Jenjang>('Semua');
  const [kelasFilter, setKelasFilter] = useState('Semua');
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Siswa | null>(null);
  const [form, setForm] = useState<typeof EMPTY_FORM>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [qrStudent, setQrStudent] = useState<Siswa | null>(null);

  const kelasMap = useMemo(() => new Map(kelas.map((k) => [k.id, k])), [kelas]);
  const waliAsuhMap = useMemo(() => new Map(waliAsuh.map((w) => [w.id, w])), [waliAsuh]);
  const waliAsramaMap = useMemo(() => new Map(waliAsrama.map((w) => [w.id, w])), [waliAsrama]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return siswa.filter((s) => {
      if (jenjangFilter !== 'Semua' && s.jenjang !== jenjangFilter) return false;
      if (kelasFilter !== 'Semua' && s.kelasId !== kelasFilter) return false;
      if (!q) return true;
      return (
        s.nama.toLowerCase().includes(q) ||
        s.nis.toLowerCase().includes(q) ||
        s.nisn.toLowerCase().includes(q) ||
        s.kamarAsrama.toLowerCase().includes(q)
      );
    });
  }, [siswa, jenjangFilter, kelasFilter, search]);

  const kelasByJenjang = useMemo(
    () => kelas.filter((k) => k.jenjang === form.jenjang),
    [kelas, form.jenjang]
  );

  const openCreate = () => {
    setEditing(null);
    const defaultKelas = kelas.find((k) => k.jenjang === 'SRD')?.id || '';
    setForm({ ...EMPTY_FORM, kelasId: defaultKelas });
    setError('');
    setModalOpen(true);
  };

  const openEdit = (s: Siswa) => {
    setEditing(s);
    setForm({
      nis: s.nis,
      nisn: s.nisn,
      nama: s.nama,
      jenisKelamin: s.jenisKelamin,
      jenjang: s.jenjang,
      kelasId: s.kelasId,
      noHp: s.noHp,
      noHpOrtu: s.noHpOrtu,
      namaOrtu: s.namaOrtu,
      alamat: s.alamat,
      kamarAsrama: s.kamarAsrama,
      waliAsuhIds: [...(s.waliAsuhIds || [])],
      waliAsramaIds: [...(s.waliAsramaIds || [])],
      photoUrl: s.photoUrl || '',
      photoZoom: s.photoZoom || 1,
      photoOffsetX: s.photoOffsetX || 0,
      photoOffsetY: s.photoOffsetY || 0,
      qrCode: s.qrCode,
    });
    setError('');
    setModalOpen(true);
  };

  const toggleMulti = (field: 'waliAsuhIds' | 'waliAsramaIds', id: string) => {
    setForm((prev) => {
      const exists = prev[field].includes(id);
      return {
        ...prev,
        [field]: exists ? prev[field].filter((x) => x !== id) : [...prev[field], id],
      };
    });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!form.nama.trim() || !form.nis.trim()) {
      setError('Nama lengkap dan NIS wajib diisi.');
      return;
    }
    setSaving(true);
    try {
      if (editing) {
        await apiFetch(`/api/siswa/${editing.id}`, {
          method: 'PUT',
          body: JSON.stringify(form),
        });
      } else {
        await apiFetch('/api/siswa', {
          method: 'POST',
          body: JSON.stringify(form),
        });
      }
      setModalOpen(false);
      onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan data siswa.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (s: Siswa) => {
    const ok = await askConfirm(`Hapus data siswa "${s.nama}"?`, {
      title: 'Hapus Siswa',
      confirmLabel: 'Hapus',
      danger: true,
    });
    if (!ok) return;
    try {
      await apiFetch(`/api/siswa/${s.id}`, { method: 'DELETE' });
      notify(`Data siswa "${s.nama}" dihapus.`, 'ok');
      onRefresh();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Gagal menghapus.', 'err');
    }
  };

  const handleExport = () => {
    downloadCsv(
      'Data_Siswa_SRT2.csv',
      ['NIS', 'NISN', 'Nama', 'JK', 'Jenjang', 'Kelas', 'Kamar', 'No HP', 'No HP Ortu', 'Nama Ortu', 'Wali Asuh', 'Wali Asrama', 'Kode QR'],
      filtered.map((s) => [
        s.nis,
        s.nisn,
        s.nama,
        s.jenisKelamin,
        s.jenjang,
        kelasMap.get(s.kelasId)?.namaKelas || '-',
        s.kamarAsrama,
        s.noHp,
        s.noHpOrtu,
        s.namaOrtu,
        s.waliAsuhIds.map((id) => waliAsuhMap.get(id)?.nama).filter(Boolean).join('; '),
        s.waliAsramaIds.map((id) => waliAsramaMap.get(id)?.nama).filter(Boolean).join('; '),
        s.qrCode,
      ])
    );
  };

  return (
    <div className="space-y-5">
      {/* Header & Controls */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900 tracking-tight">
            Data Siswa
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Terintegrasi dengan kelas, kode QR, WhatsApp orang tua, serta penugasan lebih dari satu wali asuh & wali asrama.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExport}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-white border border-slate-300 text-slate-700 rounded-lg hover:bg-slate-50 cursor-pointer whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            Unduh CSV
          </button>
          {canEdit && (
            <button
              type="button"
              onClick={openCreate}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-[#0B2545] hover:bg-[#10325C] text-white rounded-lg cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              Tambah Siswa
            </button>
          )}
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col lg:flex-row items-stretch lg:items-center gap-3">
        <div className="inline-flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg self-start">
          {(['Semua', 'SRD', 'SRMP', 'SRMA'] as const).map((j) => (
            <button
              key={j}
              type="button"
              onClick={() => {
                setJenjangFilter(j);
                setKelasFilter('Semua');
              }}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                jenjangFilter === j
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {j}
            </button>
          ))}
        </div>

        <select
          value={kelasFilter}
          onChange={(e) => setKelasFilter(e.target.value)}
          className="px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0B2545]/20 focus:border-[#0B2545]"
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

        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari nama, NIS, NISN, atau kamar..."
            className="w-full pl-9 pr-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0B2545]/20 focus:border-[#0B2545]"
          />
        </div>
      </div>

      {/* Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[12px] font-semibold text-slate-600">
                <th className="py-3 px-4 whitespace-nowrap">Siswa</th>
                <th className="py-3 px-4 whitespace-nowrap">Jenjang & Kelas</th>
                <th className="py-3 px-4 whitespace-nowrap">Asrama</th>
                <th className="py-3 px-4 whitespace-nowrap">Wali Asuh (Multi)</th>
                <th className="py-3 px-4 whitespace-nowrap">Wali Asrama (Multi)</th>
                <th className="py-3 px-4 whitespace-nowrap">WhatsApp Ortu</th>
                <th className="py-3 px-4 whitespace-nowrap text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-[13px]">
              {filtered.map((s) => {
                const k = kelasMap.get(s.kelasId);
                const waNames = s.waliAsuhIds.map((id) => waliAsuhMap.get(id)?.nama).filter(Boolean);
                const wmNames = s.waliAsramaIds.map((id) => waliAsramaMap.get(id)?.nama).filter(Boolean);
                return (
                  <tr key={s.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-3 min-w-[210px]">
                        <AvatarFramed
                          name={s.nama}
                          photoUrl={s.photoUrl}
                          photoZoom={s.photoZoom}
                          photoOffsetX={s.photoOffsetX}
                          photoOffsetY={s.photoOffsetY}
                          size="sm"
                        />
                        <div>
                          <p className="font-medium text-slate-900 leading-snug">{s.nama}</p>
                          <p className="text-[11px] text-slate-500 font-mono tabular-nums">
                            {s.nis} · {s.jenisKelamin === 'P' ? 'Perempuan' : 'Laki-laki'}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <p className="font-medium text-slate-800">{k?.namaKelas || '-'}</p>
                      <p className="text-[11px] text-slate-500">{s.jenjang}</p>
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap text-slate-700">
                      {s.kamarAsrama || '-'}
                    </td>
                    <td className="py-3 px-4 min-w-[170px]">
                      {waNames.length > 0 ? (
                        <div className="text-xs text-slate-700 leading-relaxed">
                          {waNames.join(', ')}
                        </div>
                      ) : (
                        <span className="text-xs text-slate-400">Belum ditetapkan</span>
                      )}
                    </td>
                    <td className="py-3 px-4 min-w-[170px]">
                      {wmNames.length > 0 ? (
                        <div className="text-xs text-slate-700 leading-relaxed">
                          {wmNames.join(', ')}
                        </div>
                      ) : (
                        <span className="text-xs text-slate-400">Belum ditetapkan</span>
                      )}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <div>
                        <WhatsAppButton
                          phone={s.noHpOrtu}
                          message={`Assalamu'alaikum ${s.namaOrtu}, informasi dari SRT 2 Kota Lhokseumawe terkait ananda ${s.nama} (${k?.namaKelas || s.jenjang}).`}
                          compact
                        />
                        <p className="text-[11px] text-slate-500 mt-0.5">{s.namaOrtu || '-'}</p>
                      </div>
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => setQrStudent(s)}
                          className="p-1.5 rounded-lg text-slate-600 hover:text-[#0B2545] hover:bg-emerald-50 cursor-pointer"
                          title="Lihat Kartu QR"
                        >
                          <QrCode className="w-4 h-4" />
                        </button>
                        {canEdit && (
                          <>
                            <button
                              type="button"
                              onClick={() => openEdit(s)}
                              className="p-1.5 rounded-lg text-slate-600 hover:text-slate-900 hover:bg-slate-100 cursor-pointer"
                              title="Edit siswa"
                            >
                              <Edit3 className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDelete(s)}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-red-700 hover:bg-red-50 cursor-pointer"
                              title="Hapus siswa"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-sm text-slate-500">
                    Tidak ada data siswa yang sesuai filter.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <div className="px-4 py-2.5 bg-slate-50 border-t border-slate-200 text-xs text-slate-500 tabular-nums">
          Menampilkan {filtered.length} dari {siswa.length} siswa
        </div>
      </div>

      {/* Add / Edit Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Data Siswa' : 'Tambah Siswa Baru'}
        subtitle="Atur profil, zoom foto, serta pilih lebih dari satu wali asuh dan wali asrama jika diperlukan."
      >
        <form onSubmit={handleSave} className="space-y-4">
          <PhotoZoomEditor
            name={form.nama}
            photoUrl={form.photoUrl}
            photoZoom={form.photoZoom}
            photoOffsetX={form.photoOffsetX}
            photoOffsetY={form.photoOffsetY}
            onChange={(f: Required<PhotoFraming>) => setForm((prev) => ({ ...prev, ...f }))}
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">NIS *</label>
              <input
                type="text"
                required
                value={form.nis}
                onChange={(e) => setForm({ ...form, nis: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-[#0B2545]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">NISN</label>
              <input
                type="text"
                value={form.nisn}
                onChange={(e) => setForm({ ...form, nisn: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-[#0B2545]"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1">Nama Lengkap *</label>
              <input
                type="text"
                required
                value={form.nama}
                onChange={(e) => setForm({ ...form, nama: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-[#0B2545]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Jenis Kelamin</label>
              <select
                value={form.jenisKelamin}
                onChange={(e) => setForm({ ...form, jenisKelamin: e.target.value as 'L' | 'P' })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
              >
                <option value="L">Laki-laki</option>
                <option value="P">Perempuan</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Jenjang</label>
              <select
                value={form.jenjang}
                onChange={(e) => {
                  const j = e.target.value as Jenjang;
                  const first = kelas.find((k) => k.jenjang === j)?.id || '';
                  setForm({ ...form, jenjang: j, kelasId: first });
                }}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
              >
                <option value="SRD">SRD (Sekolah Rakyat Dasar)</option>
                <option value="SRMP">SRMP (Menengah Pertama)</option>
                <option value="SRMA">SRMA (Menengah Atas)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Kelas</label>
              <select
                value={form.kelasId}
                onChange={(e) => setForm({ ...form, kelasId: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
              >
                <option value="">-- Pilih Kelas --</option>
                {kelasByJenjang.map((k) => (
                  <option key={k.id} value={k.id}>
                    {k.namaKelas}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Kamar Asrama</label>
              <input
                type="text"
                value={form.kamarAsrama}
                onChange={(e) => setForm({ ...form, kamarAsrama: e.target.value })}
                placeholder="Contoh: Putra A-101"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-[#0B2545]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Nama Orang Tua / Wali</label>
              <input
                type="text"
                value={form.namaOrtu}
                onChange={(e) => setForm({ ...form, namaOrtu: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-[#0B2545]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">No. HP Orang Tua (WhatsApp)</label>
              <input
                type="text"
                value={form.noHpOrtu}
                onChange={(e) => setForm({ ...form, noHpOrtu: e.target.value })}
                placeholder="08xxxxxxxxxx"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-[#0B2545]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">No. HP Siswa (Opsional)</label>
              <input
                type="text"
                value={form.noHp}
                onChange={(e) => setForm({ ...form, noHp: e.target.value })}
                placeholder="08xxxxxxxxxx"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-[#0B2545]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Alamat</label>
              <input
                type="text"
                value={form.alamat}
                onChange={(e) => setForm({ ...form, alamat: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-[#0B2545]"
              />
            </div>
          </div>

          {/* Multi Wali Asuh & Multi Wali Asrama */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-100">
            <div>
              <p className="text-xs font-semibold text-slate-800 mb-2">
                Wali Asuh (Boleh lebih dari satu)
              </p>
              <div className="space-y-1.5 max-h-36 overflow-y-auto border border-slate-200 rounded-lg p-2.5 bg-slate-50/50">
                {waliAsuh.map((w) => (
                  <label key={w.id} className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={form.waliAsuhIds.includes(w.id)}
                      onChange={() => toggleMulti('waliAsuhIds', w.id)}
                      className="accent-[#0B2545]"
                    />
                    <span>
                      {w.nama} <span className="text-slate-400">({w.jenjangBinaan})</span>
                    </span>
                  </label>
                ))}
              </div>
            </div>

            <div>
              <p className="text-xs font-semibold text-slate-800 mb-2">
                Wali Asrama (Boleh lebih dari satu)
              </p>
              <div className="space-y-1.5 max-h-36 overflow-y-auto border border-slate-200 rounded-lg p-2.5 bg-slate-50/50">
                {waliAsrama.map((w) => (
                  <label key={w.id} className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={form.waliAsramaIds.includes(w.id)}
                      onChange={() => toggleMulti('waliAsramaIds', w.id)}
                      className="accent-[#0B2545]"
                    />
                    <span>
                      {w.nama} <span className="text-slate-400">({w.jenisAsrama})</span>
                    </span>
                  </label>
                ))}
              </div>
            </div>
          </div>

          {error && <div className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg p-3">{error}</div>}

          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 text-xs font-semibold text-white bg-[#0B2545] hover:bg-[#10325C] rounded-lg disabled:opacity-60 cursor-pointer"
            >
              {saving ? 'Menyimpan...' : 'Simpan Data Siswa'}
            </button>
          </div>
        </form>
      </Modal>

      <QrCardModal
        siswa={qrStudent}
        kelas={qrStudent ? kelasMap.get(qrStudent.kelasId) : undefined}
        schoolName={schoolName}
        onClose={() => setQrStudent(null)}
      />
    </div>
  );
}
