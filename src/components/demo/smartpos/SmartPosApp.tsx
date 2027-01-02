import React, { useEffect, useMemo, useState } from 'react';
import {
  BarChart3,
  BookOpen,
  Building2,
  Download,
  LayoutDashboard,
  Menu,
  Minus,
  Package,
  Plus,
  Receipt,
  Settings,
  ShoppingCart,
  Store,
  Trash2,
  Users,
  Warehouse,
  X,
} from 'lucide-react';
import {
  buildSaleJournalEntry,
  buildVoidReversalJournalEntry,
  createInitialSmartPosWorkspace,
  formatDateTimeID,
  formatRupiah,
  type SmartPosCartItem,
  type SmartPosJournalEntry,
  type SmartPosMerchant,
  type SmartPosPaymentMethod,
  type SmartPosProduct,
  type SmartPosTransaction,
  type SmartPosUser,
  type SmartPosWorkspaceState,
} from './smartposData';
import { SmartPosAccountingView } from './SmartPosAccountingView';
import {
  SmartPosAdminView,
  SmartPosInventoryView,
  SmartPosMerchantsView,
  SmartPosProductsView,
  SmartPosReportsView,
  SmartPosTransactionsView,
  SmartPosUsersView,
  type SmartPosApkMeta,
} from './SmartPosOperationsViews';

type SmartPosModule =
  | 'dashboard'
  | 'pos'
  | 'products'
  | 'inventory'
  | 'transactions'
  | 'reports'
  | 'accounting'
  | 'merchants'
  | 'users'
  | 'admin';

const WORKSPACE_STORAGE_KEY = 'smartpos_demo_workspace_v1';

interface SmartPosAppProps {
  onNavigate: (path: string) => void;
  onConsultApp?: (appName: string) => void;
}

function loadWorkspace(): SmartPosWorkspaceState {
  if (typeof window === 'undefined') return createInitialSmartPosWorkspace();
  try {
    const raw = window.localStorage.getItem(WORKSPACE_STORAGE_KEY);
    if (!raw) return createInitialSmartPosWorkspace();
    const parsed = JSON.parse(raw) as SmartPosWorkspaceState;
    if (Array.isArray(parsed?.merchants) && parsed.merchants.length > 0 && Array.isArray(parsed.products)) {
      return parsed;
    }
  } catch {
    // ignore invalid cache
  }
  return createInitialSmartPosWorkspace();
}

