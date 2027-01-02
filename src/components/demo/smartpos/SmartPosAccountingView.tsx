import React, { useMemo, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import {
  formatDateTimeID,
  formatRupiah,
  type SmartPosAccount,
  type SmartPosJournalEntry,
} from './smartposData';

interface SmartPosAccountingViewProps {
  merchantId: string;
  accounts: SmartPosAccount[];
  journals: SmartPosJournalEntry[];
  onAddJournal: (entry: SmartPosJournalEntry) => void;
  showToast: (msg: string) => void;
}

type AccountingTab = 'jurnal' | 'buku-besar' | 'piutang' | 'hutang' | 'laba-rugi' | 'neraca' | 'coa';

interface ArApItem {
  id: string;
  merchantId: string;
  invoiceNo: string;
  party: string;
  dueDate: string; // DD/MM/YYYY
  amount: number;
  status: 'Belum Lunas' | 'Lunas';
}

const AR_STORAGE_KEY = 'smartpos_demo_ar_v1';
const AP_STORAGE_KEY = 'smartpos_demo_ap_v1';

const DEFAULT_AR: ArApItem[] = [
  { id: 'ar-1', merchantId: 'm-malang-01', invoiceNo: 'AR-202701-01', party: 'PT Nusantara Kreatif (Catering Kantor)', dueDate: '15/01/2027', amount: 850000, status: 'Belum Lunas' },
  { id: 'ar-2', merchantId: 'm-malang-01', invoiceNo: 'AR-202701-02', party: 'Hotel Senja Malang (Supply Biji Kopi)', dueDate: '20/01/2027', amount: 1250000, status: 'Belum Lunas' },
  { id: 'ar-3', merchantId: 'm-sby-02', invoiceNo: 'AR-202701-S01', party: 'CV Graha Mitra (Coffee Break Seminar)', dueDate: '18/01/2027', amount: 940000, status: 'Belum Lunas' },
];

const DEFAULT_AP: ArApItem[] = [
  { id: 'ap-1', merchantId: 'm-malang-01', invoiceNo: 'AP-202701-01', party: 'Roastery Ijen Mandiri (Biji Arabika)', dueDate: '12/01/2027', amount: 1650000, status: 'Belum Lunas' },
  { id: 'ap-2', merchantId: 'm-malang-01', invoiceNo: 'AP-202701-02', party: 'CV Kemasan Prima (Cup & Lid)', dueDate: '22/01/2027', amount: 620000, status: 'Belum Lunas' },
  { id: 'ap-3', merchantId: 'm-sby-02', invoiceNo: 'AP-202701-S01', party: 'PT Susu Segar Nusantara', dueDate: '14/01/2027', amount: 780000, status: 'Belum Lunas' },
];

function loadArAp(key: string, fallback: ArApItem[]): ArApItem[] {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : fallback;
  } catch {
    return fallback;
  }
}

