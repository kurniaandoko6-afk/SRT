import { useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  FileText,
  Plus,
  Search,
  Upload,
} from 'lucide-react';
import { apiFetch } from '../api';
import type {
  DataHaid,
  Jenjang,
  Kelas,
  Siswa,
  StatusAsrama,
  StatusAsramaType,
  UserRole,
} from '../types';
import { formatIndonesianDate, getTodayISO } from '../utils/whatsapp';
import { AvatarFramed } from './AvatarFramed';
import { useDialog } from './ConfirmContext';
import { Modal } from './Modal';
import { WhatsAppButton } from './WhatsAppButton';

interface LiveAsramaPageProps {
  siswa: Siswa[];
  kelas: Kelas[];
  statusAsrama: StatusAsrama[];
  dataHaid: DataHaid[];
  role: UserRole;
  onRefresh: () => void;
}

export function LiveAsramaPage({
  siswa,
  kelas,
  statusAsrama,
  dataHaid,
  role,
  onRefresh,
}: LiveAsramaPageProps) {
  const { askConfirm, notify } = useDialog();
  const canEdit = role === 'Admin' || role === 'Wali Asuh' || role === 'Wali Asrama';
  const [tab, setTab] = useState<'live' | 'haid' | 'riwayat'>('live');
  const [jenjangFilter, setJenjangFilter] = useState<'Semua' | Jenjang>('Semua');
  const [statusFilter, setStatusFilter] = useState<'Semua' | StatusAsramaType>('Semua');
  const [search, setSearch] = useState('');

  // Status modal
  const [statusModal, setStatusModal] = useState(false);
  const [sForm, setSForm] = useState({
    siswaId: '',
    tanggal: getTodayISO(),
    status: 'Pulang' as StatusAsramaType,
    tanggalMulai: getTodayISO(),
    tanggalSelesai: getTodayISO(),
    catatan: '',
    tindakLanjutWali: '',
    suratDocumentId: '',
    suratNamaFile: '',
  });
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);

  // Haid modal
  const [haidModal, setHaidModal] = useState(false);
  const [hForm, setHForm] = useState({
    siswaId: '',
    tanggalMulai: getTodayISO(),
    status: 'Sedang Haid' as 'Sedang Haid' | 'Selesai',
    catatan: '',
  });

  // Document viewer modal
  const [docPreview, setDocPreview] = useState<{
    filename: string;
    mimeType: string;
    dataUrl?: string;
    note?: string;
  } | null>(null);

  // Tindak lanjut edit modal
  const [tlTarget, setTlTarget] = useState<StatusAsrama | null>(null);
  const [tlText, setTlText] = useState('');

  const kelasMap = useMemo(() => new Map(kelas.map((k) => [k.id, k])), [kelas]);
  const siswaMap = useMemo(() => new Map(siswa.map((s) => [s.id, s])), [siswa]);
  const siswiPerempuan = useMemo(() => siswa.filter((s) => s.jenisKelamin === 'P'), [siswa]);

  // Compute latest active status per student
  const latestByStudent = useMemo(() => {
    const map = new Map<string, StatusAsrama>();
    const sorted = [...statusAsrama].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    for (const rec of sorted) {
      if (!map.has(rec.siswaId)) map.set(rec.siswaId, rec);
    }
    return map;
  }, [statusAsrama]);

  const activeHaidByStudent = useMemo(() => {
    const map = new Map<string, DataHaid>();
    for (const h of dataHaid) {
      if (h.status === 'Sedang Haid' && !map.has(h.siswaId)) map.set(h.siswaId, h);
    }
    return map;
  }, [dataHaid]);

  const liveRoster = useMemo(() => {
    const q = search.trim().toLowerCase();
    return siswa
      .filter((s) => {
        if (jenjangFilter !== 'Semua' && s.jenjang !== jenjangFilter) return false;
        const latest = latestByStudent.get(s.id);
        const effStatus: StatusAsramaType =
          latest && !latest.sudahKembali ? latest.status : 'Di Asrama';
        if (statusFilter !== 'Semua' && effStatus !== statusFilter) return false;
        if (!q) return true;
        return (
          s.nama.toLowerCase().includes(q) ||
          s.kamarAsrama.toLowerCase().includes(q) ||
          s.nis.toLowerCase().includes(q)
        );
      })
      .map((s) => {
        const latest = latestByStudent.get(s.id);
        const effStatus: StatusAsramaType =
          latest && !latest.sudahKembali ? latest.status : 'Di Asrama';
        return {
          siswa: s,
          status: effStatus,
          record: latest && !latest.sudahKembali ? latest : undefined,
          haid: activeHaidByStudent.get(s.id),
        };
      });
  }, [siswa, jenjangFilter, statusFilter, search, latestByStudent, activeHaidByStudent]);

  const counts = useMemo(() => {
    let diAsrama = 0;
    let pulang = 0;
    let sakitPulang = 0;
    let sakitAsrama = 0;
    for (const s of siswa) {
      const latest = latestByStudent.get(s.id);
      const st: StatusAsramaType = latest && !latest.sudahKembali ? latest.status : 'Di Asrama';
      if (st === 'Di Asrama') diAsrama++;
      else if (st === 'Pulang') pulang++;
      else if (st === 'Sakit (Pulang ke Rumah)') sakitPulang++;
      else if (st === 'Sakit di Asrama') sakitAsrama++;
    }
    return { diAsrama, pulang, sakitPulang, sakitAsrama, haid: activeHaidByStudent.size };
  }, [siswa, latestByStudent, activeHaidByStudent]);

  const needsLetter = sForm.status === 'Pulang' || sForm.status === 'Sakit (Pulang ke Rumah)';

  const handleUploadLetter = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');
    if (!['application/pdf', 'image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setError('Surat wajib berformat PDF, JPG, PNG, atau WEBP.');
      return;
    }
    if (file.type === 'application/pdf' && file.size > 650 * 1024) {
      setError('Ukuran file PDF maksimal 650 KB agar dapat tersimpan di cloud database.');
      return;
    }
    if (file.size > 6 * 1024 * 1024) {
      setError('Ukuran file gambar maksimal 6 MB.');
      return;
    }
    setUploading(true);
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        let finalDataUrl = String(reader.result);
        let finalMime = file.type;
        if (file.type.startsWith('image/') && file.size > 500 * 1024) {
          finalDataUrl = await new Promise<string>((resolve, reject) => {
            const img = new Image();
            img.onload = () => {
              const maxSide = 1400;
              let w = img.width;
              let h = img.height;
              if (w > maxSide || h > maxSide) {
                if (w > h) {
                  h = Math.round((h * maxSide) / w);
                  w = maxSide;
                } else {
                  w = Math.round((w * maxSide) / h);
                  h = maxSide;
                }
              }
              const canvas = document.createElement('canvas');
              canvas.width = w;
              canvas.height = h;
              const ctx = canvas.getContext('2d');
              if (!ctx) return reject(new Error('Gagal memproses gambar.'));
              ctx.drawImage(img, 0, 0, w, h);
              resolve(canvas.toDataURL('image/jpeg', 0.72));
            };
            img.onerror = () => reject(new Error('Gagal membaca gambar surat.'));
            img.src = String(reader.result);
          });
          finalMime = 'image/jpeg';
        }
        const res = await apiFetch<{ id: string; filename: string }>('/api/documents', {
          method: 'POST',
          body: JSON.stringify({
            filename: file.name,
            mimeType: finalMime,
            dataUrl: finalDataUrl,
          }),
        });
        setSForm((prev) => ({
          ...prev,
          suratDocumentId: res.id,
          suratNamaFile: res.filename,
        }));
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Gagal mengunggah surat.');
      } finally {
        setUploading(false);
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleSaveStatus = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!sForm.siswaId) {
      setError('Pilih siswa terlebih dahulu.');
      return;
    }
    if (needsLetter && (!sForm.tanggalMulai || !sForm.tanggalSelesai)) {
      setError('Rentang tanggal izin pulang wajib diisi.');
      return;
    }
    if (needsLetter && !sForm.suratDocumentId) {
      setError(
        sForm.status === 'Pulang'
          ? 'Wajib mengunggah surat izin pulang terlebih dahulu.'
          : 'Wajib mengunggah surat izin / surat keterangan kontrol dari dokter.'
      );
      return;
    }
    if (sForm.status === 'Sakit di Asrama' && !sForm.tindakLanjutWali.trim()) {
      setError('Keterangan langkah tindak lanjut dari wali asuh wajib diisi.');
      return;
    }

    setSaving(true);
    try {
      await apiFetch('/api/status-asrama', {
        method: 'POST',
        body: JSON.stringify(sForm),
      });
      setStatusModal(false);
      onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan laporan asrama.');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveHaid = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!hForm.siswaId) {
      setError('Pilih siswi terlebih dahulu.');
      return;
    }
    setSaving(true);
    try {
      await apiFetch('/api/data-haid', {
        method: 'POST',
        body: JSON.stringify(hForm),
      });
      setHaidModal(false);
      onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan data haid.');
    } finally {
      setSaving(false);
    }
  };

  const handleMarkReturned = async (rec: StatusAsrama) => {
    const nama = siswaMap.get(rec.siswaId)?.nama || 'siswa';
    const ok = await askConfirm(`Tandai ${nama} sudah kembali / sembuh dan berada di asrama?`, {
      title: 'Konfirmasi Kepulangan',
      confirmLabel: 'Ya, Tandai',
    });
    if (!ok) return;
    await apiFetch(`/api/status-asrama/${rec.id}/kembali`, { method: 'PUT' });
    notify(`Status ${nama} diperbarui menjadi Di Asrama.`, 'ok');
    onRefresh();
  };

  const openLetter = async (rec: StatusAsrama) => {
    if (!rec.suratDocumentId) {
      setDocPreview({
        filename: rec.suratNamaFile || 'Lampiran Surat',
        mimeType: 'text/plain',
        note: 'Dokumen contoh tersimpan pada riwayat awal. Unggah file baru untuk pratinjau penuh.',
      });
      return;
    }
    try {
      const data = await apiFetch<{ filename: string; mimeType: string; dataUrl: string }>(
        `/api/documents/${rec.suratDocumentId}`
      );
      setDocPreview(data);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Gagal membuka dokumen.', 'err');
    }
  };

  const saveTindakLanjut = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tlTarget) return;
    await apiFetch(`/api/status-asrama/${tlTarget.id}/tindak-lanjut`, {
      method: 'PUT',
      body: JSON.stringify({ tindakLanjutWali: tlText }),
    });
    setTlTarget(null);
    onRefresh();
  };

  const statusColorText = (st: StatusAsramaType) => {
    if (st === 'Di Asrama') return 'text-emerald-700 font-semibold';
    if (st === 'Pulang') return 'text-sky-700 font-semibold';
    if (st === 'Sakit (Pulang ke Rumah)') return 'text-red-700 font-semibold';
    return 'text-amber-700 font-semibold';
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900 tracking-tight">
            Live Update Asrama
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Diisi oleh Wali Asuh & Wali Asrama piket: posisi siswa, izin pulang & sakit pulang (wajib surat), sakit di asrama (tindak lanjut wali), serta data haid siswi.
          </p>
        </div>
        {canEdit && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setHForm({
                  siswaId: siswiPerempuan[0]?.id || '',
                  tanggalMulai: getTodayISO(),
                  status: 'Sedang Haid',
                  catatan: '',
                });
                setError('');
                setHaidModal(true);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-white border border-slate-300 text-slate-800 hover:bg-slate-50 rounded-lg cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Catat Data Haid
            </button>
            <button
              type="button"
              onClick={() => {
                setSForm({
                  siswaId: siswa[0]?.id || '',
                  tanggal: getTodayISO(),
                  status: 'Pulang',
                  tanggalMulai: getTodayISO(),
                  tanggalSelesai: getTodayISO(),
                  catatan: '',
                  tindakLanjutWali: '',
                  suratDocumentId: '',
                  suratNamaFile: '',
                });
                setError('');
                setStatusModal(true);
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-[#0B2545] hover:bg-[#10325C] text-white rounded-lg cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Lapor Pulang / Sakit
            </button>
          </div>
        )}
      </div>

      {/* Live Summary Row */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs text-slate-500">Di Asrama</p>
          <p className="font-display text-2xl font-bold text-emerald-700 mt-1 tabular-nums">
            {counts.diAsrama}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs text-slate-500">Pulang (Izin)</p>
          <p className="font-display text-2xl font-bold text-sky-700 mt-1 tabular-nums">
            {counts.pulang}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs text-slate-500">Sakit (Pulang)</p>
          <p className="font-display text-2xl font-bold text-red-700 mt-1 tabular-nums">
            {counts.sakitPulang}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs text-slate-500">Sakit di Asrama</p>
          <p className="font-display text-2xl font-bold text-amber-700 mt-1 tabular-nums">
            {counts.sakitAsrama}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4 col-span-2 sm:col-span-1">
          <p className="text-xs text-slate-500">Sedang Haid</p>
          <p className="font-display text-2xl font-bold text-slate-800 mt-1 tabular-nums">
            {counts.haid}
          </p>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="inline-flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg self-start">
          <button
            type="button"
            onClick={() => setTab('live')}
            className={`px-3.5 py-1.5 text-xs font-semibold rounded-md cursor-pointer ${
              tab === 'live' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
            }`}
          >
            Kondisi Live
          </button>
          <button
            type="button"
            onClick={() => setTab('haid')}
            className={`px-3.5 py-1.5 text-xs font-semibold rounded-md cursor-pointer ${
              tab === 'haid' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
            }`}
          >
            Data Haid Siswi
          </button>
          <button
            type="button"
            onClick={() => setTab('riwayat')}
            className={`px-3.5 py-1.5 text-xs font-semibold rounded-md cursor-pointer ${
              tab === 'riwayat' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
            }`}
          >
            Riwayat Laporan
          </button>
        </div>

        {tab === 'live' && (
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={jenjangFilter}
              onChange={(e) => setJenjangFilter(e.target.value as 'Semua' | Jenjang)}
              className="px-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg"
            >
              <option value="Semua">Semua Jenjang</option>
              <option value="SRD">SRD</option>
              <option value="SRMP">SRMP</option>
              <option value="SRMA">SRMA</option>
            </select>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'Semua' | StatusAsramaType)}
              className="px-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg"
            >
              <option value="Semua">Semua Status</option>
              <option value="Di Asrama">Di Asrama</option>
              <option value="Pulang">Pulang</option>
              <option value="Sakit (Pulang ke Rumah)">Sakit (Pulang ke Rumah)</option>
              <option value="Sakit di Asrama">Sakit di Asrama</option>
            </select>
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari siswa / kamar..."
                className="pl-8 pr-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg w-44"
              />
            </div>
          </div>
        )}
      </div>

      {/* Table Views */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          {tab === 'live' && (
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[12px] font-semibold text-slate-600">
                  <th className="py-3 px-4 whitespace-nowrap">Siswa & Kamar</th>
                  <th className="py-3 px-4 whitespace-nowrap">Status Asrama</th>
                  <th className="py-3 px-4 whitespace-nowrap">Keterangan / Rentang / Tindak Lanjut</th>
                  <th className="py-3 px-4 whitespace-nowrap">Lampiran / Haid</th>
                  <th className="py-3 px-4 whitespace-nowrap text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-[13px]">
                {liveRoster.map(({ siswa: s, status, record, haid }) => {
                  const k = kelasMap.get(s.kelasId);
                  return (
                    <tr key={s.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-3 min-w-[190px]">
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
                            <p className="text-[11px] text-slate-500">
                              {k?.namaKelas || '-'} · {s.kamarAsrama}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <span className={`text-xs ${statusColorText(status)}`}>{status}</span>
                        {record?.tanggalMulai && record?.tanggalSelesai && (
                          <p className="text-[11px] text-slate-500 font-mono tabular-nums mt-0.5">
                            {formatIndonesianDate(record.tanggalMulai)} –{' '}
                            {formatIndonesianDate(record.tanggalSelesai)}
                          </p>
                        )}
                      </td>
                      <td className="py-3 px-4 min-w-[230px] text-xs text-slate-600 leading-relaxed">
                        {record ? (
                          <div className="space-y-1">
                            {record.catatan && <p>{record.catatan}</p>}
                            {record.tindakLanjutWali && (
                              <p className="text-slate-800">
                                <strong>Tindak lanjut:</strong> {record.tindakLanjutWali}
                              </p>
                            )}
                            <p className="text-[11px] text-slate-400">
                              Dicatat oleh {record.updatedByNama}
                            </p>
                          </div>
                        ) : (
                          <span className="text-slate-400">Berada di lingkungan asrama</span>
                        )}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap text-xs space-y-1">
                        {record?.suratNamaFile && (
                          <button
                            type="button"
                            onClick={() => openLetter(record)}
                            className="inline-flex items-center gap-1 text-[#0B2545] hover:underline font-medium cursor-pointer"
                          >
                            <FileText className="w-3.5 h-3.5" />
                            Lihat Surat
                          </button>
                        )}
                        {haid && (
                          <p className="text-[11px] text-rose-700 font-medium">
                            Sedang Haid (sejak {formatIndonesianDate(haid.tanggalMulai)})
                          </p>
                        )}
                        {!record?.suratNamaFile && !haid && <span className="text-slate-400">-</span>}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap text-right space-x-2">
                        {canEdit && record && record.status === 'Sakit di Asrama' && (
                          <button
                            type="button"
                            onClick={() => {
                              setTlTarget(record);
                              setTlText(record.tindakLanjutWali || '');
                            }}
                            className="text-xs font-medium text-amber-700 hover:underline cursor-pointer"
                          >
                            Update Tindak Lanjut
                          </button>
                        )}
                        {canEdit && record && !record.sudahKembali && (
                          <button
                            type="button"
                            onClick={() => handleMarkReturned(record)}
                            className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 hover:underline cursor-pointer"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            {record.status === 'Sakit di Asrama' ? 'Sembuh' : 'Kembali'}
                          </button>
                        )}
                        <WhatsAppButton phone={s.noHpOrtu} label="WA Ortu" compact />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}

          {tab === 'haid' && (
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[12px] font-semibold text-slate-600">
                  <th className="py-3 px-4 whitespace-nowrap">Siswi</th>
                  <th className="py-3 px-4 whitespace-nowrap">Tanggal Mulai</th>
                  <th className="py-3 px-4 whitespace-nowrap">Tanggal Selesai</th>
                  <th className="py-3 px-4 whitespace-nowrap">Status</th>
                  <th className="py-3 px-4 whitespace-nowrap">Catatan Kesehatan / Pendampingan</th>
                  {canEdit && <th className="py-3 px-4 whitespace-nowrap text-right">Aksi</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-[13px]">
                {dataHaid.map((h) => {
                  const s = siswaMap.get(h.siswaId);
                  return (
                    <tr key={h.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4">
                        <p className="font-medium text-slate-900">{s?.nama || '-'}</p>
                        <p className="text-[11px] text-slate-500">
                          {s ? `${s.jenjang} · ${s.kamarAsrama}` : ''}
                        </p>
                      </td>
                      <td className="py-3 px-4 font-mono text-xs tabular-nums whitespace-nowrap">
                        {formatIndonesianDate(h.tanggalMulai)}
                      </td>
                      <td className="py-3 px-4 font-mono text-xs tabular-nums whitespace-nowrap">
                        {h.tanggalSelesai ? formatIndonesianDate(h.tanggalSelesai) : '-'}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <span
                          className={`text-xs font-semibold ${
                            h.status === 'Sedang Haid' ? 'text-rose-700' : 'text-emerald-700'
                          }`}
                        >
                          {h.status}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-600 min-w-[200px]">
                        {h.catatan || '-'}
                      </td>
                      {canEdit && (
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          {h.status === 'Sedang Haid' && (
                            <button
                              type="button"
                              onClick={async () => {
                                await apiFetch(`/api/data-haid/${h.id}`, {
                                  method: 'PUT',
                                  body: JSON.stringify({
                                    status: 'Selesai',
                                    tanggalSelesai: getTodayISO(),
                                  }),
                                });
                                onRefresh();
                              }}
                              className="text-xs font-semibold text-[#0B2545] hover:underline cursor-pointer"
                            >
                              Tandai Selesai
                            </button>
                          )}
                        </td>
                      )}
                    </tr>
                  );
                })}
                {dataHaid.length === 0 && (
                  <tr>
                    <td colSpan={6} className="py-10 text-center text-sm text-slate-500">
                      Belum ada catatan data haid siswi.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          )}

          {tab === 'riwayat' && (
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[12px] font-semibold text-slate-600">
                  <th className="py-3 px-4 whitespace-nowrap">Tanggal</th>
                  <th className="py-3 px-4 whitespace-nowrap">Siswa</th>
                  <th className="py-3 px-4 whitespace-nowrap">Status</th>
                  <th className="py-3 px-4 whitespace-nowrap">Keterangan / Tindak Lanjut</th>
                  <th className="py-3 px-4 whitespace-nowrap">Pelapor</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-[13px]">
                {statusAsrama.map((rec) => {
                  const s = siswaMap.get(rec.siswaId);
                  return (
                    <tr key={rec.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4 font-mono text-xs tabular-nums whitespace-nowrap">
                        {formatIndonesianDate(rec.tanggal)}
                      </td>
                      <td className="py-3 px-4 font-medium text-slate-900 whitespace-nowrap">
                        {s?.nama || '-'}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <span className={`text-xs ${statusColorText(rec.status)}`}>
                          {rec.status}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-600 min-w-[220px]">
                        {rec.catatan || ''}
                        {rec.tindakLanjutWali && (
                          <p className="mt-0.5 text-slate-800">
                            <strong>Tindak lanjut:</strong> {rec.tindakLanjutWali}
                          </p>
                        )}
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-500 whitespace-nowrap">
                        {rec.updatedByNama}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {/* Modal: Lapor Pulang / Sakit */}
      <Modal
        open={statusModal}
        onClose={() => setStatusModal(false)}
        title="Catat Status Siswa (Asrama)"
        subtitle="Siswa pulang dan sakit pulang wajib mengunggah surat izin/dokter beserta rentang tanggal."
      >
        <form onSubmit={handleSaveStatus} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1">Pilih Siswa *</label>
              <select
                required
                value={sForm.siswaId}
                onChange={(e) => setSForm({ ...sForm, siswaId: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
              >
                {siswa.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.nama} — {s.jenjang} ({kelasMap.get(s.kelasId)?.namaKelas || '-'})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Status *</label>
              <select
                value={sForm.status}
                onChange={(e) =>
                  setSForm({
                    ...sForm,
                    status: e.target.value as StatusAsramaType,
                    suratDocumentId: '',
                    suratNamaFile: '',
                  })
                }
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
              >
                <option value="Pulang">Pulang (Izin)</option>
                <option value="Sakit (Pulang ke Rumah)">Sakit (Pulang ke Rumah)</option>
                <option value="Sakit di Asrama">Sakit di Asrama</option>
                <option value="Di Asrama">Di Asrama</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Tanggal Laporan</label>
              <input
                type="date"
                value={sForm.tanggal}
                onChange={(e) => setSForm({ ...sForm, tanggal: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg tabular-nums"
              />
            </div>

            {needsLetter && (
              <>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Tanggal Mulai Izin Pulang *
                  </label>
                  <input
                    type="date"
                    required
                    value={sForm.tanggalMulai}
                    onChange={(e) => setSForm({ ...sForm, tanggalMulai: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Batas Akhir Izin / Wajib Kembali *
                  </label>
                  <input
                    type="date"
                    required
                    min={sForm.tanggalMulai}
                    value={sForm.tanggalSelesai}
                    onChange={(e) => setSForm({ ...sForm, tanggalSelesai: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg tabular-nums"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    {sForm.status === 'Pulang'
                      ? 'Upload Surat Izin Pulang (Wajib) *'
                      : 'Upload Surat Izin / Surat Keterangan Kontrol Dokter (Wajib) *'}
                  </label>
                  <input
                    ref={fileRef}
                    type="file"
                    accept="application/pdf,image/jpeg,image/png,image/webp"
                    className="hidden"
                    onChange={handleUploadLetter}
                  />
                  <div className="flex flex-wrap items-center gap-3 border border-dashed border-slate-300 rounded-lg p-3.5 bg-slate-50">
                    <button
                      type="button"
                      disabled={uploading}
                      onClick={() => fileRef.current?.click()}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-white border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer"
                    >
                      <Upload className="w-3.5 h-3.5" />
                      {uploading ? 'Mengunggah...' : 'Pilih File Surat (PDF / JPG / PNG)'}
                    </button>
                    {sForm.suratNamaFile ? (
                      <span className="text-xs font-medium text-emerald-700 inline-flex items-center gap-1">
                        <FileText className="w-3.5 h-3.5" />
                        {sForm.suratNamaFile}
                      </span>
                    ) : (
                      <span className="text-xs text-slate-500">Maksimal 6 MB</span>
                    )}
                  </div>
                </div>
              </>
            )}

            {sForm.status === 'Sakit di Asrama' && (
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Langkah Tindak Lanjut dari Wali Asuh (Wajib) *
                </label>
                <textarea
                  rows={3}
                  required
                  value={sForm.tindakLanjutWali}
                  onChange={(e) => setSForm({ ...sForm, tindakLanjutWali: e.target.value })}
                  placeholder="Contoh: Diperiksa ke UKS / Puskesmas, diberikan obat demam, kompres hangat, pemantauan suhu berkala."
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
            )}

            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1">Catatan Tambahan</label>
              <textarea
                rows={2}
                value={sForm.catatan}
                onChange={(e) => setSForm({ ...sForm, catatan: e.target.value })}
                placeholder="Alasan izin atau keluhan kondisi siswa..."
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
          </div>

          {error && <div className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg p-3">{error}</div>}

          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
            <button type="button" onClick={() => setStatusModal(false)} className="px-4 py-2 text-xs border border-slate-300 rounded-lg cursor-pointer">
              Batal
            </button>
            <button type="submit" disabled={saving || uploading} className="px-5 py-2 text-xs font-semibold text-white bg-[#0B2545] rounded-lg disabled:opacity-60 cursor-pointer">
              {saving ? 'Menyimpan...' : 'Simpan & Sinkronkan'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Modal: Data Haid (Perempuan Only) */}
      <Modal
        open={haidModal}
        onClose={() => setHaidModal(false)}
        title="Catat Data Haid Siswi"
        subtitle="Khusus untuk siswi perempuan yang berada di asrama."
      >
        <form onSubmit={handleSaveHaid} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Pilih Siswi *</label>
            <select
              required
              value={hForm.siswaId}
              onChange={(e) => setHForm({ ...hForm, siswaId: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
            >
              {siswiPerempuan.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.nama} — {s.jenjang} ({s.kamarAsrama})
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Tanggal Mulai</label>
              <input
                type="date"
                value={hForm.tanggalMulai}
                onChange={(e) => setHForm({ ...hForm, tanggalMulai: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Status</label>
              <select
                value={hForm.status}
                onChange={(e) =>
                  setHForm({ ...hForm, status: e.target.value as 'Sedang Haid' | 'Selesai' })
                }
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
              >
                <option value="Sedang Haid">Sedang Haid</option>
                <option value="Selesai">Selesai</option>
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Catatan</label>
            <textarea
              rows={2}
              value={hForm.catatan}
              onChange={(e) => setHForm({ ...hForm, catatan: e.target.value })}
              placeholder="Kondisi kesehatan / kebutuhan khusus..."
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>
          {error && <div className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg p-3">{error}</div>}
          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
            <button type="button" onClick={() => setHaidModal(false)} className="px-4 py-2 text-xs border border-slate-300 rounded-lg cursor-pointer">
              Batal
            </button>
            <button type="submit" disabled={saving} className="px-5 py-2 text-xs font-semibold text-white bg-[#0B2545] rounded-lg cursor-pointer">
              Simpan Data Haid
            </button>
          </div>
        </form>
      </Modal>

      {/* Modal: Update Tindak Lanjut */}
      <Modal
        open={Boolean(tlTarget)}
        onClose={() => setTlTarget(null)}
        title="Perbarui Tindak Lanjut Wali Asuh"
        subtitle={tlTarget ? siswaMap.get(tlTarget.siswaId)?.nama : ''}
      >
        <form onSubmit={saveTindakLanjut} className="space-y-4">
          <textarea
            rows={4}
            required
            value={tlText}
            onChange={(e) => setTlText(e.target.value)}
            className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
          />
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setTlTarget(null)} className="px-4 py-2 text-xs border border-slate-300 rounded-lg cursor-pointer">
              Batal
            </button>
            <button type="submit" className="px-5 py-2 text-xs font-semibold text-white bg-[#0B2545] rounded-lg cursor-pointer">
              Simpan Perubahan
            </button>
          </div>
        </form>
      </Modal>

      {/* Modal: Preview Surat */}
      <Modal
        open={Boolean(docPreview)}
        onClose={() => setDocPreview(null)}
        title={docPreview?.filename || 'Lampiran Surat'}
        maxWidthClass="max-w-3xl"
      >
        {docPreview && (
          <div className="space-y-3">
            {docPreview.note && (
              <p className="text-sm text-slate-600 bg-slate-50 border border-slate-200 rounded-lg p-4">
                {docPreview.note}
              </p>
            )}
            {docPreview.dataUrl && docPreview.mimeType.startsWith('image/') && (
              <img
                src={docPreview.dataUrl}
                alt={docPreview.filename}
                className="max-h-[65vh] mx-auto rounded-lg border border-slate-200"
              />
            )}
            {docPreview.dataUrl && docPreview.mimeType === 'application/pdf' && (
              <iframe
                src={docPreview.dataUrl}
                title={docPreview.filename}
                className="w-full h-[65vh] rounded-lg border border-slate-200"
              />
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}
