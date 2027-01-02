export type SmartPosPaymentMethod = 'Tunai' | 'QRIS' | 'Transfer Bank' | 'Kartu Debit';

export type SmartPosRole = 'Owner' | 'Manager' | 'Kasir' | 'Akuntan';

export interface SmartPosMerchant {
  id: string;
  name: string;
  code: string;
  address: string;
  phone: string;
  taxPercent: number;
  receiptFooter: string;
  currency: 'IDR';
  active: boolean;
}

export interface SmartPosProduct {
  id: string;
  merchantId: string;
  sku: string;
  name: string;
  category: string;
  price: number;
  costPrice: number;
  stock: number;
  minStock: number;
  unit: string;
  image?: string;
  active: boolean;
}

export interface SmartPosCartItem {
  productId: string;
  name: string;
  sku: string;
  price: number;
  costPrice: number;
  qty: number;
}

export interface SmartPosTransaction {
  id: string;
  invoiceNo: string;
  merchantId: string;
  createdAt: string; // ISO
  cashierName: string;
  customerName: string;
  items: SmartPosCartItem[];
  subtotal: number;
  discount: number;
  taxAmount: number;
  total: number;
  paidAmount: number;
  changeAmount: number;
  paymentMethod: SmartPosPaymentMethod;
  status: 'Selesai' | 'Void';
  journalEntryId?: string;
}

export interface SmartPosStockMovement {
  id: string;
  merchantId: string;
  productId: string;
  productName: string;
  sku: string;
  type: 'Masuk' | 'Keluar' | 'Penjualan' | 'Void' | 'Opname';
  qtyDelta: number;
  stockAfter: number;
  note: string;
  createdAt: string;
  actor: string;
}

export type AccountType = 'Aset' | 'Kewajiban' | 'Ekuitas' | 'Pendapatan' | 'Beban';

export interface SmartPosAccount {
  code: string;
  name: string;
  type: AccountType;
  normalBalance: 'Debit' | 'Kredit';
}

export interface SmartPosJournalLine {
  accountCode: string;
  accountName: string;
  debit: number;
  credit: number;
}

export interface SmartPosJournalEntry {
  id: string;
  merchantId: string;
  date: string; // ISO
  reference: string;
  description: string;
  source: 'POS' | 'Void' | 'Inventori' | 'Manual';
  lines: SmartPosJournalLine[];
}

export interface SmartPosUser {
  id: string;
  merchantId: string;
  name: string;
  email: string;
  role: SmartPosRole;
  active: boolean;
  lastActive: string;
}

export interface SmartPosWorkspaceState {
  merchants: SmartPosMerchant[];
  activeMerchantId: string;
  products: SmartPosProduct[];
  transactions: SmartPosTransaction[];
  stockMovements: SmartPosStockMovement[];
  accounts: SmartPosAccount[];
  journals: SmartPosJournalEntry[];
  users: SmartPosUser[];
}

export const ROLE_PERMISSION_MATRIX: Record<SmartPosRole, string[]> = {
  Owner: [
    'Dashboard Penjualan',
    'POS / Kasir',
    'Manajemen Produk',
    'Inventori & Opname',
    'Riwayat & Void Transaksi',
    'Laporan & Ekspor CSV',
    'Akuntansi Double-Entry',
    'Manajemen Merchant',
    'Manajemen User & Role',
    'Dashboard Administrasi',
  ],
  Manager: [
    'Dashboard Penjualan',
    'POS / Kasir',
    'Manajemen Produk',
    'Inventori & Opname',
    'Riwayat & Void Transaksi',
    'Laporan & Ekspor CSV',
  ],
  Kasir: ['Dashboard Penjualan', 'POS / Kasir', 'Riwayat Transaksi'],
  Akuntan: [
    'Dashboard Penjualan',
    'Riwayat Transaksi',
    'Laporan & Ekspor CSV',
    'Akuntansi Double-Entry',
  ],
};

export function formatRupiah(value: number): string {
  const safe = Number.isFinite(value) ? Math.round(value) : 0;
  const prefix = safe < 0 ? '-Rp ' : 'Rp ';
  return `${prefix}${Math.abs(safe).toLocaleString('id-ID')}`;
}

