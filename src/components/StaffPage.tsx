import { useMemo, useState } from 'react';
import { Download, Edit3, Plus, Search, Trash2 } from 'lucide-react';
import { apiFetch } from '../api';
import type {
  Guru,
  Kelas,
  PhotoFraming,
  Siswa,
  Tendik,
  UserRole,
  WaliAsrama,
  WaliAsuh,
} from '../types';
import { downloadCsv } from '../utils/whatsapp';
import { AvatarFramed } from './AvatarFramed';
import { useDialog } from './ConfirmContext';
import { Modal } from './Modal';
import { PhotoZoomEditor } from './PhotoZoomEditor';
import { WhatsAppButton } from './WhatsAppButton';

type StaffKind = 'guru' | 'waliAsuh' | 'waliAsrama' | 'tendik';

interface StaffPageProps {
  kind: StaffKind;
  guru: Guru[];
  waliAsuh: WaliAsuh[];
  waliAsrama: WaliAsrama[];
  tendik: Tendik[];
  kelas: Kelas[];
  siswa: Siswa[];
  role: UserRole;
  onRefresh: () => void;
}

const META: Record<StaffKind, { title: string; desc: string; addLabel: string; csvName: string }> = {
  guru: {
    title: 'Data Guru',
    desc: 'Sinkron otomatis dengan jabatan Wali Kelas dan Jadwal Pelajaran.',
    addLabel: 'Tambah Guru',
    csvName: 'Data_Guru_SRT2.csv',
  },
  waliAsuh: {
    title: 'Data Wali Asuh',
    desc: 'Mendukung satu siswa memiliki lebih dari satu wali asuh; daftar siswa asuhan tersinkron otomatis.',
    addLabel: 'Tambah Wali Asuh',
    csvName: 'Data_Wali_Asuh_SRT2.csv',
  },
  waliAsrama: {
    title: 'Data Wali Asrama',
    desc: 'Mendukung satu siswa memiliki lebih dari satu wali asrama; daftar siswa asrama tersinkron otomatis.',
    addLabel: 'Tambah Wali Asrama',
    csvName: 'Data_Wali_Asrama_SRT2.csv',
  },
  tendik: {
    title: 'Data Tenaga Kependidikan',
    desc: 'Staf Tata Usaha, UKS/Kesehatan, Pustakawan, Laboran, dan Keamanan SRT 2 Kota Lhokseumawe.',
    addLabel: 'Tambah Tendik',
    csvName: 'Data_Tendik_SRT2.csv',
  },
};

