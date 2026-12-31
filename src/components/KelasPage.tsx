import { useMemo, useState } from 'react';
import { Edit3, Plus, Trash2, Users } from 'lucide-react';
import { apiFetch } from '../api';
import {
  TINGKAT_BY_JENJANG,
  type Guru,
  type Jenjang,
  type Kelas,
  type Siswa,
  type UserRole,
} from '../types';
import { AvatarFramed } from './AvatarFramed';
import { useDialog } from './ConfirmContext';
import { Modal } from './Modal';
import { WhatsAppButton } from './WhatsAppButton';

interface KelasPageProps {
  kelas: Kelas[];
  guru: Guru[];
  siswa: Siswa[];
  role: UserRole;
  onRefresh: () => void;
}

export function KelasPage({ kelas, guru, siswa, role, onRefresh }: KelasPageProps) {
  const { askConfirm, notify } = useDialog();
  const canEdit = role === 'Admin' || role === 'Tendik';
  const [jenjangFilter, setJenjangFilter] = useState<'Semua' | Jenjang>('Semua');
  const [modalOpen, setModalOpen] = useState(false);
  const [rosterKelas, setRosterKelas] = useState<Kelas | null>(null);
  const [editing, setEditing] = useState<Kelas | null>(null);
  const [form, setForm] = useState({
    namaKelas: '',
    jenjang: 'SRD' as Jenjang,
    tingkat: 1,
    ruang: '',
    waliKelasId: '',
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const guruMap = useMemo(() => new Map(guru.map((g) => [g.id, g])), [guru]);

  const filtered = useMemo(
    () =>
      kelas
        .filter((k) => jenjangFilter === 'Semua' || k.jenjang === jenjangFilter)
        .sort((a, b) => a.tingkat - b.tingkat || a.namaKelas.localeCompare(b.namaKelas)),
    [kelas, jenjangFilter]
  );

  const openCreate = () => {
    setEditing(null);
    setForm({ namaKelas: '', jenjang: 'SRD', tingkat: 1, ruang: '', waliKelasId: guru[0]?.id || '' });
    setError('');
    setModalOpen(true);
  };

  const openEdit = (k: Kelas) => {
    setEditing(k);
    setForm({
      namaKelas: k.namaKelas,
      jenjang: k.jenjang,
      tingkat: k.tingkat,
      ruang: k.ruang,
      waliKelasId: k.waliKelasId,
    });
    setError('');
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!form.namaKelas.trim()) {
      setError('Nama kelas wajib diisi.');
      return;
    }
    setSaving(true);
    try {
      if (editing) {
        await apiFetch(`/api/kelas/${editing.id}`, {
          method: 'PUT',
          body: JSON.stringify(form),
        });
      } else {
        await apiFetch('/api/kelas', {
          method: 'POST',
          body: JSON.stringify(form),
        });
      }
      setModalOpen(false);
      onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan kelas.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (k: Kelas) => {
    const ok = await askConfirm(`Hapus kelas "${k.namaKelas}"?`, {
      title: 'Hapus Kelas',
      confirmLabel: 'Hapus',
      danger: true,
    });
    if (!ok) return;
    try {
      await apiFetch(`/api/kelas/${k.id}`, { method: 'DELETE' });
      notify(`Kelas "${k.namaKelas}" berhasil dihapus.`, 'ok');
      onRefresh();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Gagal menghapus.', 'err');
    }
  };

  const rosterSiswa = rosterKelas ? siswa.filter((s) => s.kelasId === rosterKelas.id) : [];

  return (
    <div className="space-y-5">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900 tracking-tight">
            Manajemen Kelas
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Tersinkronisasi otomatis dengan data siswa dan guru wali kelas untuk jenjang SRD, SRMP, dan SRMA.
          </p>
        </div>
        {canEdit && (
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-[#0B2545] hover:bg-[#10325C] text-white rounded-lg cursor-pointer self-start md:self-auto"
          >
            <Plus className="w-4 h-4" />
            Tambah Kelas
          </button>
        )}
      </div>

      <div className="inline-flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg">
        {(['Semua', 'SRD', 'SRMP', 'SRMA'] as const).map((j) => (
          <button
            key={j}
            type="button"
            onClick={() => setJenjangFilter(j)}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
              jenjangFilter === j
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {j}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {filtered.map((k) => {
          const wali = guruMap.get(k.waliKelasId);
          const anggota = siswa.filter((s) => s.kelasId === k.id);
          const putra = anggota.filter((s) => s.jenisKelamin === 'L').length;
          const putri = anggota.filter((s) => s.jenisKelamin === 'P').length;
          return (
            <div
              key={k.id}
              className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-4"
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-xs text-slate-500">
                      {k.jenjang} · Tingkat {k.tingkat} · Ruang {k.ruang || '-'}
                    </p>
                    <h3 className="font-display text-lg font-bold text-slate-900 mt-0.5">
                      {k.namaKelas}
                    </h3>
                  </div>
                  {canEdit && (
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => openEdit(k)}
                        className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 cursor-pointer"
                        title="Edit kelas"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(k)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-red-700 hover:bg-red-50 cursor-pointer"
                        title="Hapus kelas"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  )}
                </div>

                {/* Wali Kelas */}
                <div className="pt-3 border-t border-slate-100">
                  <p className="text-[11px] font-medium text-slate-500 mb-2">Wali Kelas</p>
                  {wali ? (
                    <div className="flex items-center gap-3">
                      <AvatarFramed
                        name={wali.nama}
                        photoUrl={wali.photoUrl}
                        photoZoom={wali.photoZoom}
                        photoOffsetX={wali.photoOffsetX}
                        photoOffsetY={wali.photoOffsetY}
                        size="sm"
                      />
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-slate-900 truncate">{wali.nama}</p>
                        <WhatsAppButton
                          phone={wali.noHp}
                          message={`Assalamu'alaikum ${wali.nama}, koordinasi kelas ${k.namaKelas} SRT 2 Kota Lhokseumawe.`}
                          compact
                        />
                      </div>
                    </div>
                  ) : (
                    <p className="text-xs text-slate-400">Belum ditetapkan</p>
                  )}
                </div>
              </div>

              <div className="flex items-center justify-between pt-3 border-t border-slate-100">
                <p className="text-xs text-slate-600 tabular-nums">
                  <span className="font-semibold text-slate-900">{anggota.length}</span> siswa · {putra} L / {putri} P
                </p>
                <button
                  type="button"
                  onClick={() => setRosterKelas(k)}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0B2545] hover:text-[#C99A2E] hover:underline cursor-pointer"
                >
                  <Users className="w-3.5 h-3.5" />
                  Lihat Siswa
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Roster Modal */}
      <Modal
        open={Boolean(rosterKelas)}
        onClose={() => setRosterKelas(null)}
        title={`Daftar Siswa — ${rosterKelas?.namaKelas || ''}`}
        subtitle={`Wali Kelas: ${rosterKelas ? guruMap.get(rosterKelas.waliKelasId)?.nama || 'Belum ada' : ''}`}
      >
        <div className="space-y-2">
          {rosterSiswa.map((s, idx) => (
            <div
              key={s.id}
              className="flex items-center justify-between gap-3 py-2.5 border-b border-slate-100 last:border-b-0"
            >
              <div className="flex items-center gap-3 min-w-0">
                <span className="text-xs font-mono text-slate-400 w-5 tabular-nums">{idx + 1}.</span>
                <AvatarFramed
                  name={s.nama}
                  photoUrl={s.photoUrl}
                  photoZoom={s.photoZoom}
                  photoOffsetX={s.photoOffsetX}
                  photoOffsetY={s.photoOffsetY}
                  size="sm"
                />
                <div className="min-w-0">
                  <p className="text-sm font-medium text-slate-900 truncate">{s.nama}</p>
                  <p className="text-xs text-slate-500 font-mono tabular-nums">
                    {s.nis} · {s.jenisKelamin === 'P' ? 'Perempuan' : 'Laki-laki'} · {s.kamarAsrama}
                  </p>
                </div>
              </div>
              <WhatsAppButton phone={s.noHpOrtu} label="WA Ortu" compact />
            </div>
          ))}
          {rosterSiswa.length === 0 && (
            <p className="text-sm text-slate-500 py-8 text-center">
              Belum ada siswa yang ditempatkan di kelas ini.
            </p>
          )}
        </div>
      </Modal>

      {/* Form Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Kelas' : 'Tambah Kelas Baru'}
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Jenjang</label>
              <select
                value={form.jenjang}
                onChange={(e) => {
                  const j = e.target.value as Jenjang;
                  setForm({ ...form, jenjang: j, tingkat: TINGKAT_BY_JENJANG[j][0] });
                }}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
              >
                <option value="SRD">SRD (Kelas 1–6)</option>
                <option value="SRMP">SRMP (Kelas 7–9)</option>
                <option value="SRMA">SRMA (Kelas 10–12)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Tingkat Kelas</label>
              <select
                value={form.tingkat}
                onChange={(e) => setForm({ ...form, tingkat: Number(e.target.value) })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
              >
                {TINGKAT_BY_JENJANG[form.jenjang].map((t) => (
                  <option key={t} value={t}>
                    Kelas {t}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Nama Kelas *</label>
              <input
                type="text"
                required
                value={form.namaKelas}
                onChange={(e) => setForm({ ...form, namaKelas: e.target.value })}
                placeholder="Contoh: SRMP 7B"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Ruang Kelas</label>
              <input
                type="text"
                value={form.ruang}
                onChange={(e) => setForm({ ...form, ruang: e.target.value })}
                placeholder="Contoh: R.203"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1">Guru Wali Kelas</label>
              <select
                value={form.waliKelasId}
                onChange={(e) => setForm({ ...form, waliKelasId: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
              >
                <option value="">-- Belum Ditentukan --</option>
                {guru.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.nama} ({g.jenjang})
                  </option>
                ))}
              </select>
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
              className="px-5 py-2 text-xs font-semibold text-white bg-[#0B2545] hover:bg-[#10325C] rounded-lg cursor-pointer"
            >
              {saving ? 'Menyimpan...' : 'Simpan Kelas'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