export function formatDateID(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '-';
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const yyyy = d.getFullYear();
  return `${dd}/${mm}/${yyyy}`;
}

export function formatDateTimeID(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '-';
  const hh = String(d.getHours()).padStart(2, '0');
  const mi = String(d.getMinutes()).padStart(2, '0');
  return `${formatDateID(iso)} ${hh}:${mi}`;
}

export function getPaymentAccountCode(method: SmartPosPaymentMethod): { code: string; name: string } {
  if (method === 'Tunai') return { code: '1101', name: 'Kas Kasir' };
  return { code: '1102', name: 'Bank & Settlement QRIS' };
}

export function buildSaleJournalEntry(params: {
  id: string;
  merchantId: string;
  date: string;
  invoiceNo: string;
  paymentMethod: SmartPosPaymentMethod;
  subtotal: number;
  discount: number;
  taxAmount: number;
  total: number;
  cogs: number;
}): SmartPosJournalEntry {
  const debitAcc = getPaymentAccountCode(params.paymentMethod);
  const netSales = Math.max(0, params.subtotal - params.discount);
  const lines: SmartPosJournalLine[] = [
    {
      accountCode: debitAcc.code,
      accountName: debitAcc.name,
      debit: params.total,
      credit: 0,
    },
    {
      accountCode: '4101',
      accountName: 'Pendapatan Penjualan',
      debit: 0,
      credit: netSales,
    },
  ];
  if (params.taxAmount > 0) {
    lines.push({
      accountCode: '2101',
      accountName: 'PPN Keluaran',
      debit: 0,
      credit: params.taxAmount,
    });
  }
  if (params.cogs > 0) {
    lines.push(
      {
        accountCode: '5101',
        accountName: 'Harga Pokok Penjualan (HPP)',
        debit: params.cogs,
        credit: 0,
      },
      {
        accountCode: '1201',
        accountName: 'Persediaan Barang Dagang',
        debit: 0,
        credit: params.cogs,
      }
    );
  }
  return {
    id: params.id,
    merchantId: params.merchantId,
    date: params.date,
    reference: params.invoiceNo,
    description: `Penjualan POS ${params.invoiceNo} (${params.paymentMethod})`,
    source: 'POS',
    lines,
  };
}

export function buildVoidReversalJournalEntry(
  original: SmartPosJournalEntry,
  newId: string,
  date: string,
  invoiceNo: string
): SmartPosJournalEntry {
  return {
    id: newId,
    merchantId: original.merchantId,
    date,
    reference: `VOID-${invoiceNo}`,
    description: `Jurnal pembalik void transaksi ${invoiceNo}`,
    source: 'Void',
    lines: original.lines.map((line) => ({
      accountCode: line.accountCode,
      accountName: line.accountName,
      debit: line.credit,
      credit: line.debit,
    })),
  };
}

