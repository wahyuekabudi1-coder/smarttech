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

type AccountingTab = 'jurnal' | 'buku-besar' | 'laba-rugi' | 'neraca' | 'coa';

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
