import { useMemo, useState } from 'react';
import {
  Award,
  Download,
  Edit3,
  Eye,
  EyeOff,
  KeyRound,
  Plus,
  Search,
  Trash2,
  UserPlus,
} from 'lucide-react';
import { apiFetch, isStaticFallbackMode } from '../api';
import {
  formatTugasTambahan,
  JENJANG_WAKASEK_OPTIONS,
  LAB_JENIS_OPTIONS,
  parseWakasekDetail,
  suggestUsernameFromStaff,
  TUGAS_TAMBAHAN_OPTIONS,
  WAKASEK_BIDANG_OPTIONS,
  type AkunPengguna,
  type Guru,
  type Jenjang,
  type Kelas,
  type PhotoFraming,
  type Siswa,
  type Tendik,
  type UserRole,
  type WaliAsrama,
  type WaliAsuh,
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
  akun: AkunPengguna[];
  role: UserRole;
  onRefresh: () => void;
}

const META: Record<StaffKind, { title: string; desc: string; addLabel: string; csvName: string }> = {
  guru: {
    title: 'Data Guru & Pimpinan',
    desc: 'Kelola data Guru, Kepala Sekolah, Wakil Kepala Sekolah, Kepala Lab, Kepala Perpustakaan, dan akun login.',
    addLabel: 'Tambah Guru / Kepsek',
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

function defaultRoleForKind(kind: StaffKind, tugasTambahan?: string): UserRole {
  if (kind === 'guru') {
    return tugasTambahan === 'Kepala Sekolah' ? 'Admin' : 'Guru';
  }
  if (kind === 'waliAsuh') return 'Wali Asuh';
  if (kind === 'waliAsrama') return 'Wali Asrama';
  return 'Tendik';
}

export function StaffPage({
  kind,
  guru,
  waliAsuh,
  waliAsrama,
  tendik,
  kelas,
  siswa,
  akun,
  role,
  onRefresh,
}: StaffPageProps) {
  const { askConfirm, notify } = useDialog();
  const isAdmin = role === 'Admin';
  const canEdit = role === 'Admin' || role === 'Tendik';
  const staticMode = isStaticFallbackMode();

  const [search, setSearch] = useState('');
  const [tugasFilter, setTugasFilter] = useState('Semua');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<Record<string, string | number>>({});
  const [detailPreset, setDetailPreset] = useState('');
  const [wakasekJenjang, setWakasekJenjang] = useState<Jenjang>('SRMP');
  const [detailCustom, setDetailCustom] = useState('');

  // Account creation / management state (Admin only)
  const [createAccount, setCreateAccount] = useState(false);
  const [accUsername, setAccUsername] = useState('');
  const [accPassword, setAccPassword] = useState('');
  const [accRole, setAccRole] = useState<UserRole>('Guru');
  const [accAktif, setAccAktif] = useState(true);
  const [showPwd, setShowPwd] = useState(false);

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const meta = META[kind];

  const akunByRefId = useMemo(() => {
    const map = new Map<string, AkunPengguna>();
    for (const a of akun) {
      if (a.refId) map.set(a.refId, a);
    }
    return map;
  }, [akun]);

  const linkedAkun = editingId ? akunByRefId.get(editingId) : undefined;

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
    return list.filter((it) => {
      if (kind === 'guru' && tugasFilter !== 'Semua') {
        const g = it as Guru;
        if ((g.tugasTambahan || 'Tidak Ada') !== tugasFilter) return false;
      }
      if (!q) return true;
      const gLabel = kind === 'guru' ? formatTugasTambahan(it as Guru) : '';
      return `${JSON.stringify(it)} ${gLabel}`.toLowerCase().includes(q);
    });
  }, [kind, guru, waliAsuh, waliAsrama, tendik, search, tugasFilter]);

  const initDetailFromRecord = (tugas?: string, detail?: string, guruJenjang?: string) => {
    const d = (detail || '').trim();
    if (tugas === 'Wakil Kepala Sekolah') {
      const parsed = parseWakasekDetail(d, guruJenjang);
      setDetailPreset(parsed.bidang);
      setWakasekJenjang(parsed.jenjang);
      setDetailCustom('');
      return;
    }
    if (tugas === 'Kepala Laboratorium') {
      if (d && (LAB_JENIS_OPTIONS as readonly string[]).includes(d)) {
        setDetailPreset(d);
      } else {
        setDetailPreset('IPA');
      }
      setDetailCustom('');
      return;
    }
    setDetailPreset('');
    setDetailCustom(d);
  };

  const resetAccountState = (defaultRole: UserRole, existing?: AkunPengguna) => {
    setCreateAccount(false);
    setAccUsername(existing?.username || '');
    setAccPassword('');
    setAccRole(existing?.role || defaultRole);
    setAccAktif(existing ? existing.aktif : true);
    setShowPwd(false);
  };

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
        ? {
            nip: '',
            jenjang: 'SRMP',
            mapelUtama: '',
            alamat: '',
            tugasTambahan: 'Tidak Ada',
            tugasTambahanDetail: '',
          }
        : kind === 'waliAsuh'
        ? { nipId: '', jenjangBinaan: 'SRMP', kelompokAsuh: '' }
        : kind === 'waliAsrama'
        ? { nipId: '', gedungAsrama: '', jenisAsrama: 'Putra' }
        : { nipId: '', jabatan: '', unitKerja: '' }),
    });
    setDetailPreset('');
    setWakasekJenjang('SRMP');
    setDetailCustom('');
    resetAccountState(defaultRoleForKind(kind, 'Tidak Ada'));
    setModalOpen(true);
  };

  const openEdit = (item: unknown) => {
    const rec = item as Record<string, string | number | undefined>;
    const id = String(rec.id);
    const tugas = kind === 'guru' ? String(rec.tugasTambahan || 'Tidak Ada') : undefined;
    const detail = kind === 'guru' ? String(rec.tugasTambahanDetail || '') : undefined;
    setEditingId(id);
    setError('');
    setForm({
      ...rec,
      photoUrl: rec.photoUrl || '',
      photoZoom: rec.photoZoom || 1,
      photoOffsetX: rec.photoOffsetX || 0,
      photoOffsetY: rec.photoOffsetY || 0,
      ...(kind === 'guru' ? { tugasTambahan: tugas, tugasTambahanDetail: detail } : {}),
    });
    if (kind === 'guru') initDetailFromRecord(tugas, detail, String(rec.jenjang || 'SRMP'));
    resetAccountState(defaultRoleForKind(kind, tugas), akunByRefId.get(id));
    setModalOpen(true);
  };

  const handleTugasChange = (nextTugas: string) => {
    setForm((prev) => ({ ...prev, tugasTambahan: nextTugas }));
    if (nextTugas === 'Wakil Kepala Sekolah') {
      setDetailPreset('Kurikulum');
      const curJen = String(form.jenjang || 'SRMP');
      setWakasekJenjang(
        curJen === 'SRD' || curJen === 'SRMP' || curJen === 'SRMA' ? curJen : 'SRMP'
      );
      setDetailCustom('');
    } else if (nextTugas === 'Kepala Laboratorium') {
      setDetailPreset('IPA');
      setDetailCustom('');
    } else {
      setDetailPreset('');
      setDetailCustom('');
    }
    if (!linkedAkun && kind === 'guru') {
      setAccRole(defaultRoleForKind('guru', nextTugas));
    }
  };

  const resolveTugasDetail = (): string => {
    const tugas = String(form.tugasTambahan || 'Tidak Ada');
    if (tugas === 'Tidak Ada') return '';
    if (tugas === 'Wakil Kepala Sekolah') {
      return `${detailPreset || 'Kurikulum'} - ${wakasekJenjang}`;
    }
    if (tugas === 'Kepala Laboratorium') {
      return detailPreset || 'IPA';
    }
    return detailCustom.trim();
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const cleanName = String(form.nama || '').trim();
    if (!cleanName) {
      setError('Nama lengkap wajib diisi.');
      return;
    }

    // Validate account fields before saving staff so we fail fast cleanly
    if (isAdmin && !linkedAkun && createAccount) {
      const cleanUser = accUsername.trim().toLowerCase();
      if (cleanUser.length < 3 || !/^[a-z0-9._-]+$/.test(cleanUser)) {
        setError(
          'Username akun minimal 3 karakter (hanya huruf, angka, titik, garis bawah, atau strip, tanpa spasi).'
        );
        return;
      }
      if (accPassword.length < 6) {
        setError('Password awal akun minimal 6 karakter.');
        return;
      }
    }
    if (isAdmin && linkedAkun && accPassword.length > 0 && accPassword.length < 6) {
      setError('Password baru akun minimal 6 karakter.');
      return;
    }

    const payload: Record<string, string | number> = {
      ...form,
      nama: cleanName,
      ...(kind === 'guru'
        ? {
            tugasTambahan: String(form.tugasTambahan || 'Tidak Ada'),
            tugasTambahanDetail: resolveTugasDetail(),
          }
        : {}),
    };

    setSaving(true);
    let savedId = editingId;
    try {
      if (editingId) {
        const updated = await apiFetch<{ id: string }>(`/api/${kind}/${editingId}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
        savedId = updated?.id || editingId;
      } else {
        const created = await apiFetch<{ id: string }>(`/api/${kind}`, {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        savedId = created.id;
        setEditingId(savedId);
      }

      let accMsg = '';
      if (isAdmin && savedId) {
        try {
          if (linkedAkun) {
            const updateBody: Record<string, unknown> = {
              namaLengkap: cleanName,
              role: accRole,
              aktif: accAktif,
            };
            if (accPassword.length >= 6) updateBody.password = accPassword;
            await apiFetch(`/api/akun/${linkedAkun.id}`, {
              method: 'PUT',
              body: JSON.stringify(updateBody),
            });
            accMsg =
              accPassword.length >= 6
                ? ` Akun "${linkedAkun.username}" & password baru diperbarui.`
                : '';
          } else if (createAccount) {
            const cleanUser = accUsername.trim().toLowerCase();
            await apiFetch('/api/akun', {
              method: 'POST',
              body: JSON.stringify({
                username: cleanUser,
                password: accPassword,
                namaLengkap: cleanName,
                role: accRole,
                refId: savedId,
              }),
            });
            accMsg = ` Akun login "${cleanUser}" siap digunakan.`;
          }
        } catch (accErr) {
          onRefresh();
          setError(
            `Data "${cleanName}" sudah tersimpan, tetapi akun gagal diproses: ${
              accErr instanceof Error ? accErr.message : 'Kesalahan tidak diketahui.'
            }`
          );
          setSaving(false);
          return;
        }
      }

      setModalOpen(false);
      notify(`Data "${cleanName}" berhasil disimpan.${accMsg}`, 'ok');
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
    if (kind === 'guru') {
      const rows = (items as Guru[]).map((r) => [
        r.nip || '',
        r.nama,
        r.jenisKelamin,
        r.jenjang,
        r.mapelUtama,
        formatTugasTambahan(r) || '-',
        r.noHp,
        r.email || '',
        akunByRefId.get(r.id)?.username || '',
      ]);
      downloadCsv(
        meta.csvName,
        ['NIP', 'Nama', 'JK', 'Jenjang', 'Mapel Utama', 'Tugas Tambahan', 'No HP', 'Email', 'Username Akun'],
        rows
      );
      return;
    }
    const rows = items.map((it) => {
      const r = it as unknown as Record<string, string>;
      return [
        r.nip || r.nipId || '',
        r.nama,
        r.jenisKelamin,
        r.noHp,
        r.email || '',
        akunByRefId.get(r.id)?.username || '',
      ];
    });
    downloadCsv(meta.csvName, ['NIP/ID', 'Nama', 'JK', 'No HP', 'Email', 'Username Akun'], rows);
  };

  const currentTugas = String(form.tugasTambahan || 'Tidak Ada');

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

      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari nama, NIP/ID, jabatan, tugas tambahan, atau HP..."
            className="w-full pl-9 pr-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#0B2545]"
          />
        </div>
        {kind === 'guru' && (
          <select
            value={tugasFilter}
            onChange={(e) => setTugasFilter(e.target.value)}
            className="px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg text-slate-700 focus:outline-none focus:border-[#0B2545]"
          >
            <option value="Semua">Semua Tugas Tambahan</option>
            {TUGAS_TAMBAHAN_OPTIONS.map((opt) => (
              <option key={opt} value={opt}>
                {opt}
              </option>
            ))}
          </select>
        )}
      </div>

      {/* Responsive Card Grid */}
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
          const tugasLabel = kind === 'guru' ? formatTugasTambahan(raw as Guru) : '';
          const staffAkun = akunByRefId.get(id);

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

                {kind === 'guru' && tugasLabel && (
                  <div
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-semibold ${
                      it.tugasTambahan === 'Kepala Sekolah'
                        ? 'bg-[#0B2545] text-[#E5BA54]'
                        : 'bg-[#C99A2E]/12 text-[#0B2545] border border-[#C99A2E]/30'
                    }`}
                  >
                    <Award className="w-3.5 h-3.5 shrink-0" />
                    <span>{tugasLabel}</span>
                  </div>
                )}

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

                {isAdmin && (
                  <div className="flex items-center gap-1.5 text-[11px] text-slate-500 border-t border-slate-100 pt-2">
                    <KeyRound className="w-3.5 h-3.5 shrink-0 text-slate-400" />
                    {staffAkun ? (
                      <span className="truncate">
                        Akun:{' '}
                        <span className="font-mono font-semibold text-slate-800">
                          {staffAkun.username}
                        </span>{' '}
                        <span className={staffAkun.aktif ? 'text-emerald-700 font-medium' : 'text-red-700 font-medium'}>
                          ({staffAkun.aktif ? 'Aktif' : 'Nonaktif'} · {staffAkun.role})
                        </span>
                      </span>
                    ) : (
                      <span className="text-slate-400 italic">Belum memiliki akun login</span>
                    )}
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
                      title={isAdmin ? 'Edit Data & Akun' : 'Edit'}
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
        subtitle="Sesuaikan foto profil, jabatan/tugas tambahan, nomor WhatsApp, serta akun login."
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

                {/* Tugas Tambahan Section */}
                <div className={currentTugas === 'Kepala Laboratorium' ? '' : 'sm:col-span-2'}>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Tugas Tambahan
                  </label>
                  <select
                    value={currentTugas}
                    onChange={(e) => handleTugasChange(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                  >
                    {TUGAS_TAMBAHAN_OPTIONS.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                </div>

                {currentTugas === 'Wakil Kepala Sekolah' && (
                  <>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        Jenjang Wakasek
                      </label>
                      <select
                        value={wakasekJenjang}
                        onChange={(e) => setWakasekJenjang(e.target.value as Jenjang)}
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                      >
                        {JENJANG_WAKASEK_OPTIONS.map((j) => (
                          <option key={j} value={j}>
                            {j}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        Pilihan Wakil Kepala Sekolah ({wakasekJenjang})
                      </label>
                      <select
                        value={detailPreset || 'Kurikulum'}
                        onChange={(e) => setDetailPreset(e.target.value)}
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                      >
                        {WAKASEK_BIDANG_OPTIONS.map((opt) => (
                          <option key={opt} value={opt}>
                            Wakil Kepala Sekolah Bidang {opt}
                          </option>
                        ))}
                      </select>
                    </div>
                  </>
                )}

                {currentTugas === 'Kepala Laboratorium' && (
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Pilihan Kepala Laboratorium
                    </label>
                    <select
                      value={detailPreset || 'IPA'}
                      onChange={(e) => setDetailPreset(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                    >
                      {LAB_JENIS_OPTIONS.map((opt) => (
                        <option key={opt} value={opt}>
                          Kepala Laboratorium {opt}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {currentTugas === 'Lainnya' && (
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Keterangan Tugas Tambahan
                    </label>
                    <input
                      type="text"
                      value={detailCustom}
                      onChange={(e) => setDetailCustom(e.target.value)}
                      placeholder="Contoh: Koordinator Litbang / Pembina Pramuka"
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                    />
                  </div>
                )}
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

          {/* Direct Account Creation / Management Panel (Admin Only) */}
          {isAdmin && (
            <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <UserPlus className="w-4 h-4 text-[#0B2545]" />
                  <p className="text-xs font-semibold text-[#0B2545]">
                    {linkedAkun ? 'Akun Login Terhubung' : 'Buatkan Akun Login Langsung'}
                  </p>
                </div>
                {!linkedAkun && (
                  <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={createAccount}
                      onChange={(e) => {
                        const checked = e.target.checked;
                        setCreateAccount(checked);
                        if (checked && !accUsername && form.nama) {
                          setAccUsername(suggestUsernameFromStaff(String(form.nama)));
                        }
                        if (checked) {
                          setAccRole(
                            defaultRoleForKind(
                              kind,
                              kind === 'guru' ? String(form.tugasTambahan || 'Tidak Ada') : undefined
                            )
                          );
                        }
                      }}
                      className="rounded border-slate-300 text-[#0B2545] focus:ring-[#0B2545]"
                    />
                    <span>Aktifkan</span>
                  </label>
                )}
              </div>

              {linkedAkun ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-medium text-slate-600 mb-1">Username</label>
                    <input
                      type="text"
                      readOnly
                      value={linkedAkun.username}
                      className="w-full px-3 py-1.5 text-xs font-mono bg-slate-100 border border-slate-200 rounded-lg text-slate-700"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-slate-600 mb-1">Peran Akses</label>
                    <select
                      value={accRole}
                      onChange={(e) => setAccRole(e.target.value as UserRole)}
                      className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
                    >
                      <option value="Admin">Admin</option>
                      <option value="Guru">Guru</option>
                      <option value="Wali Asuh">Wali Asuh</option>
                      <option value="Wali Asrama">Wali Asrama</option>
                      <option value="Tendik">Tendik</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-slate-600 mb-1">
                      Reset Password Baru (Opsional)
                    </label>
                    <div className="relative">
                      <input
                        type={showPwd ? 'text' : 'password'}
                        value={accPassword}
                        onChange={(e) => setAccPassword(e.target.value)}
                        placeholder="Kosongkan jika tidak diubah"
                        className="w-full pl-3 pr-9 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPwd((v) => !v)}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                        aria-label="Tampilkan password"
                      >
                        {showPwd ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                      </button>
                    </div>
                  </div>
                  <div className="flex items-end pb-1">
                    <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={accAktif}
                        onChange={(e) => setAccAktif(e.target.checked)}
                        className="rounded border-slate-300 text-[#0B2545]"
                      />
                      <span>Akun aktif (diizinkan masuk)</span>
                    </label>
                  </div>
                </div>
              ) : createAccount ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-[11px] font-medium text-slate-600">Username *</label>
                      <button
                        type="button"
                        onClick={() =>
                          setAccUsername(suggestUsernameFromStaff(String(form.nama || '')))
                        }
                        className="text-[10px] font-semibold text-[#0B2545] hover:underline cursor-pointer"
                      >
                        Buat Otomatis
                      </button>
                    </div>
                    <input
                      type="text"
                      value={accUsername}
                      onChange={(e) => setAccUsername(e.target.value.replace(/\s+/g, '').toLowerCase())}
                      placeholder="contoh: budi.santoso"
                      className="w-full px-3 py-1.5 text-xs font-mono border border-slate-300 rounded-lg bg-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-slate-600 mb-1">Peran Akses *</label>
                    <select
                      value={accRole}
                      onChange={(e) => setAccRole(e.target.value as UserRole)}
                      className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
                    >
                      <option value="Admin">Admin</option>
                      <option value="Guru">Guru</option>
                      <option value="Wali Asuh">Wali Asuh</option>
                      <option value="Wali Asrama">Wali Asrama</option>
                      <option value="Tendik">Tendik</option>
                    </select>
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-[11px] font-medium text-slate-600 mb-1">
                      Password Awal (min. 6 karakter, di-hash SHA-256) *
                    </label>
                    <div className="relative">
                      <input
                        type={showPwd ? 'text' : 'password'}
                        value={accPassword}
                        onChange={(e) => setAccPassword(e.target.value)}
                        placeholder="Minimal 6 karakter"
                        className="w-full pl-3 pr-9 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPwd((v) => !v)}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                        aria-label="Tampilkan password"
                      >
                        {showPwd ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                      </button>
                    </div>
                  </div>
                </div>
              ) : (
                <p className="text-[11px] text-slate-500">
                  Centang <strong>Aktifkan</strong> bila ingin langsung membuatkan username &amp; password untuk personel ini.
                </p>
              )}

              {staticMode && (createAccount || linkedAkun) && (
                <p className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1.5 leading-relaxed">
                  <strong>Catatan Vercel (Hosting Statis):</strong> Akun yang dibuat tersimpan di browser perangkat ini saja. Agar pengguna dapat login dari HP/komputer lain, gunakan <strong>Google Apps Script Web App</strong> (tab Akun &amp; Apps Script).
                </p>
              )}
            </div>
          )}

          {error && (
            <div className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg p-3">
              {error}
            </div>
          )}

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
