import React, { useMemo, useState } from 'react';
import { Download, Plus, RotateCcw, Search, Smartphone, Trash2 } from 'lucide-react';
import {
  ROLE_PERMISSION_MATRIX,
  formatDateID,
  formatDateTimeID,
  formatRupiah,
  type SmartPosMerchant,
  type SmartPosProduct,
  type SmartPosRole,
  type SmartPosStockMovement,
  type SmartPosTransaction,
  type SmartPosUser,
} from './smartposData';

export interface SmartPosApkMeta {
  apkAvailable: boolean;
  apkUrl: string | null;
  apkVersion: string | null;
  apkFileSize: string | null;
  websiteUrl: string;
}

/* ─────────────────────────── MODULE 3: MANAJEMEN PRODUK ─────────────────────────── */
export const SmartPosProductsView: React.FC<{
  merchantId: string;
  products: SmartPosProduct[];
  onSaveProduct: (p: SmartPosProduct) => void;
  onDeleteProduct: (id: string) => void;
}> = ({ merchantId, products, onSaveProduct, onDeleteProduct }) => {
  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState('Semua');
  const [editing, setEditing] = useState<SmartPosProduct | null>(null);
  const [formOpen, setFormOpen] = useState(false);

  const [sku, setSku] = useState('');
  const [name, setName] = useState('');
  const [category, setCategory] = useState('Kopi');
  const [price, setPrice] = useState('');
  const [costPrice, setCostPrice] = useState('');
  const [stock, setStock] = useState('');
  const [minStock, setMinStock] = useState('10');
  const [unit, setUnit] = useState('pcs');

  const merchantProducts = useMemo(
    () => products.filter((p) => p.merchantId === merchantId),
    [products, merchantId]
  );

  const categories = useMemo(
    () => ['Semua', ...Array.from(new Set(merchantProducts.map((p) => p.category)))],
    [merchantProducts]
  );

  const filtered = merchantProducts.filter((p) => {
    if (catFilter !== 'Semua' && p.category !== catFilter) return false;
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      return p.name.toLowerCase().includes(q) || p.sku.toLowerCase().includes(q);
    }
    return true;
  });

  const openNew = () => {
    setEditing(null);
    setSku(`SKU-${String(Date.now()).slice(-4)}`);
    setName('');
    setCategory('Kopi');
    setPrice('');
    setCostPrice('');
    setStock('20');
    setMinStock('10');
    setUnit('cup');
    setFormOpen(true);
  };

  const openEdit = (p: SmartPosProduct) => {
    setEditing(p);
    setSku(p.sku);
    setName(p.name);
    setCategory(p.category);
    setPrice(String(p.price));
    setCostPrice(String(p.costPrice));
    setStock(String(p.stock));
    setMinStock(String(p.minStock));
    setUnit(p.unit);
    setFormOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    onSaveProduct({
      id: editing?.id || `p-${Date.now()}`,
      merchantId,
      sku: sku.trim() || `SKU-${String(Date.now()).slice(-4)}`,
      name: name.trim(),
      category: category.trim() || 'Umum',
      price: Math.max(0, Math.round(Number(price) || 0)),
      costPrice: Math.max(0, Math.round(Number(costPrice) || 0)),
      stock: Math.max(0, Math.round(Number(stock) || 0)),
      minStock: Math.max(0, Math.round(Number(minStock) || 0)),
      unit: unit.trim() || 'pcs',
      image: editing?.image,
      active: editing ? editing.active : true,
    });
    setFormOpen(false);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Manajemen Produk</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            {merchantProducts.length} SKU aktif pada outlet ini
          </p>
        </div>
        <button
          type="button"
          onClick={openNew}
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-[#176B50] hover:bg-[#12553F] text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
        >
          <Plus className="w-4 h-4" />
          Tambah Produk
        </button>
      </div>

      <div className="flex flex-col sm:flex-row gap-2.5">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari nama atau SKU produk..."
            className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-300 bg-white text-xs"
          />
        </div>
        <div className="flex flex-wrap gap-1 p-1 bg-slate-100 rounded-lg">
          {categories.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setCatFilter(c)}
              className={`px-3 py-1 rounded-md text-xs font-medium cursor-pointer whitespace-nowrap ${
                catFilter === c ? 'bg-white text-[#176B50] shadow-xs font-semibold' : 'text-slate-600'
              }`}
            >
              {c}
            </button>
          ))}
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-slate-50 text-slate-500 border-b border-slate-200">
              <tr>
                <th className="text-left py-2.5 px-4 font-medium">SKU</th>
                <th className="text-left py-2.5 px-4 font-medium">Produk</th>
                <th className="text-left py-2.5 px-4 font-medium">Kategori</th>
                <th className="text-right py-2.5 px-4 font-medium">HPP</th>
                <th className="text-right py-2.5 px-4 font-medium">Harga Jual</th>
                <th className="text-right py-2.5 px-4 font-medium">Stok</th>
                <th className="text-right py-2.5 px-4 font-medium">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-slate-500">
                    Tidak ada produk yang cocok dengan filter pencarian.
                  </td>
                </tr>
              ) : (
                filtered.map((p) => (
                  <tr key={p.id} className="hover:bg-slate-50">
                    <td className="py-2.5 px-4 font-mono text-slate-500 whitespace-nowrap">{p.sku}</td>
                    <td className="py-2.5 px-4 font-medium text-slate-900">{p.name}</td>
                    <td className="py-2.5 px-4 text-slate-600">{p.category}</td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-600">
                      {formatRupiah(p.costPrice)}
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums font-semibold text-slate-900">
                      {formatRupiah(p.price)}
                    </td>
                    <td
                      className={`py-2.5 px-4 text-right font-mono tabular-nums font-semibold ${
                        p.stock <= p.minStock ? 'text-amber-700' : 'text-[#176B50]'
                      }`}
                    >
                      {p.stock} {p.unit}
                    </td>
                    <td className="py-2.5 px-4 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => openEdit(p)}
                        className="text-[#176B50] font-semibold mr-3 hover:underline cursor-pointer"
                      >
                        Ubah
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteProduct(p.id)}
                        className="text-slate-400 hover:text-rose-600 inline-flex items-center cursor-pointer"
                        aria-label={`Hapus ${p.name}`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {formOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4">
          <form
            onSubmit={handleSubmit}
            className="bg-white rounded-xl border border-slate-200 w-full max-w-lg p-5 space-y-4"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-bold text-slate-900">
                {editing ? 'Ubah Produk' : 'Tambah Produk Baru'}
              </h3>
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                className="text-xs text-slate-500 cursor-pointer"
              >
                Tutup
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">SKU</label>
                <input required value={sku} onChange={(e) => setSku(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono" />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Kategori</label>
                <input required value={category} onChange={(e) => setCategory(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2" />
              </div>
              <div className="sm:col-span-2">
                <label className="block font-semibold text-slate-700 mb-1">Nama Produk</label>
                <input required value={name} onChange={(e) => setName(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2" />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">HPP (Modal)</label>
                <input type="number" min="0" required value={costPrice} onChange={(e) => setCostPrice(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono" />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Harga Jual</label>
                <input type="number" min="0" required value={price} onChange={(e) => setPrice(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono" />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Stok Awal</label>
                <input type="number" min="0" required value={stock} onChange={(e) => setStock(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono" />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Batas Minimum</label>
                <input type="number" min="0" required value={minStock} onChange={(e) => setMinStock(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono" />
              </div>
              <div className="sm:col-span-2">
                <label className="block font-semibold text-slate-700 mb-1">Satuan</label>
                <input value={unit} onChange={(e) => setUnit(e.target.value)} placeholder="cup / pcs / botol" className="w-full rounded-lg border border-slate-300 px-3 py-2" />
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setFormOpen(false)} className="px-4 py-2 rounded-lg border border-slate-200 text-xs font-semibold text-slate-600 cursor-pointer">
                Batal
              </button>
              <button type="submit" className="px-4 py-2 rounded-lg bg-[#176B50] hover:bg-[#12553F] text-white text-xs font-semibold cursor-pointer">
                Simpan Produk
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

/* ─────────────────────────── MODULE 4: MANAJEMEN INVENTORI ─────────────────────────── */
export const SmartPosInventoryView: React.FC<{
  merchantId: string;
  products: SmartPosProduct[];
  movements: SmartPosStockMovement[];
  onAdjustStock: (params: {
    productId: string;
    type: 'Masuk' | 'Keluar' | 'Opname';
    qty: number;
    note: string;
  }) => void;
}> = ({ merchantId, products, movements, onAdjustStock }) => {
  const merchantProducts = products.filter((p) => p.merchantId === merchantId);
  const merchantMovements = movements.filter((m) => m.merchantId === merchantId);
  const lowStockProducts = merchantProducts.filter((p) => p.stock <= p.minStock);

  const [selectedProductId, setSelectedProductId] = useState(merchantProducts[0]?.id || '');
  const [adjType, setAdjType] = useState<'Masuk' | 'Keluar' | 'Opname'>('Masuk');
  const [qty, setQty] = useState('10');
  const [note, setNote] = useState('');

  const effectiveSelected = merchantProducts.some((p) => p.id === selectedProductId)
    ? selectedProductId
    : merchantProducts[0]?.id || '';

  const handleAdjust = (e: React.FormEvent) => {
    e.preventDefault();
    if (!effectiveSelected) return;
    onAdjustStock({
      productId: effectiveSelected,
      type: adjType,
      qty: Math.max(0, Math.round(Number(qty) || 0)),
      note: note.trim() || `${adjType} stok manual`,
    });
    setNote('');
  };

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-bold text-slate-900">Manajemen Inventori</h2>
        <p className="text-xs text-slate-500 mt-0.5">
          {lowStockProducts.length} produk perlu restock segera · {merchantMovements.length} riwayat mutasi
        </p>
      </div>

      {lowStockProducts.length > 0 && (
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 text-xs text-amber-900">
          <div className="font-semibold mb-1">Peringatan Stok Menipis</div>
          <div>
            {lowStockProducts.map((p) => `${p.name} (${p.stock}/${p.minStock} ${p.unit})`).join(' · ')}
          </div>
        </div>
      )}

      <form
        onSubmit={handleAdjust}
        className="bg-white border border-slate-200 rounded-xl p-4 grid grid-cols-1 md:grid-cols-5 gap-3 items-end text-xs"
      >
        <div className="md:col-span-2">
          <label className="block font-semibold text-slate-700 mb-1">Pilih Produk</label>
          <select
            value={effectiveSelected}
            onChange={(e) => setSelectedProductId(e.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2"
          >
            {merchantProducts.map((p) => (
              <option key={p.id} value={p.id}>
                {p.sku} — {p.name} (Stok: {p.stock})
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block font-semibold text-slate-700 mb-1">Jenis</label>
          <select
            value={adjType}
            onChange={(e) => setAdjType(e.target.value as 'Masuk' | 'Keluar' | 'Opname')}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2"
          >
            <option value="Masuk">Stok Masuk</option>
            <option value="Keluar">Stok Keluar</option>
            <option value="Opname">Stock Opname (Set)</option>
          </select>
        </div>
        <div>
          <label className="block font-semibold text-slate-700 mb-1">Jumlah</label>
          <input
            type="number"
            min="0"
            value={qty}
            onChange={(e) => setQty(e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono"
          />
        </div>
        <button
          type="submit"
          className="px-4 py-2 rounded-lg bg-[#176B50] hover:bg-[#12553F] text-white font-semibold cursor-pointer h-[34px]"
        >
          Simpan Mutasi
        </button>
        <div className="md:col-span-5">
          <input
            type="text"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Catatan mutasi (cth. Pengiriman supplier / hasil hitung fisik opname)"
            className="w-full rounded-lg border border-slate-300 px-3 py-2"
          />
        </div>
      </form>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-200 text-sm font-bold text-slate-900">
          Riwayat Mutasi Stok
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-slate-50 text-slate-500 border-b border-slate-200">
              <tr>
                <th className="text-left py-2.5 px-4 font-medium">Waktu</th>
                <th className="text-left py-2.5 px-4 font-medium">Produk</th>
                <th className="text-left py-2.5 px-4 font-medium">Jenis</th>
                <th className="text-right py-2.5 px-4 font-medium">Perubahan</th>
                <th className="text-right py-2.5 px-4 font-medium">Stok Akhir</th>
                <th className="text-left py-2.5 px-4 font-medium">Catatan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {merchantMovements.map((m) => (
                <tr key={m.id} className="hover:bg-slate-50">
                  <td className="py-2.5 px-4 font-mono tabular-nums text-slate-600 whitespace-nowrap">
                    {formatDateTimeID(m.createdAt)}
                  </td>
                  <td className="py-2.5 px-4 text-slate-900 font-medium">{m.productName}</td>
                  <td className="py-2.5 px-4 text-slate-600">{m.type}</td>
                  <td
                    className={`py-2.5 px-4 text-right font-mono tabular-nums font-semibold ${
                      m.qtyDelta >= 0 ? 'text-[#176B50]' : 'text-rose-700'
                    }`}
                  >
                    {m.qtyDelta >= 0 ? `+${m.qtyDelta}` : m.qtyDelta}
                  </td>
                  <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-900">
                    {m.stockAfter}
                  </td>
                  <td className="py-2.5 px-4 text-slate-600">{m.note}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

/* ─────────────────────────── MODULE 5: RIWAYAT TRANSAKSI ─────────────────────────── */
export const SmartPosTransactionsView: React.FC<{
  merchant: SmartPosMerchant;
  transactions: SmartPosTransaction[];
  onVoidTransaction: (txId: string) => void;
}> = ({ merchant, transactions, onVoidTransaction }) => {
  const [search, setSearch] = useState('');
  const [methodFilter, setMethodFilter] = useState('Semua');
  const [selectedTx, setSelectedTx] = useState<SmartPosTransaction | null>(null);

  const list = transactions.filter((t) => {
    if (t.merchantId !== merchant.id) return false;
    if (methodFilter !== 'Semua' && t.paymentMethod !== methodFilter) return false;
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      return (
        t.invoiceNo.toLowerCase().includes(q) ||
        t.customerName.toLowerCase().includes(q) ||
        t.cashierName.toLowerCase().includes(q)
      );
    }
    return true;
  });

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-xl font-bold text-slate-900">Riwayat Transaksi</h2>
        <p className="text-xs text-slate-500 mt-0.5">
          Void transaksi otomatis mengembalikan stok dan membuat jurnal pembalik double-entry.
        </p>
      </div>

      <div className="flex flex-col sm:flex-row gap-2.5">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari nomor struk, customer, atau kasir..."
            className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-300 bg-white text-xs"
          />
        </div>
        <select
          value={methodFilter}
          onChange={(e) => setMethodFilter(e.target.value)}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
        >
          <option value="Semua">Semua Metode</option>
          <option value="Tunai">Tunai</option>
          <option value="QRIS">QRIS</option>
          <option value="Transfer Bank">Transfer Bank</option>
          <option value="Kartu Debit">Kartu Debit</option>
        </select>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-slate-50 text-slate-500 border-b border-slate-200">
              <tr>
                <th className="text-left py-2.5 px-4 font-medium">No. Struk</th>
                <th className="text-left py-2.5 px-4 font-medium">Tanggal</th>
                <th className="text-left py-2.5 px-4 font-medium">Customer</th>
                <th className="text-left py-2.5 px-4 font-medium">Metode</th>
                <th className="text-right py-2.5 px-4 font-medium">Total</th>
                <th className="text-left py-2.5 px-4 font-medium">Status</th>
                <th className="text-right py-2.5 px-4 font-medium">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {list.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-slate-500">
                    Belum ada transaksi ditemukan.
                  </td>
                </tr>
              ) : (
                list.map((tx) => (
                  <tr key={tx.id} className="hover:bg-slate-50">
                    <td className="py-2.5 px-4 font-mono font-semibold text-[#176B50] whitespace-nowrap">
                      {tx.invoiceNo}
                    </td>
                    <td className="py-2.5 px-4 font-mono tabular-nums text-slate-600 whitespace-nowrap">
                      {formatDateTimeID(tx.createdAt)}
                    </td>
                    <td className="py-2.5 px-4 text-slate-800">{tx.customerName}</td>
                    <td className="py-2.5 px-4 text-slate-600">{tx.paymentMethod}</td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums font-semibold text-slate-900">
                      {formatRupiah(tx.total)}
                    </td>
                    <td className={`py-2.5 px-4 font-semibold ${tx.status === 'Selesai' ? 'text-[#176B50]' : 'text-rose-700'}`}>
                      {tx.status}
                    </td>
                    <td className="py-2.5 px-4 text-right whitespace-nowrap space-x-3">
                      <button
                        type="button"
                        onClick={() => setSelectedTx(tx)}
                        className="text-[#176B50] font-semibold hover:underline cursor-pointer"
                      >
                        Struk
                      </button>
                      {tx.status === 'Selesai' && (
                        <button
                          type="button"
                          onClick={() => onVoidTransaction(tx.id)}
                          className="text-rose-700 font-semibold hover:underline cursor-pointer"
                        >
                          Void
                        </button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {selectedTx && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl border border-slate-200 w-full max-w-sm p-5 space-y-3 text-xs">
            <div className="text-center border-b border-dashed border-slate-300 pb-3">
              <div className="font-bold text-sm text-slate-900">{merchant.name}</div>
              <div className="text-slate-500">{merchant.address}</div>
              <div className="text-slate-500">{merchant.phone}</div>
            </div>
            <div className="space-y-1 font-mono text-[11px] text-slate-600 border-b border-dashed border-slate-300 pb-3">
              <div className="flex justify-between"><span>No. Struk</span><span>{selectedTx.invoiceNo}</span></div>
              <div className="flex justify-between"><span>Tanggal</span><span>{formatDateTimeID(selectedTx.createdAt)}</span></div>
              <div className="flex justify-between"><span>Kasir</span><span>{selectedTx.cashierName}</span></div>
              <div className="flex justify-between"><span>Pembayaran</span><span>{selectedTx.paymentMethod}</span></div>
              <div className="flex justify-between"><span>Status</span><span>{selectedTx.status}</span></div>
            </div>
            <div className="space-y-1.5 border-b border-dashed border-slate-300 pb-3">
              {selectedTx.items.map((item, idx) => (
                <div key={idx} className="flex justify-between">
                  <span>{item.name} × {item.qty}</span>
                  <span className="font-mono tabular-nums">{formatRupiah(item.price * item.qty)}</span>
                </div>
              ))}
            </div>
            <div className="space-y-1 font-mono tabular-nums">
              <div className="flex justify-between text-slate-600"><span>Subtotal</span><span>{formatRupiah(selectedTx.subtotal)}</span></div>
              <div className="flex justify-between text-slate-600"><span>Diskon</span><span>-{formatRupiah(selectedTx.discount)}</span></div>
              <div className="flex justify-between text-slate-600"><span>PPN ({merchant.taxPercent}%)</span><span>{formatRupiah(selectedTx.taxAmount)}</span></div>
              <div className="flex justify-between text-sm font-bold text-slate-900 pt-1"><span>Total</span><span>{formatRupiah(selectedTx.total)}</span></div>
            </div>
            <p className="text-center text-[11px] text-slate-500 pt-2">{merchant.receiptFooter}</p>
            <button
              type="button"
              onClick={() => setSelectedTx(null)}
              className="w-full py-2 rounded-lg bg-[#176B50] text-white font-semibold cursor-pointer"
            >
              Tutup Struk
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

/* ─────────────────────────── MODULE 6: LAPORAN PENJUALAN ─────────────────────────── */
export const SmartPosReportsView: React.FC<{
  merchant: SmartPosMerchant;
  transactions: SmartPosTransaction[];
}> = ({ merchant, transactions }) => {
  const activeTx = transactions.filter(
    (t) => t.merchantId === merchant.id && t.status === 'Selesai'
  );
  const grossSales = activeTx.reduce((s, t) => s + t.total, 0);
  const totalDiscount = activeTx.reduce((s, t) => s + t.discount, 0);
  const avgBasket = activeTx.length > 0 ? grossSales / activeTx.length : 0;

  const byMethod = useMemo(() => {
    const map = new Map<string, { count: number; total: number }>();
    for (const tx of activeTx) {
      const prev = map.get(tx.paymentMethod) || { count: 0, total: 0 };
      prev.count += 1;
      prev.total += tx.total;
      map.set(tx.paymentMethod, prev);
    }
    return Array.from(map.entries()).map(([method, data]) => ({ method, ...data }));
  }, [activeTx]);

  const topProducts = useMemo(() => {
    const map = new Map<string, { name: string; qty: number; revenue: number }>();
    for (const tx of activeTx) {
      for (const item of tx.items) {
        const prev = map.get(item.productId) || { name: item.name, qty: 0, revenue: 0 };
        prev.qty += item.qty;
        prev.revenue += item.price * item.qty;
        map.set(item.productId, prev);
      }
    }
    return Array.from(map.values()).sort((a, b) => b.revenue - a.revenue);
  }, [activeTx]);

  const maxMethodTotal = Math.max(1, ...byMethod.map((m) => m.total));

  const handleExportCsv = () => {
    const header = 'No Struk,Tanggal,Customer,Kasir,Metode,Subtotal,Diskon,PPN,Total,Status\n';
    const rows = activeTx
      .map(
        (t) =>
          `"${t.invoiceNo}","${formatDateTimeID(t.createdAt)}","${t.customerName}","${t.cashierName}","${t.paymentMethod}",${t.subtotal},${t.discount},${t.taxAmount},${t.total},"${t.status}"`
      )
      .join('\n');
    const blob = new Blob([header + rows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `laporan-smartpos-${merchant.code.toLowerCase()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Laporan Penjualan</h2>
          <p className="text-xs text-slate-500 mt-0.5">{merchant.name} · Transaksi selesai</p>
        </div>
        <button
          type="button"
          onClick={handleExportCsv}
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-[#176B50] hover:bg-[#12553F] text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
        >
          <Download className="w-4 h-4" />
          Ekspor CSV
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500">Total Penjualan Bersih</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-[#176B50] mt-1">
            {formatRupiah(grossSales)}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500">Rata-rata Keranjang</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1">
            {formatRupiah(avgBasket)}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500">Total Diskon Diberikan</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1">
            {formatRupiah(totalDiscount)}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
          <h3 className="text-sm font-bold text-slate-900">Komposisi Metode Pembayaran</h3>
          {byMethod.length === 0 ? (
            <p className="text-xs text-slate-500">Belum ada data pembayaran.</p>
          ) : (
            <div className="space-y-3">
              {byMethod.map((m) => (
                <div key={m.method} className="space-y-1 text-xs">
                  <div className="flex justify-between">
                    <span className="font-medium text-slate-800">{m.method} · {m.count} trx</span>
                    <span className="font-mono tabular-nums font-semibold text-slate-900">{formatRupiah(m.total)}</span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className="h-full bg-[#28A879] rounded-full"
                      style={{ width: `${Math.round((m.total / maxMethodTotal) * 100)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
          <h3 className="text-sm font-bold text-slate-900">Produk Terlaris</h3>
          <div className="divide-y divide-slate-100 text-xs">
            {topProducts.map((p, idx) => (
              <div key={idx} className="py-2 flex justify-between gap-3">
                <div>
                  <div className="font-medium text-slate-900">{p.name}</div>
                  <div className="text-slate-500 font-mono tabular-nums">{p.qty} unit terjual</div>
                </div>
                <div className="font-mono tabular-nums font-semibold text-[#176B50]">
                  {formatRupiah(p.revenue)}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

/* ─────────────────────────── MODULE 8: MANAJEMEN MERCHANT ─────────────────────────── */
export const SmartPosMerchantsView: React.FC<{
  merchants: SmartPosMerchant[];
  activeMerchantId: string;
  onSelectMerchant: (id: string) => void;
  onUpdateMerchant: (m: SmartPosMerchant) => void;
  onAddMerchant: (m: SmartPosMerchant) => void;
}> = ({ merchants, activeMerchantId, onSelectMerchant, onUpdateMerchant, onAddMerchant }) => {
  const active = merchants.find((m) => m.id === activeMerchantId) || merchants[0];
  const [name, setName] = useState(active.name);
  const [address, setAddress] = useState(active.address);
  const [phone, setPhone] = useState(active.phone);
  const [taxPercent, setTaxPercent] = useState(String(active.taxPercent));
  const [receiptFooter, setReceiptFooter] = useState(active.receiptFooter);
  const [newName, setNewName] = useState('');
  const [newCity, setNewCity] = useState('');

  React.useEffect(() => {
    setName(active.name);
    setAddress(active.address);
    setPhone(active.phone);
    setTaxPercent(String(active.taxPercent));
    setReceiptFooter(active.receiptFooter);
  }, [active]);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdateMerchant({
      ...active,
      name: name.trim() || active.name,
      address: address.trim(),
      phone: phone.trim(),
      taxPercent: Math.max(0, Math.min(25, Number(taxPercent) || 0)),
      receiptFooter: receiptFooter.trim(),
    });
  };

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    const code = `BR-${String(merchants.length + 1).padStart(2, '0')}`;
    onAddMerchant({
      id: `m-${Date.now()}`,
      name: newName.trim(),
      code,
      address: newCity.trim() || 'Alamat cabang simulasi',
      phone: '0812-0000-0000',
      taxPercent: 11,
      receiptFooter: 'Terima kasih atas kunjungan Anda.',
      currency: 'IDR',
      active: true,
    });
    setNewName('');
    setNewCity('');
  };

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-bold text-slate-900">Manajemen Merchant</h2>
        <p className="text-xs text-slate-500 mt-0.5">
          Data produk, stok, transaksi, dan jurnal terisolasi penuh per outlet merchant demo.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {merchants.map((m) => (
          <div
            key={m.id}
            className={`bg-white rounded-xl border p-4 flex items-center justify-between gap-3 ${
              m.id === activeMerchantId ? 'border-[#176B50]' : 'border-slate-200'
            }`}
          >
            <div className="min-w-0">
              <div className="text-xs font-mono text-[#176B50] font-semibold">{m.code}</div>
              <div className="text-sm font-bold text-slate-900 truncate">{m.name}</div>
              <div className="text-xs text-slate-500 truncate mt-0.5">{m.address}</div>
            </div>
            <button
              type="button"
              onClick={() => onSelectMerchant(m.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0 ${
                m.id === activeMerchantId
                  ? 'bg-[#176B50] text-white'
                  : 'border border-slate-300 text-slate-700 hover:bg-slate-50'
              }`}
            >
              {m.id === activeMerchantId ? 'Outlet Aktif' : 'Pilih Outlet'}
            </button>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <form onSubmit={handleSave} className="bg-white border border-slate-200 rounded-xl p-4 space-y-3 text-xs">
          <h3 className="text-sm font-bold text-slate-900">Profil & Pajak Outlet Aktif</h3>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Nama Merchant</label>
            <input value={name} onChange={(e) => setName(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2" />
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Alamat</label>
            <input value={address} onChange={(e) => setAddress(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Telepon</label>
              <input value={phone} onChange={(e) => setPhone(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono" />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">PPN (%)</label>
              <input type="number" min="0" max="25" value={taxPercent} onChange={(e) => setTaxPercent(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono" />
            </div>
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Catatan Kaki Struk</label>
            <input value={receiptFooter} onChange={(e) => setReceiptFooter(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2" />
          </div>
          <button type="submit" className="px-4 py-2 rounded-lg bg-[#176B50] hover:bg-[#12553F] text-white font-semibold cursor-pointer">
            Simpan Perubahan
          </button>
        </form>

        <form onSubmit={handleCreate} className="bg-white border border-slate-200 rounded-xl p-4 space-y-3 text-xs h-fit">
          <h3 className="text-sm font-bold text-slate-900">Tambah Cabang Demo Baru</h3>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Nama Cabang</label>
            <input value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="cth. Kopi Aruna — Jakarta Selatan" className="w-full rounded-lg border border-slate-300 px-3 py-2" />
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Alamat Singkat</label>
            <input value={newCity} onChange={(e) => setNewCity(e.target.value)} placeholder="cth. Jl. Kemang Raya No. 12" className="w-full rounded-lg border border-slate-300 px-3 py-2" />
          </div>
          <button type="submit" className="px-4 py-2 rounded-lg border border-[#176B50] text-[#176B50] hover:bg-emerald-50 font-semibold cursor-pointer">
            Tambah Cabang Simulasi
          </button>
        </form>
      </div>
    </div>
  );
};

/* ─────────────────────────── MODULE 9: MANAJEMEN PENGGUNA & ROLE ─────────────────────────── */
export const SmartPosUsersView: React.FC<{
  merchantId: string;
  users: SmartPosUser[];
  onAddUser: (u: SmartPosUser) => void;
  onToggleUser: (id: string) => void;
}> = ({ merchantId, users, onAddUser, onToggleUser }) => {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<SmartPosRole>('Kasir');

  const merchantUsers = users.filter((u) => u.merchantId === merchantId);

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !email.trim()) return;
    onAddUser({
      id: `u-${Date.now()}`,
      merchantId,
      name: name.trim(),
      email: email.trim().toLowerCase(),
      role,
      active: true,
      lastActive: new Date().toISOString(),
    });
    setName('');
    setEmail('');
  };

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-bold text-slate-900">Manajemen Pengguna & Role</h2>
        <p className="text-xs text-slate-500 mt-0.5">Kontrol akses berbasis peran untuk outlet aktif</p>
      </div>

      <form onSubmit={handleAdd} className="bg-white border border-slate-200 rounded-xl p-4 grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs items-end">
        <div>
          <label className="block font-semibold text-slate-700 mb-1">Nama</label>
          <input required value={name} onChange={(e) => setName(e.target.value)} placeholder="Nama staf" className="w-full rounded-lg border border-slate-300 px-3 py-2" />
        </div>
        <div>
          <label className="block font-semibold text-slate-700 mb-1">Email</label>
          <input required type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="staf@outlet.demo" className="w-full rounded-lg border border-slate-300 px-3 py-2" />
        </div>
        <div>
          <label className="block font-semibold text-slate-700 mb-1">Role</label>
          <select value={role} onChange={(e) => setRole(e.target.value as SmartPosRole)} className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2">
            <option value="Owner">Owner</option>
            <option value="Manager">Manager</option>
            <option value="Kasir">Kasir</option>
            <option value="Akuntan">Akuntan</option>
          </select>
        </div>
        <button type="submit" className="px-4 py-2 rounded-lg bg-[#176B50] hover:bg-[#12553F] text-white font-semibold cursor-pointer h-[34px]">
          Tambah Staf
        </button>
      </form>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-slate-50 text-slate-500 border-b border-slate-200">
              <tr>
                <th className="text-left py-2.5 px-4 font-medium">Nama</th>
                <th className="text-left py-2.5 px-4 font-medium">Email</th>
                <th className="text-left py-2.5 px-4 font-medium">Role</th>
                <th className="text-left py-2.5 px-4 font-medium">Aktif Terakhir</th>
                <th className="text-left py-2.5 px-4 font-medium">Status</th>
                <th className="text-right py-2.5 px-4 font-medium">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {merchantUsers.map((u) => (
                <tr key={u.id} className="hover:bg-slate-50">
                  <td className="py-2.5 px-4 font-medium text-slate-900">{u.name}</td>
                  <td className="py-2.5 px-4 font-mono text-slate-600">{u.email}</td>
                  <td className="py-2.5 px-4 text-[#176B50] font-semibold">{u.role}</td>
                  <td className="py-2.5 px-4 font-mono tabular-nums text-slate-500">{formatDateID(u.lastActive)}</td>
                  <td className={`py-2.5 px-4 font-semibold ${u.active ? 'text-[#176B50]' : 'text-slate-400'}`}>
                    {u.active ? 'Aktif' : 'Nonaktif'}
                  </td>
                  <td className="py-2.5 px-4 text-right">
                    <button
                      type="button"
                      onClick={() => onToggleUser(u.id)}
                      className="text-slate-700 hover:text-[#176B50] font-semibold cursor-pointer"
                    >
                      {u.active ? 'Nonaktifkan' : 'Aktifkan'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
        <h3 className="text-sm font-bold text-slate-900">Matriks Hak Akses per Role</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
          {(Object.keys(ROLE_PERMISSION_MATRIX) as SmartPosRole[]).map((r) => (
            <div key={r} className="border border-slate-200 rounded-lg p-3 space-y-1.5">
              <div className="font-bold text-[#176B50]">{r}</div>
              <ul className="space-y-1 text-slate-600">
                {ROLE_PERMISSION_MATRIX[r].map((perm) => (
                  <li key={perm}>· {perm}</li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

/* ─────────────────────────── MODULE 10: DASHBOARD ADMINISTRASI & DOWNLOAD APK ─────────────────────────── */
export const SmartPosAdminView: React.FC<{
  merchants: SmartPosMerchant[];
  products: SmartPosProduct[];
  transactions: SmartPosTransaction[];
  users: SmartPosUser[];
  apkMeta: SmartPosApkMeta | null;
  onResetWorkspace: () => void;
}> = ({ merchants, products, transactions, users, apkMeta, onResetWorkspace }) => {
  const totalSalesAll = transactions
    .filter((t) => t.status === 'Selesai')
    .reduce((s, t) => s + t.total, 0);

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Dashboard Administrasi & Aplikasi Android</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Ringkasan lintas merchant dalam workspace simulasi terisolasi
          </p>
        </div>
        <button
          type="button"
          onClick={onResetWorkspace}
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold cursor-pointer whitespace-nowrap"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          Reset Data Simulasi
        </button>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500">Total Outlet Demo</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1">{merchants.length}</div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500">Total SKU</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1">{products.length}</div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500">Total Pengguna</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1">{users.length}</div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500">Omzet Gabungan</div>
          <div className="text-xl font-bold font-mono tabular-nums text-[#176B50] mt-1">{formatRupiah(totalSalesAll)}</div>
        </div>
      </div>

      {/* Download Android App Section — strictly honest: active ONLY if a real APK URL is configured in Admin Dashboard */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <div className="w-11 h-11 rounded-xl bg-emerald-50 text-[#176B50] flex items-center justify-center shrink-0">
            <Smartphone className="w-5 h-5" />
          </div>
          <div className="space-y-1">
            <h3 className="text-sm font-bold text-slate-900">Download Android App — SMARTPOS APK</h3>
            <p className="text-xs text-slate-600 leading-relaxed max-w-xl">
              Gunakan <strong>satu kode Demo Access yang sama</strong> (format <span className="font-mono">DEMOSDI###</span>) untuk mengaktifkan Website Demo maupun aplikasi Android SmartPOS. Masa berlaku kode mengikuti sistem pusat dan tidak direset saat berpindah perangkat.
            </p>
            {apkMeta?.apkAvailable && apkMeta.apkUrl ? (
              <p className="text-xs text-[#176B50] font-semibold">
                Status APK: Tersedia
                {apkMeta.apkVersion ? ` · Versi ${apkMeta.apkVersion}` : ''}
                {apkMeta.apkFileSize ? ` · ${apkMeta.apkFileSize}` : ''}
              </p>
            ) : (
              <p className="text-xs text-amber-800 font-medium">
                Status APK: Belum tersedia untuk diunduh (menunggu source code / file build APK diunggah dan URL diaktifkan melalui Manajemen Demo).
              </p>
            )}
          </div>
        </div>

        {apkMeta?.apkAvailable && apkMeta.apkUrl ? (
          <a
            href={apkMeta.apkUrl}
            target="_blank"
            rel="noopener noreferrer"
            download
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-[#176B50] hover:bg-[#12553F] text-white text-xs font-semibold whitespace-nowrap shrink-0"
          >
            <Download className="w-4 h-4" />
            Unduh APK Android
          </a>
        ) : (
          <button
            type="button"
            disabled
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-slate-100 border border-slate-200 text-slate-400 text-xs font-semibold whitespace-nowrap shrink-0 cursor-not-allowed"
          >
            <Download className="w-4 h-4" />
            APK Belum Tersedia
          </button>
        )}
      </div>

      <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 text-xs text-slate-600 leading-relaxed">
        <div className="font-bold text-slate-800 mb-1">Isolasi Data & Keamanan Workspace Demo</div>
        <p>
          Seluruh perubahan transaksi, produk, stok, jurnal, merchant, dan staf yang Anda lakukan pada website ini tersimpan khusus di ruang simulasi browser Anda (bukan database merchant produksi). Validasi kode akses tetap terhubung ke endpoint pusat <span className="font-mono">/api/demo-access/validate-code</span> dan <span className="font-mono">/api/demo-access/redeem</span>.
        </p>
      </div>
    </div>
  );
};