export function StaffPage({
  kind,
  guru,
  waliAsuh,
  waliAsrama,
  tendik,
  kelas,
  siswa,
  role,
  onRefresh,
}: StaffPageProps) {
  const { askConfirm, notify } = useDialog();
  const canEdit = role === 'Admin' || role === 'Tendik';
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<Record<string, string | number>>({});
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const meta = META[kind];

  const items = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list =
      kind === 'guru'
        ? guru
        : kind === 'waliAsuh'
        ? waliAsuh
        : kind === 'waliAsrama'
        ? waliAsrama
        : tendik;
    if (!q) return list;
    return list.filter((it) => JSON.stringify(it).toLowerCase().includes(q));
  }, [kind, guru, waliAsuh, waliAsrama, tendik, search]);

  const openCreate = () => {
    setEditingId(null);
    setError('');
    setForm({
      nama: '',
      jenisKelamin: 'L',
      noHp: '',
      email: '',
      photoUrl: '',
      photoZoom: 1,
      photoOffsetX: 0,
      photoOffsetY: 0,
      ...(kind === 'guru'
        ? { nip: '', jenjang: 'SRMP', mapelUtama: '', alamat: '' }
        : kind === 'waliAsuh'
        ? { nipId: '', jenjangBinaan: 'SRMP', kelompokAsuh: '' }
        : kind === 'waliAsrama'
        ? { nipId: '', gedungAsrama: '', jenisAsrama: 'Putra' }
        : { nipId: '', jabatan: '', unitKerja: '' }),
    });
    setModalOpen(true);
  };

  const openEdit = (item: unknown) => {
    const rec = item as Record<string, string | number | undefined>;
    setEditingId(String(rec.id));
    setError('');
    setForm({
      ...rec,
      photoUrl: rec.photoUrl || '',
      photoZoom: rec.photoZoom || 1,
      photoOffsetX: rec.photoOffsetX || 0,
      photoOffsetY: rec.photoOffsetY || 0,
    });
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!String(form.nama || '').trim()) {
      setError('Nama lengkap wajib diisi.');
      return;
    }
    setSaving(true);
    try {
      if (editingId) {
        await apiFetch(`/api/${kind}/${editingId}`, {
          method: 'PUT',
          body: JSON.stringify(form),
        });
      } else {
        await apiFetch(`/api/${kind}`, {
          method: 'POST',
          body: JSON.stringify(form),
        });
      }
      setModalOpen(false);
      onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string, nama: string) => {
    const ok = await askConfirm(`Hapus data "${nama}"?`, {
      title: 'Hapus Data',
      confirmLabel: 'Hapus',
      danger: true,
    });
    if (!ok) return;
    try {
      await apiFetch(`/api/${kind}/${id}`, { method: 'DELETE' });
      notify(`Data "${nama}" berhasil dihapus.`, 'ok');
      onRefresh();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Gagal menghapus.', 'err');
    }
  };

  const handleExport = () => {
    const rows = items.map((it) => {
      const r = it as unknown as Record<string, string>;
      return [r.nip || r.nipId || '', r.nama, r.jenisKelamin, r.noHp, r.email || ''];
    });
    downloadCsv(meta.csvName, ['NIP/ID', 'Nama', 'JK', 'No HP', 'Email'], rows);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900 tracking-tight">
            {meta.title}
          </h1>
          <p className="text-sm text-slate-600 mt-1">{meta.desc}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExport}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-white border border-slate-300 text-slate-700 rounded-lg hover:bg-slate-50 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Unduh CSV
          </button>
          {canEdit && (
            <button
              type="button"
              onClick={openCreate}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-[#0B2545] hover:bg-[#10325C] text-white rounded-lg cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              {meta.addLabel}
            </button>
          )}
        </div>
      </div>

      <div className="relative max-w-md">
        <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Cari nama, NIP/ID, jabatan, atau nomor HP..."
          className="w-full pl-9 pr-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#0B2545]"
        />
      </div>

      {/* Responsive Card Grid (1 level depth, clean hairline borders) */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {items.map((raw) => {
          const it = raw as unknown as Record<string, string | number | undefined>;
          const id = String(it.id);
          const nama = String(it.nama);
          const waliKelasList =
            kind === 'guru' ? kelas.filter((k) => k.waliKelasId === id).map((k) => k.namaKelas) : [];
          const siswaAsuhan =
            kind === 'waliAsuh'
              ? siswa.filter((s) => s.waliAsuhIds.includes(id))
              : kind === 'waliAsrama'
              ? siswa.filter((s) => s.waliAsramaIds.includes(id))
              : [];

          return (
            <div
              key={id}
              className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-4"
            >
              <div className="space-y-3">
                <div className="flex items-start gap-3.5">
                  <AvatarFramed
                    name={nama}
                    photoUrl={String(it.photoUrl || '')}
                    photoZoom={Number(it.photoZoom || 1)}
                    photoOffsetX={Number(it.photoOffsetX || 0)}
                    photoOffsetY={Number(it.photoOffsetY || 0)}
                    size="lg"
                  />
                  <div className="min-w-0 flex-1">
                    <h3 className="font-display font-bold text-slate-900 text-[15px] leading-snug">
                      {nama}
                    </h3>
                    <p className="text-xs font-mono text-slate-500 mt-0.5 tabular-nums">
                      {String(it.nip || it.nipId || '-')}
                    </p>
                    <p className="text-xs text-slate-600 mt-1">
                      {kind === 'guru' && `${it.mapelUtama || '-'} · ${it.jenjang || '-'}`}
                      {kind === 'waliAsuh' && `${it.kelompokAsuh || '-'} · ${it.jenjangBinaan || '-'}`}
                      {kind === 'waliAsrama' && `${it.gedungAsrama || '-'} · ${it.jenisAsrama || '-'}`}
                      {kind === 'tendik' && `${it.jabatan || '-'} · ${it.unitKerja || '-'}`}
                    </p>
                  </div>
                </div>

                {kind === 'guru' && (
                  <p className="text-xs text-slate-600 border-t border-slate-100 pt-2.5">
                    Wali Kelas:{' '}
                    <span className="font-medium text-slate-900">
                      {waliKelasList.length > 0 ? waliKelasList.join(', ') : 'Bukan wali kelas'}
                    </span>
                  </p>
                )}

                {(kind === 'waliAsuh' || kind === 'waliAsrama') && (
                  <div className="text-xs text-slate-600 border-t border-slate-100 pt-2.5 space-y-1">
                    <p className="font-medium text-slate-800 tabular-nums">
                      {siswaAsuhan.length} siswa binaan tersinkron
                    </p>
                    <p className="text-slate-500 line-clamp-2">
                      {siswaAsuhan.length > 0
                        ? siswaAsuhan.map((s) => s.nama).join(', ')
                        : 'Belum ada siswa terhubung.'}
                    </p>
                  </div>
                )}
              </div>

              <div className="flex items-center justify-between gap-2 pt-3 border-t border-slate-100">
                <WhatsAppButton
                  phone={String(it.noHp || '')}
                  message={`Assalamu'alaikum ${nama}, pesan dari admin SRT 2 Kota Lhokseumawe.`}
                  compact
                />
                {canEdit && (
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => openEdit(raw)}
                      className="p-1.5 rounded-lg text-slate-600 hover:text-slate-900 hover:bg-slate-100 cursor-pointer"
                      title="Edit"
                    >
                      <Edit3 className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(id, nama)}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-red-700 hover:bg-red-50 cursor-pointer"
                      title="Hapus"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {items.length === 0 && (
        <div className="bg-white border border-slate-200 rounded-xl py-12 text-center text-sm text-slate-500">
          Belum ada data yang sesuai pencarian.
        </div>
      )}

      {/* Modal Form */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingId ? `Edit ${meta.title}` : meta.addLabel}
        subtitle="Sesuaikan zoom in/out dan posisi foto profil serta nomor WhatsApp aktif."
      >
        <form onSubmit={handleSave} className="space-y-4">
          <PhotoZoomEditor
            name={String(form.nama || '')}
            photoUrl={String(form.photoUrl || '')}
            photoZoom={Number(form.photoZoom || 1)}
            photoOffsetX={Number(form.photoOffsetX || 0)}
            photoOffsetY={Number(form.photoOffsetY || 0)}
            onChange={(f: Required<PhotoFraming>) => setForm((prev) => ({ ...prev, ...f }))}
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                {kind === 'guru' ? 'NIP' : 'NIP / ID'}
              </label>
              <input
                type="text"
                value={String(kind === 'guru' ? form.nip || '' : form.nipId || '')}
                onChange={(e) =>
                  setForm({ ...form, [kind === 'guru' ? 'nip' : 'nipId']: e.target.value })
                }
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Jenis Kelamin</label>
              <select
                value={String(form.jenisKelamin || 'L')}
                onChange={(e) => setForm({ ...form, jenisKelamin: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
              >
                <option value="L">Laki-laki</option>
                <option value="P">Perempuan</option>
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1">Nama Lengkap *</label>
              <input
                type="text"
                required
                value={String(form.nama || '')}
                onChange={(e) => setForm({ ...form, nama: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>

            {kind === 'guru' && (
              <>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Jenjang Utama</label>
                  <select
                    value={String(form.jenjang || 'SRMP')}
                    onChange={(e) => setForm({ ...form, jenjang: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                  >
                    <option value="SRD">SRD</option>
                    <option value="SRMP">SRMP</option>
                    <option value="SRMA">SRMA</option>
                    <option value="Semua">Semua Jenjang</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Mata Pelajaran Utama</label>
                  <input
                    type="text"
                    value={String(form.mapelUtama || '')}
                    onChange={(e) => setForm({ ...form, mapelUtama: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
              </>
            )}

            {kind === 'waliAsuh' && (
              <>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Jenjang Binaan</label>
                  <select
                    value={String(form.jenjangBinaan || 'SRMP')}
                    onChange={(e) => setForm({ ...form, jenjangBinaan: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                  >
                    <option value="SRD">SRD</option>
                    <option value="SRMP">SRMP</option>
                    <option value="SRMA">SRMA</option>
                    <option value="Semua">Semua Jenjang</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Kelompok Asuh</label>
                  <input
                    type="text"
                    value={String(form.kelompokAsuh || '')}
                    onChange={(e) => setForm({ ...form, kelompokAsuh: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
              </>
            )}

            {kind === 'waliAsrama' && (
              <>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Jenis Asrama</label>
                  <select
                    value={String(form.jenisAsrama || 'Putra')}
                    onChange={(e) => setForm({ ...form, jenisAsrama: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                  >
                    <option value="Putra">Putra</option>
                    <option value="Putri">Putri</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Gedung Asrama</label>
                  <input
                    type="text"
                    value={String(form.gedungAsrama || '')}
                    onChange={(e) => setForm({ ...form, gedungAsrama: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
              </>
            )}

            {kind === 'tendik' && (
              <>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Jabatan</label>
                  <input
                    type="text"
                    value={String(form.jabatan || '')}
                    onChange={(e) => setForm({ ...form, jabatan: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Unit Kerja</label>
                  <input
                    type="text"
                    value={String(form.unitKerja || '')}
                    onChange={(e) => setForm({ ...form, unitKerja: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
              </>
            )}

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">No. HP (WhatsApp)</label>
              <input
                type="text"
                value={String(form.noHp || '')}
                onChange={(e) => setForm({ ...form, noHp: e.target.value })}
                placeholder="08xxxxxxxxxx"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Email</label>
              <input
                type="email"
                value={String(form.email || '')}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
          </div>

          {error && <div className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg p-3">{error}</div>}

          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 text-xs font-semibold text-white bg-[#0B2545] hover:bg-[#10325C] rounded-lg disabled:opacity-60 cursor-pointer"
            >
              {saving ? 'Menyimpan...' : 'Simpan'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
