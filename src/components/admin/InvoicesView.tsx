import React, { useState, useEffect } from 'react';
import type { Invoice, Project, Client } from '../../types';
import { adminFetch } from '../../lib/adminAuthClient';
import { useLanguage } from '../../i18n';

interface InvoicesViewProps {
  mode: 'list' | 'detail' | 'new' | 'edit';
  id?: string;
  onNavigate: (path: string) => void;
  onToast: (title: string, msg: string) => void;
  onOpenSimulation?: () => void;
}

export const InvoicesView: React.FC<InvoicesViewProps> = ({
  mode,
  id,
  onNavigate,
  onToast,
}) => {
  const { bi, translateStatus, formatCurrency, formatDate } = useLanguage();
  const [list, setList] = useState<Invoice[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [clients, setClients] = useState<Client[]>([]);
  const [selected, setSelected] = useState<Invoice | null>(null);
  const [loading, setLoading] = useState(true);

  // Form
  const [formData, setFormData] = useState<Partial<Invoice>>({
    clientId: '',
    clientName: '',
    projectId: '',
    projectTitle: '',
    title: '',
    type: 'Termin Berkala',
    amount: 5000000,
    dueDate: '2026-11-28',
    status: 'Menunggu Pembayaran',
  });

  // Staged / Partial Payment Form
  const [partialAmount, setPartialAmount] = useState<string>('');
  const [partialMethod, setPartialMethod] = useState('Transfer Bank BCA');
  const [partialStageLabel, setPartialStageLabel] = useState('');
  const [partialNotes, setPartialNotes] = useState('');
  const [recordingPayment, setRecordingPayment] = useState(false);

  const invoiceTypeLabel = (rawType: string | undefined) => {
    const map: Record<string, [string, string]> = {
      'DP (Down Payment)': ['Uang Muka (DP)', 'Down Payment (DP)'],
      'Termin Berkala': ['Termin Berkala', 'Milestone Installment'],
      'Pelunasan Akhir': ['Pelunasan Akhir', 'Final Settlement'],
      'Maintenance Bulanan': ['Pemeliharaan Bulanan', 'Monthly Maintenance'],
    };
    if (!rawType) return '-';
    const entry = map[rawType];
    return entry ? bi(entry[0], entry[1]) : rawType;
  };

  const fetchList = async () => {
    setLoading(true);
    try {
      const res = await adminFetch('/api/admin/invoices');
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

  const fetchProjectsAndClients = async () => {
    try {
      const [pRes, cRes] = await Promise.all([
        adminFetch('/api/admin/projects'),
        adminFetch('/api/admin/clients'),
      ]);
      const pData = await pRes.json();
      const cData = await cRes.json();
      if (pData.success) setProjects(pData.data || []);
      if (cData.success) setClients(cData.data || []);
    } catch (err) {
      console.error(err);
    }
  };

  const fetchDetail = async (invId: string) => {
    setLoading(true);
    try {
      const res = await adminFetch(`/api/admin/invoices/${invId}`);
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
    fetchProjectsAndClients();
    if (mode === 'list') {
      fetchList();
    } else if (id && (mode === 'detail' || mode === 'edit')) {
      fetchDetail(id);
    } else {
      setLoading(false);
    }
  }, [mode, id]);

  const handleMarkPaid = async () => {
    if (!selected) return;
    try {
      const res = await adminFetch(`/api/admin/invoices/${selected.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          status: 'Lunas',
          paymentDate: new Date().toISOString(),
          paymentMethod: 'Transfer Bank Manual / Verifikasi Internal',
        }),
      });
      const data = await res.json();
      if (data.success) {
        setSelected(data.data);
        onToast(
          bi('Status Diperbarui', 'Status Updated'),
          bi('Tagihan telah ditandai lunas.', 'Invoice has been marked as paid.')
        );
      }
    } catch (err: any) {
      onToast(bi('Terjadi Kesalahan', 'Error'), err.message);
    }
  };

  const handleRecordPartialPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected || recordingPayment) return;
    const numericAmount = Math.round(Number(partialAmount) || 0);
    if (numericAmount <= 0) {
      onToast(
        bi('Nominal Tidak Valid', 'Invalid Amount'),
        bi('Masukkan nominal pembayaran bersih lebih dari Rp 0.', 'Enter a net payment amount greater than IDR 0.')
      );
      return;
    }
    setRecordingPayment(true);
    try {
      const res = await adminFetch(`/api/admin/invoices/${selected.id}/record-payment`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          amount: numericAmount,
          paymentMethod: partialMethod,
          stageLabel: partialStageLabel.trim() || undefined,
          notes: partialNotes.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (res.ok && data.success && data.data?.invoice) {
        setSelected(data.data.invoice);
        setPartialAmount('');
        setPartialStageLabel('');
        setPartialNotes('');
        onToast(
          bi('Pembayaran Dicatat', 'Payment Recorded'),
          data.message || bi('Pembayaran bertahap berhasil dicatat.', 'Staged payment has been recorded.')
        );
      } else {
        onToast(bi('Gagal', 'Failed'), data.error || bi('Gagal mencatat pembayaran.', 'Failed to record payment.'));
      }
    } catch (err: any) {
      onToast(bi('Terjadi Kesalahan', 'Error'), err.message);
    } finally {
      setRecordingPayment(false);
    }
  };

  const handleSaveForm = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const url = mode === 'edit' && id ? `/api/admin/invoices/${id}` : '/api/admin/invoices';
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
            ? bi('Tagihan diperbarui', 'Invoice updated')
            : bi('Tagihan baru dibuat', 'New invoice created')
        );
        onNavigate('/admin/invoices');
      }
    } catch (err: any) {
      onToast(bi('Terjadi Kesalahan', 'Error'), err.message);
    }
  };

  const handleDelete = async (invId: string) => {
    if (!confirm(bi('Hapus tagihan ini?', 'Delete this invoice?'))) return;
    try {
      const res = await adminFetch(`/api/admin/invoices/${invId}`, {
        method: 'DELETE',
      });
      const data = await res.json();
      if (data.success) {
        onToast(bi('Terhapus', 'Deleted'), bi('Tagihan telah dihapus', 'Invoice has been deleted'));
        if (mode === 'detail') {
          onNavigate('/admin/invoices');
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
              ? bi('Terbitkan Tagihan Baru', 'Issue New Invoice')
              : bi(`Edit Tagihan ${formData.title}`, `Edit Invoice ${formData.title}`)}
          </h2>
          <button
            onClick={() => onNavigate('/admin/invoices')}
            className="text-xs font-mono text-neutral-muted hover:text-navy cursor-pointer"
          >
            &larr; {bi('Batal & Kembali', 'Cancel & Back')}
          </button>
        </div>

        <form onSubmit={handleSaveForm} className="bg-white p-6 sm:p-8 rounded-2xl border border-slate-200 shadow-xs space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-navy mb-1">
                {bi('Pilih Klien *', 'Select Client *')}
              </label>
              <select
                required
                value={formData.clientId || ''}
                onChange={(e) => {
                  const sel = clients.find((c) => c.id === e.target.value);
                  setFormData({
                    ...formData,
                    clientId: e.target.value,
                    clientName: sel?.company || sel?.name || '',
                  });
                }}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:border-blue outline-none"
              >
                <option value="">{bi('-- Pilih Klien --', '-- Select Client --')}</option>
                {clients.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.company} (PIC: {c.name})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-navy mb-1">
                {bi('Pilih Proyek Terkait', 'Select Related Project')}
              </label>
              <select
                value={formData.projectId || ''}
                onChange={(e) => {
                  const sel = projects.find((p) => p.id === e.target.value);
                  setFormData({
                    ...formData,
                    projectId: e.target.value,
                    projectTitle: sel?.title || '',
                  });
                }}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:border-blue outline-none"
              >
                <option value="">{bi('-- Pilih Proyek --', '-- Select Project --')}</option>
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.title}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-navy mb-1">
                {bi('Judul Tagihan / Termin *', 'Invoice / Installment Title *')}
              </label>
              <input
                type="text"
                required
                value={formData.title || ''}
                onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                placeholder={bi('Contoh: DP Tahap 1 (50%) - Kickoff', 'e.g. Stage 1 Deposit (50%) - Kickoff')}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:border-blue outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-navy mb-1">
                {bi('Tipe Tagihan', 'Invoice Type')}
              </label>
              <select
                value={formData.type || 'Termin Berkala'}
                onChange={(e) => setFormData({ ...formData, type: e.target.value as any })}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:border-blue outline-none"
              >
                <option value="DP (Down Payment)">{invoiceTypeLabel('DP (Down Payment)')}</option>
                <option value="Termin Berkala">{invoiceTypeLabel('Termin Berkala')}</option>
                <option value="Pelunasan Akhir">{invoiceTypeLabel('Pelunasan Akhir')}</option>
                <option value="Maintenance Bulanan">{invoiceTypeLabel('Maintenance Bulanan')}</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-navy mb-1">
                {bi('Jumlah Nominal (Rp) *', 'Amount (IDR) *')}
              </label>
              <input
                type="number"
                required
                value={formData.amount || 0}
                onChange={(e) => setFormData({ ...formData, amount: Number(e.target.value) || 0 })}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:border-blue outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-navy mb-1">
                {bi('Jatuh Tempo', 'Due Date')}
              </label>
              <input
                type="date"
                value={formData.dueDate || ''}
                onChange={(e) => setFormData({ ...formData, dueDate: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:border-blue outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-navy mb-1">
                {bi('Status Pembayaran', 'Payment Status')}
              </label>
              <select
                value={formData.status || 'Menunggu Pembayaran'}
                onChange={(e) => setFormData({ ...formData, status: e.target.value as any })}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:border-blue outline-none"
              >
                <option value="Menunggu Pembayaran">{translateStatus('Menunggu Pembayaran')}</option>
                <option value="Lunas">{translateStatus('Lunas')}</option>
                <option value="Terlambat">{translateStatus('Terlambat')}</option>
                <option value="Dibatalkan">{translateStatus('Dibatalkan')}</option>
                <option value="Refund">{translateStatus('Refund')}</option>
              </select>
            </div>
          </div>

          <div className="flex justify-end gap-3 pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={() => onNavigate('/admin/invoices')}
              className="px-4 py-2 rounded-lg text-xs font-mono text-slate-500 hover:text-navy cursor-pointer"
            >
              {bi('Batal', 'Cancel')}
            </button>
            <button
              type="submit"
              className="bg-blue hover:bg-blue-hover text-white text-xs font-semibold px-6 py-2.5 rounded-lg shadow-xs cursor-pointer"
            >
              {bi('Simpan Tagihan', 'Save Invoice')}
            </button>
          </div>
        </form>
      </div>
    );
  }

  // DETAIL VIEW
  if (mode === 'detail' && selected) {
    return (
      <div className="max-w-4xl mx-auto space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="font-mono text-xs text-blue bg-blue-soft px-2.5 py-0.5 rounded font-semibold border border-blue-border">
                {selected.id}
              </span>
              <span
                className={`px-2 py-0.5 rounded-full text-[10px] font-mono font-bold ${
                  selected.status === 'Lunas'
                    ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                    : selected.status === 'Dibatalkan' || selected.status === 'Refund'
                    ? 'bg-rose-50 text-rose-700 border border-rose-200'
                    : 'bg-amber-50 text-amber-700 border border-amber-200'
                }`}
              >
                {translateStatus(selected.status)}
              </span>
              {selected.referralCode && (
                <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-indigo-50 text-indigo-700 border border-indigo-200">
                  {bi('Rujukan:', 'Referral:')} {selected.referralCode}
                </span>
              )}
            </div>
            <h2 className="font-heading font-extrabold text-2xl text-navy">
              {selected.title}
            </h2>
            <span className="text-xs text-slate-500">
              {bi('Klien:', 'Client:')} {selected.clientName}{' '}
              {selected.projectTitle && `• ${bi('Proyek:', 'Project:')} ${selected.projectTitle}`}
            </span>
          </div>

          <div className="flex items-center gap-2">
            {selected.status !== 'Lunas' && (
              <button
                onClick={handleMarkPaid}
                className="px-3 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shadow-xs cursor-pointer"
              >
                {bi('Tandai Lunas', 'Mark as Paid')}
              </button>
            )}
            <button
              onClick={() => onNavigate(`/admin/invoices/${selected.id}/edit`)}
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
              onClick={() => onNavigate('/admin/invoices')}
              className="px-3 py-2 rounded-lg bg-slate-100 text-slate-700 text-xs font-semibold hover:bg-slate-200 cursor-pointer"
            >
              &larr; {bi('Kembali', 'Back')}
            </button>
          </div>
        </div>

        {/* Invoice Summary Card */}
        <div className="bg-white p-6 sm:p-8 rounded-2xl border border-slate-200 shadow-xs space-y-6">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs font-mono">
            <div className="p-3 bg-ice rounded-xl border border-slate-100">
              <span className="text-slate-400 block uppercase text-[10px]">
                {bi('Nominal Tagihan', 'Invoice Amount')}
              </span>
              <span className="text-navy font-extrabold text-lg block mt-0.5">
                {formatCurrency(selected.amount || 0)}
              </span>
            </div>
            <div className="p-3 bg-ice rounded-xl border border-slate-100">
              <span className="text-slate-400 block uppercase text-[10px]">
                {bi('Tipe Termin', 'Installment Type')}
              </span>
              <span className="text-navy font-bold block mt-0.5">{invoiceTypeLabel(selected.type)}</span>
            </div>
            <div className="p-3 bg-ice rounded-xl border border-slate-100">
              <span className="text-slate-400 block uppercase text-[10px]">
                {bi('Jatuh Tempo', 'Due Date')}
              </span>
              <span className="text-navy font-bold block mt-0.5">{selected.dueDate || '-'}</span>
            </div>
            <div className="p-3 bg-ice rounded-xl border border-slate-100">
              <span className="text-slate-400 block uppercase text-[10px]">
                {bi('Metode Pembayaran', 'Payment Method')}
              </span>
              <span className="text-navy font-bold block mt-0.5">
                {selected.paymentMethod || bi('Transfer Bank Manual', 'Manual Bank Transfer')}
              </span>
            </div>
          </div>

          {/* Pencatatan Tagihan Manual */}
          <div className="p-6 rounded-xl bg-slate-50 border border-slate-200 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <span className="text-xs font-mono font-bold text-navy uppercase flex items-center gap-1.5">
                  <span className="material-symbols-outlined text-sm text-blue">account_balance</span>
                  <span>
                    {bi('Metode Tagihan Administratif (Transfer Bank Manual)', 'Administrative Billing Method (Manual Bank Transfer)')}
                  </span>
                </span>
                <p className="text-xs text-slate-600 mt-1">
                  {bi(
                    'Tagihan diterbitkan sebagai dokumen resmi. Pembayaran dilakukan klien melalui transfer ke rekening perusahaan dan diverifikasi secara manual oleh tim Keuangan/Admin.',
                    'Invoices are issued as official billing documents. Clients pay via bank transfer to the company account and payments are verified manually by the Finance/Admin team.'
                  )}
                </p>
              </div>
              <div className="flex items-center gap-2">
                {selected.status !== 'Lunas' && (
                  <button
                    onClick={handleMarkPaid}
                    className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold px-4 py-2 rounded-lg cursor-pointer shadow-xs flex items-center gap-1.5"
                  >
                    <span className="material-symbols-outlined text-sm">verified</span>
                    <span>{bi('Tandai Lunas Manual', 'Mark Paid Manually')}</span>
                  </button>
                )}
              </div>
            </div>

            <div className="p-4 bg-white rounded-xl border border-slate-200 text-xs text-slate-700 space-y-2 font-mono">
              <div className="flex flex-col sm:flex-row sm:justify-between gap-1">
                <span className="text-slate-400">{bi('Rekening Tujuan:', 'Destination Account:')}</span>
                <span className="text-navy font-bold">BCA 8820-192-888 a.n. PT SMART TECH REKAYASA DIGITAL</span>
              </div>
              <div className="flex flex-col sm:flex-row sm:justify-between gap-1">
                <span className="text-slate-400">
                  {bi('Total Pembayaran Bersih Diterima:', 'Total Net Payment Received:')}
                </span>
                <span className="text-emerald-700 font-bold">
                  {formatCurrency(selected.paidAmount ?? (selected.status === 'Lunas' ? selected.amount : 0))} / {formatCurrency(selected.amount || 0)}
                </span>
              </div>
              <div className="flex flex-col sm:flex-row sm:justify-between gap-1">
                <span className="text-slate-400">{bi('Status Administrasi:', 'Administrative Status:')}</span>
                <span className="text-blue font-semibold">
                  {selected.status === 'Lunas'
                    ? bi('Lunas (Verifikasi Manual Diterima)', 'Paid (Manually Verified)')
                    : translateStatus(selected.status)}
                </span>
              </div>
              {(selected.paidAt || selected.paymentDate) && (
                <div className="flex flex-col sm:flex-row sm:justify-between gap-1">
                  <span className="text-slate-400">{bi('Tanggal Pelunasan:', 'Settlement Date:')}</span>
                  <span className="text-slate-700">
                    {formatDate(selected.paidAt || selected.paymentDate || '', {
                      day: '2-digit',
                      month: 'short',
                      year: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </span>
                </div>
              )}
            </div>

            {selected.status !== 'Lunas' && selected.status !== 'Dibatalkan' && selected.status !== 'Refund' && (
              <form
                onSubmit={handleRecordPartialPayment}
                className="p-4 bg-white rounded-xl border border-blue-200 space-y-3"
              >
                <span className="text-xs font-semibold text-navy block">
                  {bi(
                    'Catat Pembayaran Bertahap / Termin Diterima (Otomatis Hitung Komisi Rujukan)',
                    'Record Staged / Installment Payment Received (Auto-calculates Referral Commission)'
                  )}
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                  <div>
                    <label className="block font-semibold text-slate-600 mb-1">
                      {bi('Nominal Diterima (Rp) *', 'Amount Received (IDR) *')}
                    </label>
                    <input
                      type="number"
                      required
                      min={1}
                      max={Math.max(1, (selected.amount || 0) - (selected.paidAmount || 0))}
                      value={partialAmount}
                      onChange={(e) => setPartialAmount(e.target.value)}
                      placeholder={bi('Contoh: 5000000', 'e.g. 5000000')}
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 font-mono text-navy"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-600 mb-1">
                      {bi('Tahap Pembayaran', 'Payment Stage')}
                    </label>
                    <input
                      type="text"
                      value={partialStageLabel}
                      onChange={(e) => setPartialStageLabel(e.target.value)}
                      placeholder={bi('Misal: DP Tahap 1', 'e.g. Stage 1 Deposit')}
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 text-navy"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-600 mb-1">
                      {bi('Metode', 'Method')}
                    </label>
                    <input
                      type="text"
                      value={partialMethod}
                      onChange={(e) => setPartialMethod(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 text-navy"
                    />
                  </div>
                </div>
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <input
                    type="text"
                    value={partialNotes}
                    onChange={(e) => setPartialNotes(e.target.value)}
                    placeholder={bi('Catatan referensi transfer (opsional)', 'Transfer reference note (optional)')}
                    className="flex-1 px-3 py-2 rounded-lg border border-slate-200 text-xs text-navy"
                  />
                  <button
                    type="submit"
                    disabled={recordingPayment}
                    className="px-4 py-2 rounded-lg bg-[#2F70F2] hover:bg-[#255ED4] disabled:opacity-60 text-white text-xs font-semibold cursor-pointer shrink-0"
                  >
                    {recordingPayment
                      ? bi('Menyimpan...', 'Saving...')
                      : bi('Simpan Pembayaran Bertahap', 'Save Staged Payment')}
                  </button>
                </div>
              </form>
            )}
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
            {bi('Tagihan & Pembayaran Termin', 'Invoices & Milestone Payments')}
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            {bi(
              'Penerbitan tagihan uang muka, termin milestone, pelunasan, dan pencatatan pembayaran administratif manual.',
              'Issuance of deposit invoices, milestone installments, final settlements, and manual administrative billing records.'
            )}
          </p>
        </div>
        <button
          onClick={() => onNavigate('/admin/invoices/new')}
          className="inline-flex items-center gap-1.5 bg-blue hover:bg-blue-hover text-white text-xs font-semibold px-4 py-2.5 rounded-xl shadow-xs cursor-pointer"
        >
          <span className="material-symbols-outlined text-base">add</span>
          <span>{bi('Terbitkan Tagihan', 'Issue Invoice')}</span>
        </button>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-ice border-b border-slate-200 text-slate-500 font-mono uppercase text-[10px]">
              <tr>
                <th className="p-3.5">{bi('ID Tagihan', 'Invoice ID')}</th>
                <th className="p-3.5">{bi('Judul & Klien', 'Title & Client')}</th>
                <th className="p-3.5">{bi('Nominal', 'Amount')}</th>
                <th className="p-3.5">{bi('Jatuh Tempo', 'Due Date')}</th>
                <th className="p-3.5">{bi('Status', 'Status')}</th>
                <th className="p-3.5">{bi('Metode Tagihan', 'Payment Method')}</th>
                <th className="p-3.5 text-right">{bi('Aksi', 'Actions')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {list.length === 0 ? (
                <tr>
                  <td colSpan={7} className="p-8 text-center text-slate-400">
                    {bi('Belum ada tagihan yang dibuat.', 'No invoices created yet.')}
                  </td>
                </tr>
              ) : (
                list.map((inv) => (
                  <tr key={inv.id} className="hover:bg-ice/50 transition-colors">
                    <td className="p-3.5 font-mono text-blue font-bold whitespace-nowrap">
                      {inv.id}
                    </td>
                    <td className="p-3.5">
                      <span className="font-semibold text-navy block text-sm">{inv.title}</span>
                      <span className="text-[11px] text-slate-500 block">
                        {inv.clientName}
                        {inv.referralCode ? ` · Ref: ${inv.referralCode}` : ''}
                      </span>
                    </td>
                    <td className="p-3.5 font-mono font-bold text-navy">
                      {formatCurrency(inv.amount || 0)}
                    </td>
                    <td className="p-3.5 font-mono text-slate-700">{inv.dueDate || '-'}</td>
                    <td className="p-3.5">
                      <span
                        className={`px-2 py-0.5 rounded-full font-mono text-[10px] font-semibold ${
                          inv.status === 'Lunas'
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            : 'bg-amber-50 text-amber-700 border border-amber-200'
                        }`}
                      >
                        {translateStatus(inv.status)}
                      </span>
                    </td>
                    <td className="p-3.5 font-mono text-[11px] text-slate-600">
                      {inv.paymentMethod || bi('Transfer Bank Manual', 'Manual Bank Transfer')}
                    </td>
                    <td className="p-3.5 text-right whitespace-nowrap">
                      <button
                        onClick={() => onNavigate(`/admin/invoices/${inv.id}`)}
                        className="px-2.5 py-1.5 rounded-lg bg-ice hover:bg-blue hover:text-white border border-slate-200 text-xs font-semibold text-navy transition-colors cursor-pointer mr-1"
                      >
                        {bi('Detail', 'Details')}
                      </button>
                      <button
                        onClick={() => handleDelete(inv.id)}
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