export const SmartPosAccountingView: React.FC<SmartPosAccountingViewProps> = ({
  merchantId,
  accounts,
  journals,
  onAddJournal,
  showToast,
}) => {
  const [tab, setTab] = useState<AccountingTab>('jurnal');
  const [selectedAccountCode, setSelectedAccountCode] = useState<string>('1101');
  const [showManualModal, setShowManualModal] = useState(false);
  const [refInput, setRefInput] = useState('');
  const [descInput, setDescInput] = useState('');
  const [lines, setLines] = useState<Array<{ accountCode: string; debit: string; credit: string }>>([
    { accountCode: '5201', debit: '150000', credit: '0' },
    { accountCode: '1101', debit: '0', credit: '150000' },
  ]);
  const [receivables, setReceivables] = useState<ArApItem[]>(() => loadArAp(AR_STORAGE_KEY, DEFAULT_AR));
  const [payables, setPayables] = useState<ArApItem[]>(() => loadArAp(AP_STORAGE_KEY, DEFAULT_AP));
  const [newParty, setNewParty] = useState('');
  const [newAmount, setNewAmount] = useState('');
  const [newDue, setNewDue] = useState('31/01/2027');

  const saveAr = (next: ArApItem[]) => {
    setReceivables(next);
    try { window.localStorage.setItem(AR_STORAGE_KEY, JSON.stringify(next)); } catch { /* ignore */ }
  };
  const saveAp = (next: ArApItem[]) => {
    setPayables(next);
    try { window.localStorage.setItem(AP_STORAGE_KEY, JSON.stringify(next)); } catch { /* ignore */ }
  };

  const merchantAr = useMemo(() => receivables.filter((r) => r.merchantId === merchantId), [receivables, merchantId]);
  const merchantAp = useMemo(() => payables.filter((p) => p.merchantId === merchantId), [payables, merchantId]);

  const handleAddAr = (e: React.FormEvent) => {
    e.preventDefault();
    const amount = Math.round(Number(newAmount) || 0);
    if (!newParty.trim() || amount <= 0) {
      showToast('Isi nama pelanggan dan nominal piutang lebih dari Rp 0.');
      return;
    }
    const item: ArApItem = {
      id: `ar-${Date.now()}`,
      merchantId,
      invoiceNo: `AR-${String(Date.now()).slice(-6)}`,
      party: newParty.trim(),
      dueDate: newDue.trim() || '31/01/2027',
      amount,
      status: 'Belum Lunas',
    };
    saveAr([item, ...receivables]);
    onAddJournal({
      id: `jr-ar-${Date.now()}`,
      merchantId,
      date: new Date().toISOString(),
      reference: item.invoiceNo,
      description: `Piutang penjualan kredit — ${item.party}`,
      source: 'Manual',
      lines: [
        { accountCode: '1103', accountName: 'Piutang Usaha (AR)', debit: amount, credit: 0 },
        { accountCode: '4101', accountName: 'Pendapatan Penjualan', debit: 0, credit: amount },
      ],
    });
    setNewParty('');
    setNewAmount('');
    showToast(`Piutang ${item.invoiceNo} ditambahkan & jurnal otomatis tercatat.`);
  };

  const handleSettleAr = (item: ArApItem) => {
    if (item.status === 'Lunas') return;
    saveAr(receivables.map((r) => (r.id === item.id ? { ...r, status: 'Lunas' } : r)));
    onAddJournal({
      id: `jr-ar-pay-${Date.now()}`,
      merchantId,
      date: new Date().toISOString(),
      reference: `PAY-${item.invoiceNo}`,
      description: `Pelunasan piutang — ${item.party}`,
      source: 'Manual',
      lines: [
        { accountCode: '1102', accountName: 'Bank & Settlement QRIS', debit: item.amount, credit: 0 },
        { accountCode: '1103', accountName: 'Piutang Usaha (AR)', debit: 0, credit: item.amount },
      ],
    });
    showToast(`Piutang ${item.invoiceNo} ditandai Lunas & jurnal pelunasan tercatat.`);
  };

  const handleAddAp = (e: React.FormEvent) => {
    e.preventDefault();
    const amount = Math.round(Number(newAmount) || 0);
    if (!newParty.trim() || amount <= 0) {
      showToast('Isi nama supplier dan nominal hutang lebih dari Rp 0.');
      return;
    }
    const item: ArApItem = {
      id: `ap-${Date.now()}`,
      merchantId,
      invoiceNo: `AP-${String(Date.now()).slice(-6)}`,
      party: newParty.trim(),
      dueDate: newDue.trim() || '31/01/2027',
      amount,
      status: 'Belum Lunas',
    };
    saveAp([item, ...payables]);
    onAddJournal({
      id: `jr-ap-${Date.now()}`,
      merchantId,
      date: new Date().toISOString(),
      reference: item.invoiceNo,
      description: `Hutang pembelian stok — ${item.party}`,
      source: 'Manual',
      lines: [
        { accountCode: '1201', accountName: 'Persediaan Barang Dagang', debit: amount, credit: 0 },
        { accountCode: '2102', accountName: 'Hutang Usaha (AP)', debit: 0, credit: amount },
      ],
    });
    setNewParty('');
    setNewAmount('');
    showToast(`Hutang ${item.invoiceNo} ditambahkan & jurnal otomatis tercatat.`);
  };

  const handleSettleAp = (item: ArApItem) => {
    if (item.status === 'Lunas') return;
    saveAp(payables.map((p) => (p.id === item.id ? { ...p, status: 'Lunas' } : p)));
    onAddJournal({
      id: `jr-ap-pay-${Date.now()}`,
      merchantId,
      date: new Date().toISOString(),
      reference: `PAY-${item.invoiceNo}`,
      description: `Pembayaran hutang supplier — ${item.party}`,
      source: 'Manual',
      lines: [
        { accountCode: '2102', accountName: 'Hutang Usaha (AP)', debit: item.amount, credit: 0 },
        { accountCode: '1102', accountName: 'Bank & Settlement QRIS', debit: 0, credit: item.amount },
      ],
    });
    showToast(`Hutang ${item.invoiceNo} dibayar & jurnal pelunasan tercatat.`);
  };

  const merchantJournals = useMemo(
    () => journals.filter((j) => j.merchantId === merchantId),
    [journals, merchantId]
  );

  // Account balances aggregated strictly from double-entry journals
  const accountBalances = useMemo(() => {
    const map = new Map<string, { debit: number; credit: number; balance: number }>();
    for (const acc of accounts) {
      map.set(acc.code, { debit: 0, credit: 0, balance: 0 });
    }
    for (const j of merchantJournals) {
      for (const l of j.lines) {
        const cur = map.get(l.accountCode) || { debit: 0, credit: 0, balance: 0 };
        cur.debit += l.debit;
        cur.credit += l.credit;
        map.set(l.accountCode, cur);
      }
    }
    for (const acc of accounts) {
      const cur = map.get(acc.code)!;
      cur.balance =
        acc.normalBalance === 'Debit' ? cur.debit - cur.credit : cur.credit - cur.debit;
    }
    return map;
  }, [accounts, merchantJournals]);

  // Profit & Loss
  const incomeItems = accounts.filter((a) => a.type === 'Pendapatan');
  const expenseItems = accounts.filter((a) => a.type === 'Beban');
  const totalRevenue = incomeItems.reduce(
    (s, a) => s + (accountBalances.get(a.code)?.balance || 0),
    0
  );
  const totalExpense = expenseItems.reduce(
    (s, a) => s + (accountBalances.get(a.code)?.balance || 0),
    0
  );
  const netIncome = totalRevenue - totalExpense;

  // Balance Sheet
  const assetItems = accounts.filter((a) => a.type === 'Aset');
  const liabilityItems = accounts.filter((a) => a.type === 'Kewajiban');
  const equityItems = accounts.filter((a) => a.type === 'Ekuitas');
  const totalAssets = assetItems.reduce(
    (s, a) => s + (accountBalances.get(a.code)?.balance || 0),
    0
  );
  const totalLiabilities = liabilityItems.reduce(
    (s, a) => s + (accountBalances.get(a.code)?.balance || 0),
    0
  );
  const totalEquityBase = equityItems.reduce(
    (s, a) => s + (accountBalances.get(a.code)?.balance || 0),
    0
  );
  const totalLiabilitiesAndEquity = totalLiabilities + totalEquityBase + netIncome;

  // General Ledger for selected account
  const ledgerRows = useMemo(() => {
    const acc = accounts.find((a) => a.code === selectedAccountCode);
    if (!acc) return [];
    const chronological = [...merchantJournals].sort(
      (a, b) => Date.parse(a.date) - Date.parse(b.date)
    );
    let running = 0;
    const rows: Array<{
      date: string;
      reference: string;
      description: string;
      debit: number;
      credit: number;
      running: number;
    }> = [];
    for (const j of chronological) {
      for (const l of j.lines) {
        if (l.accountCode !== selectedAccountCode) continue;
        running += acc.normalBalance === 'Debit' ? l.debit - l.credit : l.credit - l.debit;
        rows.push({
          date: j.date,
          reference: j.reference,
          description: j.description,
          debit: l.debit,
          credit: l.credit,
          running,
        });
      }
    }
    return rows;
  }, [accounts, merchantJournals, selectedAccountCode]);

  const draftDebit = lines.reduce((s, l) => s + (Number(l.debit) || 0), 0);
  const draftCredit = lines.reduce((s, l) => s + (Number(l.credit) || 0), 0);
  const isDraftBalanced = draftDebit > 0 && draftDebit === draftCredit;

  const handleSaveManualJournal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isDraftBalanced) {
      showToast('Total Debit dan Kredit harus seimbang dan lebih dari Rp 0.');
      return;
    }
    const cleanLines = lines
      .map((l) => {
        const acc = accounts.find((a) => a.code === l.accountCode);
        return {
          accountCode: l.accountCode,
          accountName: acc?.name || l.accountCode,
          debit: Math.max(0, Math.round(Number(l.debit) || 0)),
          credit: Math.max(0, Math.round(Number(l.credit) || 0)),
        };
      })
      .filter((l) => l.debit > 0 || l.credit > 0);

    const entry: SmartPosJournalEntry = {
      id: `jr-man-${Date.now()}`,
      merchantId,
      date: new Date().toISOString(),
      reference: refInput.trim() || `JV-${String(Date.now()).slice(-4)}`,
      description: descInput.trim() || 'Jurnal penyesuaian manual',
      source: 'Manual',
      lines: cleanLines,
    };
    onAddJournal(entry);
    setShowManualModal(false);
    setRefInput('');
    setDescInput('');
    showToast(`Jurnal manual ${entry.reference} tersimpan (seimbang).`);
  };

  const tabs: Array<{ id: AccountingTab; label: string }> = [
    { id: 'jurnal', label: 'Jurnal Umum' },
    { id: 'buku-besar', label: 'Buku Besar' },
    { id: 'piutang', label: 'Piutang (AR)' },
    { id: 'hutang', label: 'Hutang (AP)' },
    { id: 'laba-rugi', label: 'Laba Rugi' },
    { id: 'neraca', label: 'Neraca' },
    { id: 'coa', label: 'Daftar Akun' },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Akuntansi Double-Entry</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Setiap transaksi POS, void, dan jurnal manual otomatis divalidasi seimbang (Debit = Kredit).
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowManualModal(true)}
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-[#176B50] hover:bg-[#12553F] text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          Buat Jurnal Manual
        </button>
      </div>

      {/* Segmented tabs */}
      <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg w-fit">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
              tab === t.id
                ? 'bg-white text-[#176B50] shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* TAB 1: Jurnal Umum */}
      {tab === 'jurnal' && (
        <div className="space-y-3">
          {merchantJournals.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-xl p-8 text-center text-sm text-slate-500">
              Belum ada jurnal tercatat untuk outlet ini.
            </div>
          ) : (
            merchantJournals.map((j) => {
              const sumD = j.lines.reduce((s, l) => s + l.debit, 0);
              const sumK = j.lines.reduce((s, l) => s + l.credit, 0);
              return (
                <div key={j.id} className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                  <div className="px-4 py-3 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2 bg-slate-50/60">
                    <div>
                      <div className="text-sm font-semibold text-slate-900">
                        <span className="font-mono text-[#176B50] mr-2">{j.reference}</span>
                        {j.description}
                      </div>
                      <div className="text-xs text-slate-500 mt-0.5">
                        {formatDateTimeID(j.date)} · Sumber: {j.source}
                      </div>
                    </div>
                    <div className="text-xs font-mono tabular-nums text-emerald-700 font-semibold">
                      Seimbang · {formatRupiah(sumD)}
                    </div>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs">
                      <thead className="text-slate-500 border-b border-slate-100">
                        <tr>
                          <th className="text-left py-2 px-4 font-medium">Akun</th>
                          <th className="text-right py-2 px-4 font-medium">Debit</th>
                          <th className="text-right py-2 px-4 font-medium">Kredit</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {j.lines.map((l, idx) => (
                          <tr key={`${j.id}-${idx}`} className="hover:bg-slate-50/70">
                            <td className="py-2 px-4 text-slate-800">
                              <span className="font-mono text-slate-500 mr-2">{l.accountCode}</span>
                              {l.accountName}
                            </td>
                            <td className="py-2 px-4 text-right font-mono tabular-nums text-slate-900">
                              {l.debit > 0 ? formatRupiah(l.debit) : '-'}
                            </td>
                            <td className="py-2 px-4 text-right font-mono tabular-nums text-slate-900">
                              {l.credit > 0 ? formatRupiah(l.credit) : '-'}
                            </td>
                          </tr>
                        ))}
                        <tr className="bg-slate-50/60 font-semibold text-slate-900">
                          <td className="py-2 px-4">Total</td>
                          <td className="py-2 px-4 text-right font-mono tabular-nums">{formatRupiah(sumD)}</td>
                          <td className="py-2 px-4 text-right font-mono tabular-nums">{formatRupiah(sumK)}</td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* TAB 2: Buku Besar */}
      {tab === 'buku-besar' && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="p-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <label htmlFor="ledger-account" className="text-xs font-semibold text-slate-700">
              Pilih Akun Buku Besar
            </label>
            <select
              id="ledger-account"
              value={selectedAccountCode}
              onChange={(e) => setSelectedAccountCode(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900"
            >
              {accounts.map((a) => (
                <option key={a.code} value={a.code}>
                  {a.code} — {a.name} ({a.type})
                </option>
              ))}
            </select>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-slate-50 text-slate-500 border-b border-slate-200">
                <tr>
                  <th className="text-left py-2.5 px-4 font-medium">Tanggal</th>
                  <th className="text-left py-2.5 px-4 font-medium">Referensi</th>
                  <th className="text-left py-2.5 px-4 font-medium">Keterangan</th>
                  <th className="text-right py-2.5 px-4 font-medium">Debit</th>
                  <th className="text-right py-2.5 px-4 font-medium">Kredit</th>
                  <th className="text-right py-2.5 px-4 font-medium">Saldo</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {ledgerRows.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-slate-500">
                      Belum ada mutasi pada akun ini.
                    </td>
                  </tr>
                ) : (
                  ledgerRows.map((row, idx) => (
                    <tr key={idx} className="hover:bg-slate-50">
                      <td className="py-2.5 px-4 font-mono tabular-nums text-slate-600 whitespace-nowrap">
                        {formatDateTimeID(row.date)}
                      </td>
                      <td className="py-2.5 px-4 font-mono text-[#176B50] whitespace-nowrap">
                        {row.reference}
                      </td>
                      <td className="py-2.5 px-4 text-slate-800">{row.description}</td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums">
                        {row.debit > 0 ? formatRupiah(row.debit) : '-'}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums">
                        {row.credit > 0 ? formatRupiah(row.credit) : '-'}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums font-semibold text-slate-900">
                        {formatRupiah(row.running)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 3: Laba Rugi */}
      {tab === 'laba-rugi' && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden max-w-2xl">
          <div className="p-4 border-b border-slate-200">
            <h3 className="text-sm font-bold text-slate-900">Laporan Laba Rugi</h3>
            <p className="text-xs text-slate-500 mt-0.5">Ringkasan pendapatan dan beban periode simulasi</p>
          </div>
          <div className="p-4 space-y-4 text-xs">
            <div>
              <div className="font-semibold text-slate-700 mb-2">Pendapatan</div>
              <div className="space-y-1.5">
                {incomeItems.map((a) => (
                  <div key={a.code} className="flex justify-between py-1 border-b border-slate-100">
                    <span className="text-slate-700">
                      <span className="font-mono text-slate-400 mr-2">{a.code}</span>
                      {a.name}
                    </span>
                    <span className="font-mono tabular-nums text-slate-900">
                      {formatRupiah(accountBalances.get(a.code)?.balance || 0)}
                    </span>
                  </div>
                ))}
                <div className="flex justify-between pt-1.5 font-semibold text-slate-900">
                  <span>Total Pendapatan</span>
                  <span className="font-mono tabular-nums">{formatRupiah(totalRevenue)}</span>
                </div>
              </div>
            </div>

            <div>
              <div className="font-semibold text-slate-700 mb-2">HPP & Beban</div>
              <div className="space-y-1.5">
                {expenseItems.map((a) => (
                  <div key={a.code} className="flex justify-between py-1 border-b border-slate-100">
                    <span className="text-slate-700">
                      <span className="font-mono text-slate-400 mr-2">{a.code}</span>
                      {a.name}
                    </span>
                    <span className="font-mono tabular-nums text-slate-900">
                      {formatRupiah(accountBalances.get(a.code)?.balance || 0)}
                    </span>
                  </div>
                ))}
                <div className="flex justify-between pt-1.5 font-semibold text-slate-900">
                  <span>Total HPP & Beban</span>
                  <span className="font-mono tabular-nums">{formatRupiah(totalExpense)}</span>
                </div>
              </div>
            </div>

            <div className="pt-3 border-t border-slate-300 flex justify-between text-sm font-bold">
              <span className="text-slate-900">Laba (Rugi) Bersih</span>
              <span className={`font-mono tabular-nums ${netIncome >= 0 ? 'text-[#176B50]' : 'text-rose-700'}`}>
                {formatRupiah(netIncome)}
              </span>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: Neraca */}
      {tab === 'neraca' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-2 text-xs">
            <h3 className="text-sm font-bold text-slate-900 pb-2 border-b border-slate-200">Aset</h3>
            {assetItems.map((a) => (
              <div key={a.code} className="flex justify-between py-1.5 border-b border-slate-100">
                <span className="text-slate-700">
                  <span className="font-mono text-slate-400 mr-2">{a.code}</span>
                  {a.name}
                </span>
                <span className="font-mono tabular-nums text-slate-900">
                  {formatRupiah(accountBalances.get(a.code)?.balance || 0)}
                </span>
              </div>
            ))}
            <div className="flex justify-between pt-2 font-bold text-sm text-[#176B50]">
              <span>Total Aset</span>
              <span className="font-mono tabular-nums">{formatRupiah(totalAssets)}</span>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3 text-xs">
            <h3 className="text-sm font-bold text-slate-900 pb-2 border-b border-slate-200">
              Kewajiban & Ekuitas
            </h3>
            <div className="space-y-1">
              <div className="font-semibold text-slate-600">Kewajiban</div>
              {liabilityItems.map((a) => (
                <div key={a.code} className="flex justify-between py-1 border-b border-slate-100">
                  <span>
                    <span className="font-mono text-slate-400 mr-2">{a.code}</span>
                    {a.name}
                  </span>
                  <span className="font-mono tabular-nums">
                    {formatRupiah(accountBalances.get(a.code)?.balance || 0)}
                  </span>
                </div>
              ))}
            </div>
            <div className="space-y-1">
              <div className="font-semibold text-slate-600">Ekuitas</div>
              {equityItems.map((a) => (
                <div key={a.code} className="flex justify-between py-1 border-b border-slate-100">
                  <span>
                    <span className="font-mono text-slate-400 mr-2">{a.code}</span>
                    {a.name}
                  </span>
                  <span className="font-mono tabular-nums">
                    {formatRupiah(accountBalances.get(a.code)?.balance || 0)}
                  </span>
                </div>
              ))}
              <div className="flex justify-between py-1 border-b border-slate-100">
                <span>Laba Bersih Berjalan</span>
                <span className="font-mono tabular-nums">{formatRupiah(netIncome)}</span>
              </div>
            </div>
            <div className="flex justify-between pt-2 font-bold text-sm text-[#176B50]">
              <span>Total Kewajiban & Ekuitas</span>
              <span className="font-mono tabular-nums">{formatRupiah(totalLiabilitiesAndEquity)}</span>
            </div>
            <div className="text-[11px] text-slate-500">
              Selisih Neraca:{' '}
              <span className="font-mono tabular-nums font-semibold text-slate-800">
                {formatRupiah(totalAssets - totalLiabilitiesAndEquity)}
              </span>
            </div>
          </div>
        </div>
      )}

      {/* TAB 5: Daftar Akun (COA) */}
      {tab === 'coa' && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-slate-50 text-slate-500 border-b border-slate-200">
                <tr>
                  <th className="text-left py-2.5 px-4 font-medium">Kode</th>
                  <th className="text-left py-2.5 px-4 font-medium">Nama Akun</th>
                  <th className="text-left py-2.5 px-4 font-medium">Tipe</th>
                  <th className="text-left py-2.5 px-4 font-medium">Saldo Normal</th>
                  <th className="text-right py-2.5 px-4 font-medium">Saldo</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {accounts.map((a) => (
                  <tr key={a.code} className="hover:bg-slate-50">
                    <td className="py-2.5 px-4 font-mono font-semibold text-[#176B50]">{a.code}</td>
                    <td className="py-2.5 px-4 text-slate-900">{a.name}</td>
                    <td className="py-2.5 px-4 text-slate-600">{a.type}</td>
                    <td className="py-2.5 px-4 text-slate-600">{a.normalBalance}</td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums font-semibold text-slate-900">
                      {formatRupiah(accountBalances.get(a.code)?.balance || 0)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB: Piutang Usaha (Accounts Receivable) */}
      {tab === 'piutang' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <div className="text-xs font-semibold text-slate-500">Total Piutang Belum Lunas</div>
              <div className="text-xl font-bold font-mono tabular-nums text-[#176B50] mt-1">
                {formatRupiah(merchantAr.filter((r) => r.status === 'Belum Lunas').reduce((s, r) => s + r.amount, 0))}
              </div>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <div className="text-xs font-semibold text-slate-500">Sudah Dilunasi (Simulasi)</div>
              <div className="text-xl font-bold font-mono tabular-nums text-slate-800 mt-1">
                {formatRupiah(merchantAr.filter((r) => r.status === 'Lunas').reduce((s, r) => s + r.amount, 0))}
              </div>
            </div>
          </div>

          <form onSubmit={handleAddAr} className="bg-white border border-slate-200 rounded-xl p-4 grid grid-cols-1 sm:grid-cols-4 gap-3">
            <input type="text" value={newParty} onChange={(e) => setNewParty(e.target.value)} placeholder="Nama pelanggan / perusahaan" className="rounded-lg border border-slate-300 px-3 py-2 text-xs sm:col-span-2" />
            <input type="number" min="1" value={newAmount} onChange={(e) => setNewAmount(e.target.value)} placeholder="Nominal (Rp)" className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-mono" />
            <button type="submit" className="rounded-lg bg-[#176B50] hover:bg-[#12553F] text-white text-xs font-semibold px-4 py-2 cursor-pointer">+ Tambah Piutang</button>
          </form>

          <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-slate-50 text-slate-500 border-b border-slate-200">
                <tr>
                  <th className="text-left py-2.5 px-4 font-medium">No. Faktur</th>
                  <th className="text-left py-2.5 px-4 font-medium">Pelanggan</th>
                  <th className="text-left py-2.5 px-4 font-medium">Jatuh Tempo</th>
                  <th className="text-right py-2.5 px-4 font-medium">Nominal</th>
                  <th className="text-left py-2.5 px-4 font-medium">Status</th>
                  <th className="text-right py-2.5 px-4 font-medium">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {merchantAr.map((r) => (
                  <tr key={r.id} className="hover:bg-slate-50">
                    <td className="py-2.5 px-4 font-mono font-semibold text-[#176B50]">{r.invoiceNo}</td>
                    <td className="py-2.5 px-4 text-slate-900">{r.party}</td>
                    <td className="py-2.5 px-4 font-mono text-slate-600">{r.dueDate}</td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums font-semibold">{formatRupiah(r.amount)}</td>
                    <td className="py-2.5 px-4">
                      <span className={r.status === 'Lunas' ? 'text-emerald-700 font-semibold' : 'text-amber-700 font-semibold'}>{r.status}</span>
                    </td>
                    <td className="py-2.5 px-4 text-right">
                      {r.status === 'Belum Lunas' ? (
                        <button type="button" onClick={() => handleSettleAr(r)} className="px-3 py-1 rounded-md bg-[#176B50] text-white font-semibold hover:bg-[#12553F] cursor-pointer">
                          Terima Pembayaran
                        </button>
                      ) : (
                        <span className="text-slate-400">Terjurnal</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB: Hutang Usaha (Accounts Payable) */}
      {tab === 'hutang' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <div className="text-xs font-semibold text-slate-500">Total Hutang Supplier Belum Lunas</div>
              <div className="text-xl font-bold font-mono tabular-nums text-rose-700 mt-1">
                {formatRupiah(merchantAp.filter((p) => p.status === 'Belum Lunas').reduce((s, p) => s + p.amount, 0))}
              </div>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <div className="text-xs font-semibold text-slate-500">Total Sudah Dibayar (Simulasi)</div>
              <div className="text-xl font-bold font-mono tabular-nums text-slate-800 mt-1">
                {formatRupiah(merchantAp.filter((p) => p.status === 'Lunas').reduce((s, p) => s + p.amount, 0))}
              </div>
            </div>
          </div>

          <form onSubmit={handleAddAp} className="bg-white border border-slate-200 rounded-xl p-4 grid grid-cols-1 sm:grid-cols-4 gap-3">
            <input type="text" value={newParty} onChange={(e) => setNewParty(e.target.value)} placeholder="Nama supplier / vendor" className="rounded-lg border border-slate-300 px-3 py-2 text-xs sm:col-span-2" />
            <input type="number" min="1" value={newAmount} onChange={(e) => setNewAmount(e.target.value)} placeholder="Nominal (Rp)" className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-mono" />
            <button type="submit" className="rounded-lg bg-[#176B50] hover:bg-[#12553F] text-white text-xs font-semibold px-4 py-2 cursor-pointer">+ Tambah Hutang</button>
          </form>

          <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-slate-50 text-slate-500 border-b border-slate-200">
                <tr>
                  <th className="text-left py-2.5 px-4 font-medium">No. Tagihan</th>
                  <th className="text-left py-2.5 px-4 font-medium">Supplier</th>
                  <th className="text-left py-2.5 px-4 font-medium">Jatuh Tempo</th>
                  <th className="text-right py-2.5 px-4 font-medium">Nominal</th>
                  <th className="text-left py-2.5 px-4 font-medium">Status</th>
                  <th className="text-right py-2.5 px-4 font-medium">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {merchantAp.map((p) => (
                  <tr key={p.id} className="hover:bg-slate-50">
                    <td className="py-2.5 px-4 font-mono font-semibold text-[#176B50]">{p.invoiceNo}</td>
                    <td className="py-2.5 px-4 text-slate-900">{p.party}</td>
                    <td className="py-2.5 px-4 font-mono text-slate-600">{p.dueDate}</td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums font-semibold">{formatRupiah(p.amount)}</td>
                    <td className="py-2.5 px-4">
                      <span className={p.status === 'Lunas' ? 'text-emerald-700 font-semibold' : 'text-amber-700 font-semibold'}>{p.status}</span>
                    </td>
                    <td className="py-2.5 px-4 text-right">
                      {p.status === 'Belum Lunas' ? (
                        <button type="button" onClick={() => handleSettleAp(p)} className="px-3 py-1 rounded-md bg-[#176B50] text-white font-semibold hover:bg-[#12553F] cursor-pointer">
                          Bayar Hutang
                        </button>
                      ) : (
                        <span className="text-slate-400">Terjurnal</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Modal Jurnal Manual */}
      {showManualModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveManualJournal}
            className="bg-white rounded-xl border border-slate-200 w-full max-w-2xl max-h-[90vh] overflow-y-auto p-5 space-y-4"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-bold text-slate-900">Tambah Jurnal Manual</h3>
              <button
                type="button"
                onClick={() => setShowManualModal(false)}
                className="text-xs text-slate-500 hover:text-slate-900 cursor-pointer"
              >
                Tutup
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Referensi</label>
                <input
                  type="text"
                  value={refInput}
                  onChange={(e) => setRefInput(e.target.value)}
                  placeholder="cth. JV-2027-01"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Keterangan</label>
                <input
                  type="text"
                  value={descInput}
                  onChange={(e) => setDescInput(e.target.value)}
                  placeholder="cth. Pembayaran listrik outlet"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                />
              </div>
            </div>

            <div className="space-y-2">
              {lines.map((line, idx) => (
                <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                  <select
                    value={line.accountCode}
                    onChange={(e) =>
                      setLines((prev) =>
                        prev.map((p, i) => (i === idx ? { ...p, accountCode: e.target.value } : p))
                      )
                    }
                    className="col-span-5 rounded-lg border border-slate-300 px-2 py-1.5 text-xs bg-white"
                  >
                    {accounts.map((a) => (
                      <option key={a.code} value={a.code}>
                        {a.code} · {a.name}
                      </option>
                    ))}
                  </select>
                  <input
                    type="number"
                    min="0"
                    value={line.debit}
                    onChange={(e) =>
                      setLines((prev) =>
                        prev.map((p, i) => (i === idx ? { ...p, debit: e.target.value } : p))
                      )
                    }
                    placeholder="Debit"
                    className="col-span-3 rounded-lg border border-slate-300 px-2 py-1.5 text-xs font-mono text-right"
                  />
                  <input
                    type="number"
                    min="0"
                    value={line.credit}
                    onChange={(e) =>
                      setLines((prev) =>
                        prev.map((p, i) => (i === idx ? { ...p, credit: e.target.value } : p))
                      )
                    }
                    placeholder="Kredit"
                    className="col-span-3 rounded-lg border border-slate-300 px-2 py-1.5 text-xs font-mono text-right"
                  />
                  <button
                    type="button"
                    onClick={() => setLines((prev) => (prev.length > 2 ? prev.filter((_, i) => i !== idx) : prev))}
                    className="col-span-1 text-slate-400 hover:text-rose-600 flex justify-center cursor-pointer"
                    aria-label="Hapus baris"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
              <button
                type="button"
                onClick={() => setLines((prev) => [...prev, { accountCode: '1101', debit: '0', credit: '0' }])}
                className="text-xs font-semibold text-[#176B50] hover:underline cursor-pointer"
              >
                + Tambah Baris
              </button>
            </div>

            <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="font-mono tabular-nums">
                Debit: <strong>{formatRupiah(draftDebit)}</strong> · Kredit:{' '}
                <strong>{formatRupiah(draftCredit)}</strong>
              </div>
              <span className={isDraftBalanced ? 'text-[#176B50] font-semibold' : 'text-rose-700 font-semibold'}>
                {isDraftBalanced ? 'Seimbang' : 'Belum Seimbang'}
              </span>
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowManualModal(false)}
                className="px-4 py-2 rounded-lg border border-slate-200 text-xs font-semibold text-slate-600 cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={!isDraftBalanced}
                className="px-4 py-2 rounded-lg bg-[#176B50] hover:bg-[#12553F] disabled:opacity-50 text-white text-xs font-semibold cursor-pointer"
              >
                Simpan Jurnal
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
