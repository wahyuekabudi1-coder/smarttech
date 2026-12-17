import React, { useState, useEffect } from 'react';
import type { Proposal, Client } from '../../types';
import { adminFetch } from '../../lib/adminAuthClient';
import { useLanguage } from '../../i18n';

interface ProposalsViewProps {
  mode: 'list' | 'detail' | 'new' | 'edit';
  id?: string;
  onNavigate: (path: string) => void;
  onToast: (title: string, msg: string) => void;
}

export const ProposalsView: React.FC<ProposalsViewProps> = ({
  mode,
  id,
  onNavigate,
  onToast,
}) => {
  const { bi, translateStatus, formatCurrency } = useLanguage();
  const [list, setList] = useState<Proposal[]>([]);
  const [clients, setClients] = useState<Client[]>([]);
  const [selected, setSelected] = useState<Proposal | null>(null);
  const [loading, setLoading] = useState(true);

  // Form state
  const [formData, setFormData] = useState<Partial<Proposal>>({
    clientId: '',
    clientName: '',
    clientCompany: '',
    title: '',
    summary: '',
    scopeOfWork: ['Discovery & Analisis Kebutuhan', 'Desain UI/UX & Prototyping', 'Development Core System', 'QA & Handover'],
    deliverables: ['FSD v1.0', 'Figma Prototype', 'Source Code Git', 'Dokumentasi API'],
    techStack: ['Next.js 15', 'TypeScript', 'PostgreSQL', 'Docker'],
    totalPrice: 25000000,
    paymentTerms: {
      dpPercentage: 50,
      dpAmount: 12500000,
      terminPercentage: 30,
      terminAmount: 7500000,
      settlementPercentage: 20,
      settlementAmount: 5000000,
      description: 'DP 50% saat kickoff, Termin 30% saat core release, 20% saat serah terima BAST',
    },
    timeline: '30 Hari Kerja',
    estimatedStartDate: '2026-11-01',
    status: 'Terkirim',
    validUntil: '2026-12-01',
  });

  const fetchList = async () => {
    setLoading(true);
    try {
      const res = await adminFetch('/api/admin/proposals');
      const data = await res.json();
      if (data.success) {
        setList(data.data || []);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const fetchClients = async () => {
    try {
      const res = await adminFetch('/api/admin/clients');
      const data = await res.json();
      if (data.success) {
        setClients(data.data || []);
      }
    } catch (err) {
      console.error(err);
    }
  };

  const fetchDetail = async (proposalId: string) => {
    setLoading(true);
    try {
      const res = await adminFetch(`/api/admin/proposals/${proposalId}`);
      const data = await res.json();
      if (data.success) {
        setSelected(data.data);
        if (mode === 'edit') {
          setFormData(data.data);
        }
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchClients();
    if (mode === 'list') {
      fetchList();
    } else if (id && (mode === 'detail' || mode === 'edit')) {
      fetchDetail(id);
    } else {
      setLoading(false);
    }
  }, [mode, id]);

  const handleConvertToProject = async () => {
    if (!selected) return;
    if (
      !confirm(
        bi(
          'Konversi proposal ini menjadi Proyek Aktif dan buat tagihan DP otomatis?',
          'Convert this proposal into an Active Project and automatically generate a down payment invoice?'
        )
      )
    )
      return;

    try {
      const res = await adminFetch(`/api/admin/proposals/${selected.id}/convert-to-project`, {
        method: 'POST',
      });
      const data = await res.json();
      if (data.success) {
        onToast(
          bi('Berhasil Dikonversi', 'Successfully Converted'),
          bi(
            'Proposal disetujui, proyek baru dan faktur DP telah dibuat.',
            'Proposal approved; a new project and down payment invoice have been created.'
          )
        );
        onNavigate(`/admin/projects/${data.data.project.id}`);
      } else {
        onToast(bi('Gagal', 'Failed'), data.error || bi('Terjadi kesalahan.', 'Something went wrong.'));
      }
    } catch (err: any) {
      onToast(bi('Terjadi Kesalahan', 'Error'), err.message);
    }
  };

  const handleSaveForm = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const url = mode === 'edit' && id ? `/api/admin/proposals/${id}` : '/api/admin/proposals';
      const method = mode === 'edit' ? 'PUT' : 'POST';

      const res = await adminFetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData),
      });

      const data = await res.json();
      if (data.success) {
        onToast(
          bi('Berhasil', 'Success'),
          mode === 'edit'
            ? bi('Proposal diperbarui', 'Proposal updated')
            : bi('Proposal penawaran dibuat', 'Quotation proposal created')
        );
        onNavigate('/admin/proposals');
      }
    } catch (err: any) {
      onToast(bi('Terjadi Kesalahan', 'Error'), err.message);
    }
  };

  const handleDelete = async (proposalId: string) => {
    if (!confirm(bi('Hapus proposal penawaran ini?', 'Delete this quotation proposal?'))) return;
    try {
      const res = await adminFetch(`/api/admin/proposals/${proposalId}`, {
        method: 'DELETE',
      });
      const data = await res.json();
      if (data.success) {
        onToast(bi('Terhapus', 'Deleted'), bi('Proposal telah dihapus', 'Proposal has been deleted'));
        if (mode === 'detail') {
          onNavigate('/admin/proposals');
        } else {
          fetchList();
        }
      }
    } catch (err: any) {
      onToast(bi('Terjadi Kesalahan', 'Error'), err.message);
    }
  };

  if (loading) {
    return (
      <div className="flex justify-center items-center py-24">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue"></div>
      </div>
    );
  }

  // FORM VIEW
  if (mode === 'new' || mode === 'edit') {
    return (
      <div className="max-w-4xl mx-auto space-y-6">
        <div className="flex items-center justify-between">
          <h2 className="font-heading font-extrabold text-2xl text-navy">
            {mode === 'new'
              ? bi('Buat Proposal Penawaran Harga Baru', 'Create New Quotation Proposal')
              : bi(`Edit Proposal ${formData.title}`, `Edit Proposal ${formData.title}`)}
          </h2>
          <button
            onClick={() => onNavigate('/admin/proposals')}
            className="text-xs font-mono text-neutral-muted hover:text-navy cursor-pointer"
          >
            &larr; {bi('Batal & Kembali', 'Cancel & Back')}
          </button>
        </div>

        <form onSubmit={handleSaveForm} className="bg-white p-6 sm:p-8 rounded-2xl border border-slate-200 shadow-xs space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-navy mb-1">
                {bi('Pilih Klien Sasaran *', 'Select Target Client *')}
              </label>
              <select
                required
                value={formData.clientId || ''}
                onChange={(e) => {
                  const selClient = clients.find((c) => c.id === e.target.value);
                  setFormData({
                    ...formData,
                    clientId: e.target.value,
                    clientName: selClient?.name || '',
                    clientCompany: selClient?.company || '',
                  });
                }}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:border-blue outline-none"
              >
                <option value="">{bi('-- Pilih Klien Terdaftar --', '-- Select Registered Client --')}</option>
                {clients.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.company} (PIC: {c.name})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-navy mb-1">
                {bi('Judul Penawaran / Proyek *', 'Proposal / Project Title *')}
              </label>
              <input
                type="text"
                required
                value={formData.title || ''}
                onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                placeholder={bi('Contoh: Pembaruan Platform OmniCommerce', 'e.g. OmniCommerce Platform Revamp')}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:border-blue outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-navy mb-1">
              {bi('Ringkasan Eksekutif', 'Executive Summary')}
            </label>
            <textarea
              rows={3}
              value={formData.summary || ''}
              onChange={(e) => setFormData({ ...formData, summary: e.target.value })}
              placeholder={bi(
                'Jelaskan nilai tambah dan arsitektur inti solusi...',
                'Describe the value proposition and core solution architecture...'
              )}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:border-blue outline-none"
            ></textarea>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-navy mb-1">
                {bi('Total Nilai Kontrak (Rp)', 'Total Contract Value (IDR)')}
              </label>
              <input
                type="number"
                required
                value={formData.totalPrice || 0}
                onChange={(e) => {
                  const val = Number(e.target.value) || 0;
                  setFormData({
                    ...formData,
                    totalPrice: val,
                    paymentTerms: {
                      dpPercentage: 50,
                      dpAmount: val * 0.5,
                      terminPercentage: 30,
                      terminAmount: val * 0.3,
                      settlementPercentage: 20,
                      settlementAmount: val * 0.2,
                      description: 'DP 50%, Termin 30%, Pelunasan 20%',
                    },
                  });
                }}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:border-blue outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-navy mb-1">
                {bi('Estimasi Waktu Pengerjaan', 'Estimated Timeline')}
              </label>
              <input
                type="text"
                value={formData.timeline || ''}
                onChange={(e) => setFormData({ ...formData, timeline: e.target.value })}
                placeholder={bi('Contoh: 30 Hari Kerja', 'e.g. 30 Business Days')}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:border-blue outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-navy mb-1">
                {bi('Status Penawaran', 'Proposal Status')}
              </label>
              <select
                value={formData.status || 'Terkirim'}
                onChange={(e) => setFormData({ ...formData, status: e.target.value as any })}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:border-blue outline-none"
              >
                <option value="Draft">{translateStatus('Draft')}</option>
                <option value="Terkirim">{translateStatus('Terkirim')}</option>
                <option value="Revisi Klien">{translateStatus('Revisi Klien')}</option>
                <option value="Disetujui">{translateStatus('Disetujui')}</option>
                <option value="Dikonversi ke Proyek">{translateStatus('Dikonversi ke Proyek')}</option>
              </select>
            </div>
          </div>

          <div className="p-4 bg-ice rounded-xl border border-slate-200 space-y-2">
            <span className="text-xs font-mono font-semibold text-navy block">
              {bi(
                'Skema Termin Pembayaran Otomatis (50% / 30% / 20%)',
                'Automated Payment Milestone Terms (50% / 30% / 20%)'
              )}
            </span>
            <div className="grid grid-cols-3 gap-3 text-xs font-mono">
              <div className="bg-white p-2.5 rounded-lg border border-slate-200">
                <span className="text-slate-400 block text-[10px]">
                  {bi('Uang Muka Tahap 1 (50%)', 'Down Payment Stage 1 (50%)')}
                </span>
                <span className="font-bold text-navy">
                  {formatCurrency(formData.totalPrice ? formData.totalPrice * 0.5 : 0)}
                </span>
              </div>
              <div className="bg-white p-2.5 rounded-lg border border-slate-200">
                <span className="text-slate-400 block text-[10px]">
                  {bi('Termin 2 (30%)', 'Installment 2 (30%)')}
                </span>
                <span className="font-bold text-navy">
                  {formatCurrency(formData.totalPrice ? formData.totalPrice * 0.3 : 0)}
                </span>
              </div>
              <div className="bg-white p-2.5 rounded-lg border border-slate-200">
                <span className="text-slate-400 block text-[10px]">
                  {bi('Pelunasan Akhir (20%)', 'Final Settlement (20%)')}
                </span>
                <span className="font-bold text-navy">
                  {formatCurrency(formData.totalPrice ? formData.totalPrice * 0.2 : 0)}
                </span>
              </div>
            </div>
          </div>

          <div className="flex justify-end gap-3 pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={() => onNavigate('/admin/proposals')}
              className="px-4 py-2 rounded-lg text-xs font-mono text-slate-500 hover:text-navy cursor-pointer"
            >
              {bi('Batal', 'Cancel')}
            </button>
            <button
              type="submit"
              className="bg-blue hover:bg-blue-hover text-white text-xs font-semibold px-6 py-2.5 rounded-lg shadow-xs cursor-pointer"
            >
              {bi('Simpan Proposal Penawaran', 'Save Quotation Proposal')}
            </button>
          </div>
        </form>
      </div>
    );
  }

  // DETAIL VIEW
  if (mode === 'detail' && selected) {
    return (
      <div className="max-w-5xl mx-auto space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="font-mono text-xs text-blue bg-blue-soft px-2.5 py-0.5 rounded font-semibold border border-blue-border">
                {selected.id}
              </span>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-amber-50 text-amber-700 border border-amber-200">
                {translateStatus(selected.status)}
              </span>
            </div>
            <h2 className="font-heading font-extrabold text-2xl text-navy">
              {selected.title}
            </h2>
            <span className="text-xs text-slate-500">
              {bi('Klien:', 'Client:')} {selected.clientCompany} ({selected.clientName})
            </span>
          </div>

          <div className="flex items-center gap-2">
            {selected.status !== 'Dikonversi ke Proyek' && (
              <button
                onClick={handleConvertToProject}
                className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold px-4 py-2 rounded-lg shadow-xs cursor-pointer flex items-center gap-1.5"
              >
                <span className="material-symbols-outlined text-sm">rocket_launch</span>
                <span>{bi('Setujui & Konversi ke Proyek Aktif', 'Approve & Convert to Active Project')}</span>
              </button>
            )}
            <button
              onClick={() => onNavigate(`/admin/proposals/${selected.id}/edit`)}
              className="px-3 py-2 rounded-lg bg-white border border-slate-200 text-xs font-semibold text-navy hover:bg-slate-50 cursor-pointer"
            >
              {bi('Ubah', 'Edit')}
            </button>
            <button
              onClick={() => handleDelete(selected.id)}
              className="px-3 py-2 rounded-lg bg-red-50 text-red-600 text-xs font-semibold hover:bg-red-100 cursor-pointer"
            >
              {bi('Hapus', 'Delete')}
            </button>
            <button
              onClick={() => onNavigate('/admin/proposals')}
              className="px-3 py-2 rounded-lg bg-slate-100 text-slate-700 text-xs font-semibold hover:bg-slate-200 cursor-pointer"
            >
              &larr; {bi('Kembali', 'Back')}
            </button>
          </div>
        </div>

        {/* Financial Highlights */}
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs space-y-4">
          <h3 className="font-heading font-bold text-base text-navy">
            {bi('Struktur Pembiayaan & Termin', 'Pricing & Payment Terms Structure')}
          </h3>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs font-mono">
            <div className="p-3 bg-blue-50 rounded-xl border border-blue-200">
              <span className="text-blue block uppercase text-[10px] font-bold">
                {bi('Total Penawaran', 'Total Quotation')}
              </span>
              <span className="text-navy font-extrabold text-base block mt-0.5">
                {formatCurrency(selected.totalPrice || 0)}
              </span>
            </div>
            <div className="p-3 bg-ice rounded-xl border border-slate-100">
              <span className="text-slate-400 block uppercase text-[10px]">
                {bi('Uang Muka Awal (50%)', 'Kickoff Deposit (50%)')}
              </span>
              <span className="text-navy font-bold block mt-0.5">
                {formatCurrency(selected.paymentTerms?.dpAmount || selected.totalPrice * 0.5)}
              </span>
            </div>
            <div className="p-3 bg-ice rounded-xl border border-slate-100">
              <span className="text-slate-400 block uppercase text-[10px]">
                {bi('Termin 2 (30%)', 'Installment 2 (30%)')}
              </span>
              <span className="text-navy font-bold block mt-0.5">
                {formatCurrency(selected.paymentTerms?.terminAmount || selected.totalPrice * 0.3)}
              </span>
            </div>
            <div className="p-3 bg-ice rounded-xl border border-slate-100">
              <span className="text-slate-400 block uppercase text-[10px]">
                {bi('Pelunasan BAST (20%)', 'Handover Settlement (20%)')}
              </span>
              <span className="text-navy font-bold block mt-0.5">
                {formatCurrency(selected.paymentTerms?.settlementAmount || selected.totalPrice * 0.2)}
              </span>
            </div>
          </div>
        </div>

        {/* Scope of Work & Deliverables */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs space-y-3">
            <h3 className="font-heading font-bold text-base text-navy">
              {bi('Ruang Lingkup Kerja', 'Scope of Work')}
            </h3>
            <ul className="space-y-2 text-xs text-slate-700">
              {(selected.scopeOfWork || []).map((s, i) => (
                <li key={i} className="flex items-start gap-2">
                  <span className="material-symbols-outlined text-blue text-base">check</span>
                  <span>{s}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs space-y-3">
            <h3 className="font-heading font-bold text-base text-navy">
              {bi('Hasil Kerja Utama', 'Key Deliverables')}
            </h3>
            <ul className="space-y-2 text-xs text-slate-700">
              {(selected.deliverables || []).map((d, i) => (
                <li key={i} className="flex items-start gap-2">
                  <span className="material-symbols-outlined text-emerald-600 text-base">verified</span>
                  <span>{d}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    );
  }

  // LIST VIEW
  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-heading font-extrabold text-2xl text-navy">
            {bi('Proposal & Penawaran Harga', 'Proposals & Quotations')}
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            {bi(
              'Dokumen penawaran teknis, struktur biaya, dan kesepakatan termin.',
              'Technical proposal documents, pricing structures, and payment milestone agreements.'
            )}
          </p>
        </div>
        <button
          onClick={() => onNavigate('/admin/proposals/new')}
          className="inline-flex items-center gap-1.5 bg-blue hover:bg-blue-hover text-white text-xs font-semibold px-4 py-2.5 rounded-xl shadow-xs cursor-pointer"
        >
          <span className="material-symbols-outlined text-base">add</span>
          <span>{bi('Buat Proposal', 'Create Proposal')}</span>
        </button>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-ice border-b border-slate-200 text-slate-500 font-mono uppercase text-[10px]">
              <tr>
                <th className="p-3.5">ID</th>
                <th className="p-3.5">{bi('Judul & Klien', 'Title & Client')}</th>
                <th className="p-3.5">{bi('Nilai Penawaran', 'Proposal Value')}</th>
                <th className="p-3.5">{bi('Estimasi Waktu', 'Timeline')}</th>
                <th className="p-3.5">{bi('Status', 'Status')}</th>
                <th className="p-3.5 text-right">{bi('Aksi', 'Actions')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {list.length === 0 ? (
                <tr>
                  <td colSpan={6} className="p-8 text-center text-slate-400">
                    {bi('Belum ada proposal penawaran yang dibuat.', 'No quotation proposals created yet.')}
                  </td>
                </tr>
              ) : (
                list.map((p) => (
                  <tr key={p.id} className="hover:bg-ice/50 transition-colors">
                    <td className="p-3.5 font-mono text-blue font-bold whitespace-nowrap">
                      {p.id}
                    </td>
                    <td className="p-3.5">
                      <span className="font-semibold text-navy block text-sm">{p.title}</span>
                      <span className="text-[11px] text-slate-500 block">
                        {p.clientCompany || p.clientName}
                      </span>
                    </td>
                    <td className="p-3.5 font-mono font-bold text-navy">
                      {formatCurrency(p.totalPrice || 0)}
                    </td>
                    <td className="p-3.5 text-slate-700">{p.timeline}</td>
                    <td className="p-3.5">
                      <span
                        className={`px-2 py-0.5 rounded-full font-mono text-[10px] font-semibold ${
                          p.status === 'Disetujui' || p.status === 'Dikonversi ke Proyek'
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            : 'bg-blue-soft text-blue border border-blue-border'
                        }`}
                      >
                        {translateStatus(p.status)}
                      </span>
                    </td>
                    <td className="p-3.5 text-right whitespace-nowrap">
                      <button
                        onClick={() => onNavigate(`/admin/proposals/${p.id}`)}
                        className="px-2.5 py-1.5 rounded-lg bg-ice hover:bg-blue hover:text-white border border-slate-200 text-xs font-semibold text-navy transition-colors cursor-pointer mr-1"
                      >
                        {bi('Detail', 'Details')}
                      </button>
                      <button
                        onClick={() => handleDelete(p.id)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 cursor-pointer"
                        title={bi('Hapus', 'Delete')}
                      >
                        <span className="material-symbols-outlined text-base">delete</span>
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