export const SmartPosApp: React.FC<SmartPosAppProps> = ({ onNavigate }) => {
  const [workspace, setWorkspace] = useState<SmartPosWorkspaceState>(() => loadWorkspace());
  const [activeModule, setActiveModule] = useState<SmartPosModule>('dashboard');
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [apkMeta, setApkMeta] = useState<SmartPosApkMeta | null>(null);

  // POS Cart state (isolated per session)
  const [cart, setCart] = useState<SmartPosCartItem[]>([]);
  const [posSearch, setPosSearch] = useState('');
  const [posCategory, setPosCategory] = useState('Semua');
  const [discountInput, setDiscountInput] = useState('0');
  const [customerName, setCustomerName] = useState('Walk-in Customer');
  const [paymentMethod, setPaymentMethod] = useState<SmartPosPaymentMethod>('QRIS');
  const [paidInput, setPaidInput] = useState('');
  const [lastReceipt, setLastReceipt] = useState<SmartPosTransaction | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 3200);
  };

  useEffect(() => {
    try {
      window.localStorage.setItem(WORKSPACE_STORAGE_KEY, JSON.stringify(workspace));
    } catch {
      // ignore storage quota errors
    }
  }, [workspace]);

  // Fetch real APK download metadata from SmartTech backend (never fake URLs)
  useEffect(() => {
    let active = true;
    fetch('/api/demo-access/product-meta/smartpos', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (!active || !json?.success || !json?.data) return;
        setApkMeta({
          apkAvailable: Boolean(json.data.apkAvailable),
          apkUrl: json.data.apkUrl || null,
          apkVersion: json.data.apkVersion || null,
          apkFileSize: json.data.apkFileSize || null,
          websiteUrl: json.data.websiteUrl || '',
        });
      })
      .catch(() => {
        // leave null so APK button safely stays disabled
      });
    return () => {
      active = false;
    };
  }, []);

  const activeMerchant = useMemo(
    () =>
      workspace.merchants.find((m) => m.id === workspace.activeMerchantId) ||
      workspace.merchants[0],
    [workspace.merchants, workspace.activeMerchantId]
  );

  const merchantProducts = useMemo(
    () => workspace.products.filter((p) => p.merchantId === activeMerchant.id && p.active),
    [workspace.products, activeMerchant.id]
  );

  const merchantTransactions = useMemo(
    () => workspace.transactions.filter((t) => t.merchantId === activeMerchant.id),
    [workspace.transactions, activeMerchant.id]
  );

  const completedTx = useMemo(
    () => merchantTransactions.filter((t) => t.status === 'Selesai'),
    [merchantTransactions]
  );

  const totalRevenue = completedTx.reduce((s, t) => s + t.total, 0);
  const lowStockCount = merchantProducts.filter((p) => p.stock <= p.minStock).length;

  // POS calculations
  const posCategories = useMemo(
    () => ['Semua', ...Array.from(new Set(merchantProducts.map((p) => p.category)))],
    [merchantProducts]
  );
  const filteredPosProducts = useMemo(() => {
    return merchantProducts.filter((p) => {
      if (posCategory !== 'Semua' && p.category !== posCategory) return false;
      if (posSearch.trim()) {
        const q = posSearch.trim().toLowerCase();
        return p.name.toLowerCase().includes(q) || p.sku.toLowerCase().includes(q);
      }
      return true;
    });
  }, [merchantProducts, posCategory, posSearch]);

  const cartSubtotal = cart.reduce((s, i) => s + i.price * i.qty, 0);
  const cartDiscount = Math.min(cartSubtotal, Math.max(0, Math.round(Number(discountInput) || 0)));
  const cartNet = Math.max(0, cartSubtotal - cartDiscount);
  const cartTax = Math.round(cartNet * (activeMerchant.taxPercent / 100));
  const cartTotal = cartNet + cartTax;
  const parsedPaid = paidInput.trim() === '' ? cartTotal : Math.max(0, Math.round(Number(paidInput) || 0));
  const cartChange = paymentMethod === 'Tunai' ? Math.max(0, parsedPaid - cartTotal) : 0;

  const addToCart = (p: SmartPosProduct) => {
    if (p.stock <= 0) {
      showToast(`Stok ${p.name} sedang habis.`);
      return;
    }
    setCart((prev) => {
      const existing = prev.find((i) => i.productId === p.id);
      if (existing) {
        if (existing.qty >= p.stock) {
          showToast(`Maksimal stok tersedia untuk ${p.name}: ${p.stock}.`);
          return prev;
        }
        return prev.map((i) => (i.productId === p.id ? { ...i, qty: i.qty + 1 } : i));
      }
      return [
        ...prev,
        {
          productId: p.id,
          name: p.name,
          sku: p.sku,
          price: p.price,
          costPrice: p.costPrice,
          qty: 1,
        },
      ];
    });
  };

  const updateCartQty = (productId: string, delta: number) => {
    const prod = merchantProducts.find((p) => p.id === productId);
    setCart((prev) =>
      prev
        .map((i) => {
          if (i.productId !== productId) return i;
          const next = i.qty + delta;
          if (prod && next > prod.stock) {
            showToast(`Stok tersisa ${prod.stock}.`);
            return i;
          }
          return { ...i, qty: next };
        })
        .filter((i) => i.qty > 0)
    );
  };

  const handleCheckout = () => {
    if (cart.length === 0) {
      showToast('Tambahkan minimal satu produk ke keranjang.');
      return;
    }
    if (paymentMethod === 'Tunai' && parsedPaid < cartTotal) {
      showToast('Jumlah uang tunai kurang dari total pembayaran.');
      return;
    }
    const nowIso = new Date().toISOString();
    const invNo = `INV-${activeMerchant.code}-${String(Date.now()).slice(-5)}`;
    const txId = `tx-${Date.now()}`;
    const jId = `jr-${Date.now()}`;
    const cogs = cart.reduce((s, i) => s + i.costPrice * i.qty, 0);

    const newTx: SmartPosTransaction = {
      id: txId,
      invoiceNo: invNo,
      merchantId: activeMerchant.id,
      createdAt: nowIso,
      cashierName: 'Kasir Demo',
      customerName: customerName.trim() || 'Walk-in Customer',
      items: [...cart],
      subtotal: cartSubtotal,
      discount: cartDiscount,
      taxAmount: cartTax,
      total: cartTotal,
      paidAmount: paymentMethod === 'Tunai' ? parsedPaid : cartTotal,
      changeAmount: cartChange,
      paymentMethod,
      status: 'Selesai',
      journalEntryId: jId,
    };

    const newJournal = buildSaleJournalEntry({
      id: jId,
      merchantId: activeMerchant.id,
      date: nowIso,
      invoiceNo: invNo,
      paymentMethod,
      subtotal: cartSubtotal,
      discount: cartDiscount,
      taxAmount: cartTax,
      total: cartTotal,
      cogs,
    });

    setWorkspace((prev) => {
      const updatedProducts = prev.products.map((p) => {
        const line = cart.find((c) => c.productId === p.id);
        return line ? { ...p, stock: Math.max(0, p.stock - line.qty) } : p;
      });
      const newMovements = cart.map((line, idx) => {
        const afterProd = updatedProducts.find((p) => p.id === line.productId);
        return {
          id: `sm-${Date.now()}-${idx}`,
          merchantId: activeMerchant.id,
          productId: line.productId,
          productName: line.name,
          sku: line.sku,
          type: 'Penjualan' as const,
          qtyDelta: -line.qty,
          stockAfter: afterProd ? afterProd.stock : 0,
          note: `Terjual via ${invNo}`,
          createdAt: nowIso,
          actor: 'Kasir Demo',
        };
      });
      return {
        ...prev,
        products: updatedProducts,
        transactions: [newTx, ...prev.transactions],
        stockMovements: [...newMovements, ...prev.stockMovements],
        journals: [newJournal, ...prev.journals],
      };
    });

    setLastReceipt(newTx);
    setCart([]);
    setDiscountInput('0');
    setPaidInput('');
    showToast(`Transaksi ${invNo} berhasil · stok & jurnal otomatis diperbarui.`);
  };

  const handleVoidTransaction = (txId: string) => {
    const target = workspace.transactions.find((t) => t.id === txId);
    if (!target || target.status === 'Void') return;
    const nowIso = new Date().toISOString();
    const originalJournal = workspace.journals.find((j) => j.id === target.journalEntryId);
    const reversalJournal = originalJournal
      ? buildVoidReversalJournalEntry(originalJournal, `jr-void-${Date.now()}`, nowIso, target.invoiceNo)
      : undefined;

    setWorkspace((prev) => {
      const updatedProducts = prev.products.map((p) => {
        const item = target.items.find((i) => i.productId === p.id);
        return item ? { ...p, stock: p.stock + item.qty } : p;
      });
      const restockMoves = target.items.map((item, idx) => {
        const afterProd = updatedProducts.find((p) => p.id === item.productId);
        return {
          id: `sm-void-${Date.now()}-${idx}`,
          merchantId: target.merchantId,
          productId: item.productId,
          productName: item.name,
          sku: item.sku,
          type: 'Void' as const,
          qtyDelta: item.qty,
          stockAfter: afterProd ? afterProd.stock : 0,
          note: `Pengembalian void ${target.invoiceNo}`,
          createdAt: nowIso,
          actor: 'Owner Demo',
        };
      });
      return {
        ...prev,
        products: updatedProducts,
        transactions: prev.transactions.map((t) => (t.id === txId ? { ...t, status: 'Void' } : t)),
        stockMovements: [...restockMoves, ...prev.stockMovements],
        journals: reversalJournal ? [reversalJournal, ...prev.journals] : prev.journals,
      };
    });
    showToast(`Transaksi ${target.invoiceNo} di-void · stok & jurnal pembalik tercatat.`);
  };

  const handleSaveProduct = (p: SmartPosProduct) => {
    setWorkspace((prev) => {
      const exists = prev.products.some((x) => x.id === p.id);
      return {
        ...prev,
        products: exists
          ? prev.products.map((x) => (x.id === p.id ? p : x))
          : [p, ...prev.products],
      };
    });
    showToast(`Produk ${p.name} tersimpan.`);
  };

  const handleDeleteProduct = (id: string) => {
    setWorkspace((prev) => ({
      ...prev,
      products: prev.products.filter((p) => p.id !== id),
    }));
    showToast('Produk dihapus dari simulasi outlet.');
  };

  const handleAdjustStock = (params: {
    productId: string;
    type: 'Masuk' | 'Keluar' | 'Opname';
    qty: number;
    note: string;
  }) => {
    const prod = workspace.products.find((p) => p.id === params.productId);
    if (!prod) return;
    const nextStock =
      params.type === 'Masuk'
        ? prod.stock + params.qty
        : params.type === 'Keluar'
          ? Math.max(0, prod.stock - params.qty)
          : Math.max(0, params.qty);
    const delta = nextStock - prod.stock;
    setWorkspace((prev) => ({
      ...prev,
      products: prev.products.map((p) => (p.id === prod.id ? { ...p, stock: nextStock } : p)),
      stockMovements: [
        {
          id: `sm-${Date.now()}`,
          merchantId: prod.merchantId,
          productId: prod.id,
          productName: prod.name,
          sku: prod.sku,
          type: params.type,
          qtyDelta: delta,
          stockAfter: nextStock,
          note: params.note,
          createdAt: new Date().toISOString(),
          actor: 'Owner Demo',
        },
        ...prev.stockMovements,
      ],
    }));
    showToast(`Stok ${prod.name} diperbarui menjadi ${nextStock} ${prod.unit}.`);
  };

  const handleAddJournal = (entry: SmartPosJournalEntry) => {
    setWorkspace((prev) => ({ ...prev, journals: [entry, ...prev.journals] }));
  };

  const handleSelectMerchant = (id: string) => {
    setWorkspace((prev) => ({ ...prev, activeMerchantId: id }));
    setCart([]);
    showToast('Outlet aktif berhasil diganti.');
  };

  const handleUpdateMerchant = (m: SmartPosMerchant) => {
    setWorkspace((prev) => ({
      ...prev,
      merchants: prev.merchants.map((x) => (x.id === m.id ? m : x)),
    }));
    showToast(`Profil ${m.name} diperbarui.`);
  };

  const handleAddMerchant = (m: SmartPosMerchant) => {
    setWorkspace((prev) => ({
      ...prev,
      merchants: [...prev.merchants, m],
      activeMerchantId: m.id,
    }));
    setCart([]);
    showToast(`Cabang demo ${m.name} ditambahkan.`);
  };

  const handleAddUser = (u: SmartPosUser) => {
    setWorkspace((prev) => ({ ...prev, users: [u, ...prev.users] }));
    showToast(`Pengguna ${u.name} (${u.role}) ditambahkan.`);
  };

  const handleToggleUser = (id: string) => {
    setWorkspace((prev) => ({
      ...prev,
      users: prev.users.map((u) => (u.id === id ? { ...u, active: !u.active } : u)),
    }));
  };

  const handleResetWorkspace = () => {
    const fresh = createInitialSmartPosWorkspace();
    setWorkspace(fresh);
    setCart([]);
    showToast('Data simulasi SmartPOS berhasil direset ke kondisi awal.');
  };

  const navItems: Array<{ id: SmartPosModule; label: string; icon: React.ReactNode }> = [
    { id: 'dashboard', label: 'Dashboard', icon: <LayoutDashboard className="w-4 h-4" /> },
    { id: 'pos', label: 'POS / Kasir', icon: <ShoppingCart className="w-4 h-4" /> },
    { id: 'products', label: 'Produk', icon: <Package className="w-4 h-4" /> },
    { id: 'inventory', label: 'Inventori', icon: <Warehouse className="w-4 h-4" /> },
    { id: 'transactions', label: 'Transaksi', icon: <Receipt className="w-4 h-4" /> },
    { id: 'reports', label: 'Laporan', icon: <BarChart3 className="w-4 h-4" /> },
    { id: 'accounting', label: 'Akuntansi', icon: <BookOpen className="w-4 h-4" /> },
    { id: 'merchants', label: 'Merchant', icon: <Building2 className="w-4 h-4" /> },
    { id: 'users', label: 'Pengguna & Role', icon: <Users className="w-4 h-4" /> },
    { id: 'admin', label: 'Administrasi & APK', icon: <Settings className="w-4 h-4" /> },
  ];

  const selectModule = (id: SmartPosModule) => {
    setActiveModule(id);
    setMobileDrawerOpen(false);
  };

  return (
    <div
      className="min-h-screen bg-[#F5F7F6] text-slate-900 flex"
      style={{ fontFamily: "'Plus Jakarta Sans', system-ui, sans-serif" }}
    >
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex flex-col w-64 bg-[#176B50] text-white shrink-0 sticky top-0 h-screen">
        <div className="px-5 py-5 border-b border-white/15">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-[#28A879] flex items-center justify-center shrink-0">
              <Store className="w-4 h-4 text-white" />
            </div>
            <div className="min-w-0">
              <div className="font-bold text-sm tracking-tight leading-none">SMARTPOS</div>
              <div className="text-[11px] text-emerald-100/80 mt-0.5 truncate">
                POS & Accounting Demo
              </div>
            </div>
          </div>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
          {navItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => selectModule(item.id)}
              className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer text-left ${
                activeModule === item.id
                  ? 'bg-white text-[#176B50]'
                  : 'text-emerald-50 hover:bg-white/10'
              }`}
            >
              {item.icon}
              <span className="truncate">{item.label}</span>
            </button>
          ))}
        </nav>

        <div className="p-4 border-t border-white/15 space-y-2 text-[11px] text-emerald-100/90">
          <div className="font-medium truncate">{activeMerchant.name}</div>
          <button
            type="button"
            onClick={() => onNavigate('/demos')}
            className="w-full py-2 rounded-lg bg-white/10 hover:bg-white/20 text-white font-semibold cursor-pointer"
          >
            Kembali ke Katalog Demo
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileDrawerOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="w-64 bg-[#176B50] text-white flex flex-col h-full p-3 space-y-2">
            <div className="flex items-center justify-between px-2 py-2 border-b border-white/15">
              <span className="font-bold text-sm">SMARTPOS</span>
              <button
                type="button"
                onClick={() => setMobileDrawerOpen(false)}
                aria-label="Tutup menu"
                className="p-1 text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto space-y-1">
              {navItems.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => selectModule(item.id)}
                  className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-xs font-semibold cursor-pointer ${
                    activeModule === item.id ? 'bg-white text-[#176B50]' : 'text-emerald-50'
                  }`}
                >
                  {item.icon}
                  <span>{item.label}</span>
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => onNavigate('/demos')}
              className="w-full py-2.5 rounded-lg bg-white/15 text-white text-xs font-semibold cursor-pointer"
            >
              Kembali ke Katalog Demo
            </button>
          </div>
          <div
            className="flex-1 bg-slate-950/50"
            onClick={() => setMobileDrawerOpen(false)}
          />
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Clean Single-Row Top Bar */}
        <header className="sticky top-0 z-30 bg-white border-b border-slate-200 px-4 sm:px-6 h-14 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileDrawerOpen(true)}
              aria-label="Buka menu navigasi"
              className="lg:hidden p-2 rounded-lg border border-slate-200 text-slate-700 cursor-pointer"
            >
              <Menu className="w-4 h-4" />
            </button>
            <div className="min-w-0 truncate text-xs sm:text-sm font-semibold text-slate-900">
              {navItems.find((n) => n.id === activeModule)?.label}
              <span className="text-slate-400 font-normal hidden sm:inline">
                {' '}· {activeMerchant.name}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <select
              aria-label="Pilih outlet merchant"
              value={activeMerchant.id}
              onChange={(e) => handleSelectMerchant(e.target.value)}
              className="hidden sm:block rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 max-w-[200px]"
            >
              {workspace.merchants.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.code} — {m.name}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => selectModule('pos')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#176B50] hover:bg-[#12553F] text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
            >
              <ShoppingCart className="w-3.5 h-3.5" />
              Kasir
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 max-w-[1280px] w-full mx-auto">
          {/* MODULE 1: DASHBOARD PENJUALAN */}
          {activeModule === 'dashboard' && (
            <div className="space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
                <div>
                  <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
                    Dashboard Penjualan
                  </h1>
                  <p className="text-xs sm:text-sm text-slate-500 mt-1">
                    {activeMerchant.name} · Kode outlet{' '}
                    <span className="font-mono text-slate-700">{activeMerchant.code}</span> · PPN{' '}
                    <span className="font-mono">{activeMerchant.taxPercent}%</span>
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => selectModule('admin')}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#176B50] hover:underline cursor-pointer self-start sm:self-auto"
                >
                  <Download className="w-3.5 h-3.5" />
                  {apkMeta?.apkAvailable ? 'Unduh APK Android' : 'Info Aplikasi Android'}
                </button>
              </div>

              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-white border border-slate-200 rounded-xl p-4">
                  <div className="text-xs text-slate-500">Total Penjualan</div>
                  <div className="text-xl sm:text-2xl font-bold font-mono tabular-nums text-[#176B50] mt-1">
                    {formatRupiah(totalRevenue)}
                  </div>
                </div>
                <div className="bg-white border border-slate-200 rounded-xl p-4">
                  <div className="text-xs text-slate-500">Transaksi Selesai</div>
                  <div className="text-xl sm:text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1">
                    {completedTx.length}
                  </div>
                </div>
                <div className="bg-white border border-slate-200 rounded-xl p-4">
                  <div className="text-xs text-slate-500">Produk Aktif</div>
                  <div className="text-xl sm:text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1">
                    {merchantProducts.length}
                  </div>
                </div>
                <div className="bg-white border border-slate-200 rounded-xl p-4">
                  <div className="text-xs text-slate-500">Stok Menipis</div>
                  <div
                    className={`text-xl sm:text-2xl font-bold font-mono tabular-nums mt-1 ${
                      lowStockCount > 0 ? 'text-amber-700' : 'text-[#176B50]'
                    }`}
                  >
                    {lowStockCount} SKU
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
                <div className="lg:col-span-2 bg-white border border-slate-200 rounded-xl overflow-hidden">
                  <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between">
                    <h2 className="text-sm font-bold text-slate-900">Transaksi Terbaru</h2>
                    <button
                      type="button"
                      onClick={() => selectModule('transactions')}
                      className="text-xs font-semibold text-[#176B50] hover:underline cursor-pointer"
                    >
                      Lihat semua
                    </button>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs">
                      <thead className="bg-slate-50 text-slate-500 border-b border-slate-100">
                        <tr>
                          <th className="text-left py-2 px-4 font-medium">No. Struk</th>
                          <th className="text-left py-2 px-4 font-medium">Tanggal</th>
                          <th className="text-left py-2 px-4 font-medium">Metode</th>
                          <th className="text-right py-2 px-4 font-medium">Total</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {merchantTransactions.slice(0, 6).map((tx) => (
                          <tr key={tx.id} className="hover:bg-slate-50">
                            <td className="py-2.5 px-4 font-mono font-semibold text-[#176B50]">
                              {tx.invoiceNo}
                            </td>
                            <td className="py-2.5 px-4 font-mono tabular-nums text-slate-600">
                              {formatDateTimeID(tx.createdAt)}
                            </td>
                            <td className="py-2.5 px-4 text-slate-600">
                              {tx.paymentMethod} · {tx.status}
                            </td>
                            <td className="py-2.5 px-4 text-right font-mono tabular-nums font-semibold text-slate-900">
                              {formatRupiah(tx.total)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
                  <h2 className="text-sm font-bold text-slate-900">Aksi Cepat Kasir & Operasional</h2>
                  <div className="space-y-2 text-xs">
                    <button
                      type="button"
                      onClick={() => selectModule('pos')}
                      className="w-full py-2.5 px-3 rounded-lg bg-[#176B50] hover:bg-[#12553F] text-white font-semibold text-left cursor-pointer"
                    >
                      Buka POS / Kasir Baru
                    </button>
                    <button
                      type="button"
                      onClick={() => selectModule('inventory')}
                      className="w-full py-2.5 px-3 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-800 font-semibold text-left cursor-pointer"
                    >
                      Cek & Opname Stok ({lowStockCount} menipis)
                    </button>
                    <button
                      type="button"
                      onClick={() => selectModule('accounting')}
                      className="w-full py-2.5 px-3 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-800 font-semibold text-left cursor-pointer"
                    >
                      Tinjau Jurnal Double-Entry
                    </button>
                    <button
                      type="button"
                      onClick={() => selectModule('reports')}
                      className="w-full py-2.5 px-3 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-800 font-semibold text-left cursor-pointer"
                    >
                      Laporan Penjualan & CSV
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* MODULE 2: POS / KASIR */}
          {activeModule === 'pos' && (
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
              {/* Product grid */}
              <div className="xl:col-span-8 space-y-4">
                <div className="flex flex-col sm:flex-row gap-2.5">
                  <input
                    type="search"
                    value={posSearch}
                    onChange={(e) => setPosSearch(e.target.value)}
                    placeholder="Cari produk atau SKU..."
                    className="flex-1 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs"
                  />
                  <div className="flex flex-wrap gap-1 p-1 bg-slate-100 rounded-lg">
                    {posCategories.map((c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => setPosCategory(c)}
                        className={`px-3 py-1 rounded-md text-xs font-medium cursor-pointer whitespace-nowrap ${
                          posCategory === c
                            ? 'bg-white text-[#176B50] font-semibold shadow-xs'
                            : 'text-slate-600'
                        }`}
                      >
                        {c}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  {filteredPosProducts.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => addToCart(p)}
                      disabled={p.stock <= 0}
                      className="text-left bg-white border border-slate-200 hover:border-[#28A879] disabled:opacity-50 rounded-xl overflow-hidden transition-colors cursor-pointer flex flex-col"
                    >
                      <div className="aspect-[4/3] bg-slate-100 relative overflow-hidden">
                        {p.image ? (
                          <img
                            src={p.image}
                            alt={p.name}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <div className="w-full h-full bg-gradient-to-br from-emerald-50 to-slate-100 flex items-center justify-center text-[#176B50]">
                            <Package className="w-7 h-7 opacity-60" />
                          </div>
                        )}
                      </div>
                      <div className="p-3 space-y-1 flex-1 flex flex-col justify-between">
                        <div>
                          <div className="text-[11px] font-mono text-slate-400">{p.sku}</div>
                          <div className="text-xs font-bold text-slate-900 leading-snug line-clamp-2">
                            {p.name}
                          </div>
                        </div>
                        <div className="flex items-center justify-between pt-1">
                          <span className="text-xs font-mono tabular-nums font-bold text-[#176B50]">
                            {formatRupiah(p.price)}
                          </span>
                          <span
                            className={`text-[11px] font-mono tabular-nums ${
                              p.stock <= p.minStock ? 'text-amber-700 font-semibold' : 'text-slate-500'
                            }`}
                          >
                            {p.stock}
                          </span>
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              </div>

              {/* Cart / Checkout panel */}
              <div className="xl:col-span-4 bg-white border border-slate-200 rounded-xl p-4 space-y-4 sticky top-[76px]">
                <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
                  <h2 className="text-sm font-bold text-slate-900">Keranjang Kasir</h2>
                  <span className="text-xs font-mono tabular-nums text-slate-500">
                    {cart.reduce((s, i) => s + i.qty, 0)} item
                  </span>
                </div>

                {cart.length === 0 ? (
                  <p className="text-xs text-slate-500 py-6 text-center">
                    Ketuk produk di samping untuk menambahkan ke transaksi.
                  </p>
                ) : (
                  <div className="space-y-2.5 max-h-64 overflow-y-auto pr-1">
                    {cart.map((item) => (
                      <div key={item.productId} className="flex items-center justify-between gap-2 text-xs pb-2 border-b border-slate-100">
                        <div className="min-w-0 flex-1">
                          <div className="font-semibold text-slate-900 truncate">{item.name}</div>
                          <div className="font-mono tabular-nums text-slate-500">
                            {formatRupiah(item.price)}
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => updateCartQty(item.productId, -1)}
                            className="w-7 h-7 rounded-md border border-slate-200 flex items-center justify-center cursor-pointer hover:bg-slate-50"
                            aria-label="Kurangi"
                          >
                            <Minus className="w-3 h-3" />
                          </button>
                          <span className="w-6 text-center font-mono tabular-nums font-semibold">
                            {item.qty}
                          </span>
                          <button
                            type="button"
                            onClick={() => updateCartQty(item.productId, 1)}
                            className="w-7 h-7 rounded-md border border-slate-200 flex items-center justify-center cursor-pointer hover:bg-slate-50"
                            aria-label="Tambah"
                          >
                            <Plus className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setCart((prev) => prev.filter((c) => c.productId !== item.productId))}
                            className="p-1 text-slate-400 hover:text-rose-600 cursor-pointer"
                            aria-label="Hapus item"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                <div className="space-y-2.5 text-xs">
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Nama Customer</label>
                    <input
                      type="text"
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 px-3 py-1.5"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">Diskon (Rp)</label>
                      <input
                        type="number"
                        min="0"
                        value={discountInput}
                        onChange={(e) => setDiscountInput(e.target.value)}
                        className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 font-mono"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">Metode</label>
                      <select
                        value={paymentMethod}
                        onChange={(e) => setPaymentMethod(e.target.value as SmartPosPaymentMethod)}
                        className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5"
                      >
                        <option value="QRIS">QRIS</option>
                        <option value="Tunai">Tunai</option>
                        <option value="Transfer Bank">Transfer Bank</option>
                        <option value="Kartu Debit">Kartu Debit</option>
                      </select>
                    </div>
                  </div>
                  {paymentMethod === 'Tunai' && (
                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">Uang Diterima (Rp)</label>
                      <input
                        type="number"
                        min="0"
                        value={paidInput}
                        onChange={(e) => setPaidInput(e.target.value)}
                        placeholder={String(cartTotal)}
                        className="w-full rounded-lg border border-slate-300 px-3 py-1.5 font-mono"
                      />
                    </div>
                  )}
                </div>

                <div className="space-y-1 pt-2 border-t border-slate-200 text-xs font-mono tabular-nums">
                  <div className="flex justify-between text-slate-600">
                    <span>Subtotal</span>
                    <span>{formatRupiah(cartSubtotal)}</span>
                  </div>
                  <div className="flex justify-between text-slate-600">
                    <span>Diskon</span>
                    <span>-{formatRupiah(cartDiscount)}</span>
                  </div>
                  <div className="flex justify-between text-slate-600">
                    <span>PPN ({activeMerchant.taxPercent}%)</span>
                    <span>{formatRupiah(cartTax)}</span>
                  </div>
                  <div className="flex justify-between text-sm font-bold text-[#176B50] pt-1">
                    <span>Total Bayar</span>
                    <span>{formatRupiah(cartTotal)}</span>
                  </div>
                  {paymentMethod === 'Tunai' && cartTotal > 0 && (
                    <div className="flex justify-between text-slate-600">
                      <span>Kembalian</span>
                      <span>{formatRupiah(cartChange)}</span>
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  onClick={handleCheckout}
                  disabled={cart.length === 0}
                  className="w-full py-2.5 rounded-lg bg-[#176B50] hover:bg-[#12553F] disabled:opacity-50 text-white text-xs font-bold cursor-pointer"
                >
                  Proses Pembayaran
                </button>
              </div>
            </div>
          )}

          {activeModule === 'products' && (
            <SmartPosProductsView
              merchantId={activeMerchant.id}
              products={workspace.products}
              onSaveProduct={handleSaveProduct}
              onDeleteProduct={handleDeleteProduct}
            />
          )}

          {activeModule === 'inventory' && (
            <SmartPosInventoryView
              merchantId={activeMerchant.id}
              products={workspace.products}
              movements={workspace.stockMovements}
              onAdjustStock={handleAdjustStock}
            />
          )}

          {activeModule === 'transactions' && (
            <SmartPosTransactionsView
              merchant={activeMerchant}
              transactions={workspace.transactions}
              onVoidTransaction={handleVoidTransaction}
            />
          )}

          {activeModule === 'reports' && (
            <SmartPosReportsView
              merchant={activeMerchant}
              transactions={workspace.transactions}
            />
          )}

          {activeModule === 'accounting' && (
            <SmartPosAccountingView
              merchantId={activeMerchant.id}
              accounts={workspace.accounts}
              journals={workspace.journals}
              onAddJournal={handleAddJournal}
              showToast={showToast}
            />
          )}

          {activeModule === 'merchants' && (
            <SmartPosMerchantsView
              merchants={workspace.merchants}
              activeMerchantId={activeMerchant.id}
              onSelectMerchant={handleSelectMerchant}
              onUpdateMerchant={handleUpdateMerchant}
              onAddMerchant={handleAddMerchant}
            />
          )}

          {activeModule === 'users' && (
            <SmartPosUsersView
              merchantId={activeMerchant.id}
              users={workspace.users}
              onAddUser={handleAddUser}
              onToggleUser={handleToggleUser}
            />
          )}

          {activeModule === 'admin' && (
            <SmartPosAdminView
              merchants={workspace.merchants}
              products={workspace.products}
              transactions={workspace.transactions}
              users={workspace.users}
              apkMeta={apkMeta}
              onResetWorkspace={handleResetWorkspace}
            />
          )}
        </main>
      </div>

      {/* Receipt modal right after checkout */}
      {lastReceipt && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl border border-slate-200 w-full max-w-sm p-5 space-y-3 text-xs">
            <div className="text-center border-b border-dashed border-slate-300 pb-3">
              <div className="font-bold text-sm text-[#176B50]">Pembayaran Berhasil</div>
              <div className="font-semibold text-slate-900 mt-1">{activeMerchant.name}</div>
              <div className="font-mono text-slate-500">{lastReceipt.invoiceNo}</div>
              <div className="text-slate-500">{formatDateTimeID(lastReceipt.createdAt)}</div>
            </div>
            <div className="space-y-1 border-b border-dashed border-slate-300 pb-3">
              {lastReceipt.items.map((item, idx) => (
                <div key={idx} className="flex justify-between">
                  <span>{item.name} × {item.qty}</span>
                  <span className="font-mono tabular-nums">{formatRupiah(item.price * item.qty)}</span>
                </div>
              ))}
            </div>
            <div className="space-y-1 font-mono tabular-nums">
              <div className="flex justify-between font-bold text-sm text-slate-900">
                <span>Total</span>
                <span>{formatRupiah(lastReceipt.total)}</span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>Metode</span>
                <span>{lastReceipt.paymentMethod}</span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>Kembalian</span>
                <span>{formatRupiah(lastReceipt.changeAmount)}</span>
              </div>
            </div>
            <p className="text-[11px] text-slate-500 text-center pt-1">
              Stok produk & jurnal double-entry otomatis diperbarui.
            </p>
            <button
              type="button"
              onClick={() => setLastReceipt(null)}
              className="w-full py-2 rounded-lg bg-[#176B50] text-white font-semibold cursor-pointer"
            >
              Selesai
            </button>
          </div>
        </div>
      )}

      {/* Toast */}
      {toast && (
        <div
          role="status"
          className="fixed bottom-4 right-4 z-50 bg-slate-900 text-white text-xs font-medium px-4 py-2.5 rounded-lg shadow-lg max-w-sm"
        >
          {toast}
        </div>
      )}
    </div>
  );
};