export function createInitialSmartPosWorkspace(): SmartPosWorkspaceState {
  const now = new Date();
  const daysAgo = (days: number, hour = 10, min = 30) => {
    const d = new Date(now);
    d.setDate(d.getDate() - days);
    d.setHours(hour, min, 0, 0);
    return d.toISOString();
  };

  const merchants: SmartPosMerchant[] = [
    {
      id: 'm-malang-01',
      name: 'Kopi Aruna — Malang Flagship',
      code: 'ARN-MLG',
      address: 'Jl. Ijen Boulevard No. 42, Malang',
      phone: '0341-5550192',
      taxPercent: 10,
      receiptFooter: 'Terima kasih telah berkunjung ke Kopi Aruna. Simpan struk sebagai bukti transaksi.',
      currency: 'IDR',
      active: true,
    },
    {
      id: 'm-sby-02',
      name: 'Kopi Aruna — Surabaya Barat',
      code: 'ARN-SBY',
      address: 'Jl. Mayjen Sungkono No. 88, Surabaya',
      phone: '031-7314420',
      taxPercent: 11,
      receiptFooter: 'Terima kasih telah bertransaksi di outlet Surabaya Barat.',
      currency: 'IDR',
      active: true,
    },
  ];

  const accounts: SmartPosAccount[] = [
    { code: '1101', name: 'Kas Kasir', type: 'Aset', normalBalance: 'Debit' },
    { code: '1102', name: 'Bank & Settlement QRIS', type: 'Aset', normalBalance: 'Debit' },
    { code: '1103', name: 'Piutang Usaha (AR)', type: 'Aset', normalBalance: 'Debit' },
    { code: '1201', name: 'Persediaan Barang Dagang', type: 'Aset', normalBalance: 'Debit' },
    { code: '2101', name: 'PPN Keluaran', type: 'Kewajiban', normalBalance: 'Kredit' },
    { code: '2102', name: 'Hutang Usaha (AP)', type: 'Kewajiban', normalBalance: 'Kredit' },
    { code: '3101', name: 'Modal Pemilik', type: 'Ekuitas', normalBalance: 'Kredit' },
    { code: '4101', name: 'Pendapatan Penjualan', type: 'Pendapatan', normalBalance: 'Kredit' },
    { code: '5101', name: 'Harga Pokok Penjualan (HPP)', type: 'Beban', normalBalance: 'Debit' },
    { code: '5201', name: 'Beban Operasional Outlet', type: 'Beban', normalBalance: 'Debit' },
  ];

  const products: SmartPosProduct[] = [
    {
      id: 'p-1',
      merchantId: 'm-malang-01',
      sku: 'KPI-001',
      name: 'Es Kopi Susu Gula Aren',
      category: 'Kopi',
      price: 22000,
      costPrice: 9500,
      stock: 48,
      minStock: 15,
      unit: 'cup',
      image: '/images/demo/smartpos/coffee.jpg',
      active: true,
    },
    {
      id: 'p-2',
      merchantId: 'm-malang-01',
      sku: 'MTC-002',
      name: 'Matcha Cream Latte',
      category: 'Non-Kopi',
      price: 28000,
      costPrice: 12000,
      stock: 32,
      minStock: 12,
      unit: 'cup',
      image: '/images/demo/smartpos/matcha.jpg',
      active: true,
    },
    {
      id: 'p-3',
      merchantId: 'm-malang-01',
      sku: 'PST-003',
      name: 'Butter Croissant Artisan',
      category: 'Pastry',
      price: 24000,
      costPrice: 11000,
      stock: 9,
      minStock: 10,
      unit: 'pcs',
      image: '/images/demo/smartpos/croissant.jpg',
      active: true,
    },
    {
      id: 'p-4',
      merchantId: 'm-malang-01',
      sku: 'KPI-004',
      name: 'Americano Arabika Gayo',
      category: 'Kopi',
      price: 18000,
      costPrice: 7000,
      stock: 60,
      minStock: 15,
      unit: 'cup',
      active: true,
    },
    {
      id: 'p-5',
      merchantId: 'm-malang-01',
      sku: 'PST-005',
      name: 'Cinnamon Roll Glazed',
      category: 'Pastry',
      price: 21000,
      costPrice: 9500,
      stock: 6,
      minStock: 10,
      unit: 'pcs',
      active: true,
    },
    {
      id: 'p-6',
      merchantId: 'm-malang-01',
      sku: 'RTD-006',
      name: 'Cold Brew Bottle 250ml',
      category: 'Kemasan',
      price: 35000,
      costPrice: 16500,
      stock: 22,
      minStock: 8,
      unit: 'botol',
      active: true,
    },
    {
      id: 'p-7',
      merchantId: 'm-sby-02',
      sku: 'SBY-001',
      name: 'Es Kopi Susu Gula Aren',
      category: 'Kopi',
      price: 25000,
      costPrice: 10000,
      stock: 36,
      minStock: 12,
      unit: 'cup',
      image: '/images/demo/smartpos/coffee.jpg',
      active: true,
    },
    {
      id: 'p-8',
      merchantId: 'm-sby-02',
      sku: 'SBY-002',
      name: 'Matcha Cream Latte',
      category: 'Non-Kopi',
      price: 30000,
      costPrice: 12500,
      stock: 8,
      minStock: 10,
      unit: 'cup',
      image: '/images/demo/smartpos/matcha.jpg',
      active: true,
    },
  ];

  const txSeeds: Array<{
    id: string;
    inv: string;
    merchantId: string;
    date: string;
    customer: string;
    cashier: string;
    method: SmartPosPaymentMethod;
    items: SmartPosCartItem[];
    discount: number;
    taxRate: number;
  }> = [
    {
      id: 'tx-101',
      inv: 'INV-202701-001',
      merchantId: 'm-malang-01',
      date: daysAgo(2, 9, 15),
      customer: 'Bapak Dimas',
      cashier: 'Rani Puspita',
      method: 'QRIS',
      items: [
        { productId: 'p-1', name: 'Es Kopi Susu Gula Aren', sku: 'KPI-001', price: 22000, costPrice: 9500, qty: 3 },
        { productId: 'p-3', name: 'Butter Croissant Artisan', sku: 'PST-003', price: 24000, costPrice: 11000, qty: 2 },
      ],
      discount: 0,
      taxRate: 0.1,
    },
    {
      id: 'tx-102',
      inv: 'INV-202701-002',
      merchantId: 'm-malang-01',
      date: daysAgo(1, 14, 40),
      customer: 'Ibu Sari',
      cashier: 'Rani Puspita',
      method: 'Tunai',
      items: [
        { productId: 'p-2', name: 'Matcha Cream Latte', sku: 'MTC-002', price: 28000, costPrice: 12000, qty: 2 },
        { productId: 'p-6', name: 'Cold Brew Bottle 250ml', sku: 'RTD-006', price: 35000, costPrice: 16500, qty: 1 },
      ],
      discount: 5000,
      taxRate: 0.1,
    },
    {
      id: 'tx-103',
      inv: 'INV-202701-003',
      merchantId: 'm-malang-01',
      date: daysAgo(0, 10, 20),
      customer: 'Walk-in Guest',
      cashier: 'Fajar Nugroho',
      method: 'Kartu Debit',
      items: [
        { productId: 'p-4', name: 'Americano Arabika Gayo', sku: 'KPI-004', price: 18000, costPrice: 7000, qty: 2 },
        { productId: 'p-5', name: 'Cinnamon Roll Glazed', sku: 'PST-005', price: 21000, costPrice: 9500, qty: 2 },
        { productId: 'p-1', name: 'Es Kopi Susu Gula Aren', sku: 'KPI-001', price: 22000, costPrice: 9500, qty: 1 },
      ],
      discount: 0,
      taxRate: 0.1,
    },
    {
      id: 'tx-104',
      inv: 'INV-202701-S01',
      merchantId: 'm-sby-02',
      date: daysAgo(0, 11, 5),
      customer: 'PT Maju Karya',
      cashier: 'Dina Maharani',
      method: 'Transfer Bank',
      items: [
        { productId: 'p-7', name: 'Es Kopi Susu Gula Aren', sku: 'SBY-001', price: 25000, costPrice: 10000, qty: 6 },
        { productId: 'p-8', name: 'Matcha Cream Latte', sku: 'SBY-002', price: 30000, costPrice: 12500, qty: 4 },
      ],
      discount: 10000,
      taxRate: 0.11,
    },
  ];

  const transactions: SmartPosTransaction[] = [];
  const journals: SmartPosJournalEntry[] = [
    {
      id: 'jr-init-mlg',
      merchantId: 'm-malang-01',
      date: daysAgo(5, 8, 0),
      reference: 'OPEN-MLG-001',
      description: 'Saldo awal modal & persediaan outlet Malang',
      source: 'Manual',
      lines: [
        { accountCode: '1101', accountName: 'Kas Kasir', debit: 2500000, credit: 0 },
        { accountCode: '1102', accountName: 'Bank & Settlement QRIS', debit: 8000000, credit: 0 },
        { accountCode: '1201', accountName: 'Persediaan Barang Dagang', debit: 4500000, credit: 0 },
        { accountCode: '3101', accountName: 'Modal Pemilik', debit: 0, credit: 15000000 },
      ],
    },
    {
      id: 'jr-init-sby',
      merchantId: 'm-sby-02',
      date: daysAgo(5, 8, 0),
      reference: 'OPEN-SBY-001',
      description: 'Saldo awal modal & persediaan outlet Surabaya Barat',
      source: 'Manual',
      lines: [
        { accountCode: '1101', accountName: 'Kas Kasir', debit: 1500000, credit: 0 },
        { accountCode: '1102', accountName: 'Bank & Settlement QRIS', debit: 5000000, credit: 0 },
        { accountCode: '1201', accountName: 'Persediaan Barang Dagang', debit: 2500000, credit: 0 },
        { accountCode: '3101', accountName: 'Modal Pemilik', debit: 0, credit: 9000000 },
      ],
    },
  ];

  txSeeds.forEach((seed, idx) => {
    const subtotal = seed.items.reduce((acc, i) => acc + i.price * i.qty, 0);
    const net = Math.max(0, subtotal - seed.discount);
    const taxAmount = Math.round(net * seed.taxRate);
    const total = net + taxAmount;
    const cogs = seed.items.reduce((acc, i) => acc + i.costPrice * i.qty, 0);
    const jId = `jr-tx-${idx + 1}`;
    transactions.push({
      id: seed.id,
      invoiceNo: seed.inv,
      merchantId: seed.merchantId,
      createdAt: seed.date,
      cashierName: seed.cashier,
      customerName: seed.customer,
      items: seed.items,
      subtotal,
      discount: seed.discount,
      taxAmount,
      total,
      paidAmount: total,
      changeAmount: 0,
      paymentMethod: seed.method,
      status: 'Selesai',
      journalEntryId: jId,
    });
    journals.push(
      buildSaleJournalEntry({
        id: jId,
        merchantId: seed.merchantId,
        date: seed.date,
        invoiceNo: seed.inv,
        paymentMethod: seed.method,
        subtotal,
        discount: seed.discount,
        taxAmount,
        total,
        cogs,
      })
    );
  });

  const stockMovements: SmartPosStockMovement[] = [
    {
      id: 'sm-1',
      merchantId: 'm-malang-01',
      productId: 'p-1',
      productName: 'Es Kopi Susu Gula Aren',
      sku: 'KPI-001',
      type: 'Masuk',
      qtyDelta: 52,
      stockAfter: 52,
      note: 'Restock bahan baku harian gudang pusat',
      createdAt: daysAgo(3, 7, 45),
      actor: 'Budi Santoso',
    },
    {
      id: 'sm-2',
      merchantId: 'm-malang-01',
      productId: 'p-3',
      productName: 'Butter Croissant Artisan',
      sku: 'PST-003',
      type: 'Penjualan',
      qtyDelta: -2,
      stockAfter: 9,
      note: 'Terjual via INV-202701-001',
      createdAt: daysAgo(2, 9, 15),
      actor: 'Rani Puspita',
    },
    {
      id: 'sm-3',
      merchantId: 'm-sby-02',
      productId: 'p-8',
      productName: 'Matcha Cream Latte',
      sku: 'SBY-002',
      type: 'Penjualan',
      qtyDelta: -4,
      stockAfter: 8,
      note: 'Terjual via INV-202701-S01',
      createdAt: daysAgo(0, 11, 5),
      actor: 'Dina Maharani',
    },
  ];

  const users: SmartPosUser[] = [
    {
      id: 'u-1',
      merchantId: 'm-malang-01',
      name: 'Budi Santoso',
      email: 'owner@kopiaruna.demo',
      role: 'Owner',
      active: true,
      lastActive: daysAgo(0, 11, 30),
    },
    {
      id: 'u-2',
      merchantId: 'm-malang-01',
      name: 'Rani Puspita',
      email: 'rani.kasir@kopiaruna.demo',
      role: 'Kasir',
      active: true,
      lastActive: daysAgo(0, 10, 45),
    },
    {
      id: 'u-3',
      merchantId: 'm-malang-01',
      name: 'Hendra Wijaya',
      email: 'hendra.acc@kopiaruna.demo',
      role: 'Akuntan',
      active: true,
      lastActive: daysAgo(1, 16, 15),
    },
    {
      id: 'u-4',
      merchantId: 'm-sby-02',
      name: 'Dina Maharani',
      email: 'dina.mgr@kopiaruna.demo',
      role: 'Manager',
      active: true,
      lastActive: daysAgo(0, 11, 5),
    },
  ];

  return {
    merchants,
    activeMerchantId: merchants[0].id,
    products,
    transactions: transactions.sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt)),
    stockMovements: stockMovements.sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt)),
    accounts,
    journals: journals.sort((a, b) => Date.parse(b.date) - Date.parse(a.date)),
    users,
  };
}
