import type { PermissionKey, RolePermissionEntry, StaffRole } from '../types.ts';

export const ALL_PERMISSIONS: PermissionKey[] = [
  'command.overview',
  'clients.view',
  'clients.manage',
  'clients.impersonate',
  'projects.view',
  'projects.manage',
  'crm.view',
  'crm.manage',
  'demo.view',
  'demo.manage',
  'support.view',
  'support.manage',
  'finance.view',
  'finance.manage',
  'team.view',
  'activity.view',
  'notifications.view',
  'system_health.view',
  'users_roles.manage',
  'audit_logs.view',
  'settings.manage',
];

export const VALID_STAFF_ROLES = new Set<StaffRole>([
  'SUPER_ADMIN',
  'ADMIN',
  'SALES',
  'MARKETING',
  'PROJECT_MANAGER',
  'DEVELOPER',
  'SUPPORT',
  'FINANCE',
]);

export const ROLE_METADATA: Record<
  StaffRole,
  { label: string; description: string; isSystemImmutable?: boolean }
> = {
  SUPER_ADMIN: {
    label: 'Owner / Super Admin',
    description:
      'Akses kendali penuh terhadap seluruh modul perusahaan, View as Client, manajemen user & role, serta audit sistem.',
    isSystemImmutable: true,
  },
  ADMIN: {
    label: 'Operations Admin',
    description:
      'Mengelola operasional harian, CRM, proyek, klien, support, dan keuangan tanpa hak impersonasi klien atau ubah role.',
  },
  SALES: {
    label: 'Sales & Growth',
    description:
      'Mengelola leads, konsultasi, proposal penawaran, dan persetujuan akses Private Demo.',
  },
  MARKETING: {
    label: 'Marketing',
    description:
      'Akses terbatas untuk menindaklanjuti permintaan demo yang ditugaskan oleh Admin Utama, mencatat follow-up, dan menghubungi pelanggan via WhatsApp resmi. Tidak dapat menyetujui demo atau menerbitkan kode akses.',
  },
  PROJECT_MANAGER: {
    label: 'Project Manager',
    description:
      'Mengawasi proyek aktif, milestone, task tim, progres klien, serta koordinasi tiket revisi.',
  },
  DEVELOPER: {
    label: 'Developer / Engineer',
    description:
      'Melihat dan memperbarui progres teknis proyek, task sprint, serta penanganan tiket teknis.',
  },
  SUPPORT: {
    label: 'Customer Support',
    description:
      'Menangani tiket dukungan pelanggan, membalas pertanyaan klien, dan memantau eskalasi layanan.',
  },
  FINANCE: {
    label: 'Finance & Billing',
    description:
      'Memantau invoice, pembayaran gateway ArtoPay, verifikasi pelunasan, dan laporan pendapatan.',
  },
};

export const DEFAULT_ROLE_PERMISSIONS: Record<StaffRole, PermissionKey[]> = {
  SUPER_ADMIN: [...ALL_PERMISSIONS],
  ADMIN: [
    'command.overview',
    'clients.view',
    'clients.manage',
    'projects.view',
    'projects.manage',
    'crm.view',
    'crm.manage',
    'demo.view',
    'demo.manage',
    'support.view',
    'support.manage',
    'finance.view',
    'finance.manage',
    'team.view',
    'activity.view',
    'notifications.view',
    'system_health.view',
    'audit_logs.view',
    'settings.manage',
  ],
  SALES: [
    'command.overview',
    'crm.view',
    'crm.manage',
    'demo.view',
    'demo.manage',
    'clients.view',
    'support.view',
    'notifications.view',
  ],
  MARKETING: [
    'demo.view',
    'notifications.view',
  ],
  PROJECT_MANAGER: [
    'command.overview',
    'clients.view',
    'clients.manage',
    'projects.view',
    'projects.manage',
    'crm.view',
    'support.view',
    'support.manage',
    'team.view',
    'activity.view',
    'notifications.view',
  ],
  DEVELOPER: [
    'command.overview',
    'projects.view',
    'projects.manage',
    'support.view',
    'support.manage',
    'team.view',
    'notifications.view',
  ],
  SUPPORT: [
    'command.overview',
    'support.view',
    'support.manage',
    'clients.view',
    'projects.view',
    'notifications.view',
  ],
  FINANCE: [
    'command.overview',
    'finance.view',
    'finance.manage',
    'clients.view',
    'projects.view',
    'activity.view',
    'notifications.view',
  ],
};

export function normalizeStaffRole(rawRole: unknown): StaffRole | null {
  if (typeof rawRole !== 'string') return null;
  const trimmed = rawRole.trim();
  if (trimmed === 'admin') return 'SUPER_ADMIN';
  const upper = trimmed.toUpperCase() as StaffRole;
  return VALID_STAFF_ROLES.has(upper) ? upper : null;
}

export function buildDefaultRolePermissionEntries(): RolePermissionEntry[] {
  const now = new Date().toISOString();
  return (Object.keys(ROLE_METADATA) as StaffRole[]).map((role) => ({
    role,
    label: ROLE_METADATA[role].label,
    description: ROLE_METADATA[role].description,
    permissions: [...DEFAULT_ROLE_PERMISSIONS[role]],
    isSystemImmutable: ROLE_METADATA[role].isSystemImmutable,
    updatedAt: now,
    updatedBy: 'System',
  }));
}

export function sanitizePermissionsList(input: unknown): PermissionKey[] {
  if (!Array.isArray(input)) return [];
  const validSet = new Set<PermissionKey>(ALL_PERMISSIONS);
  const deduped = new Set<PermissionKey>();
  for (const item of input) {
    if (typeof item === 'string' && validSet.has(item as PermissionKey)) {
      deduped.add(item as PermissionKey);
    }
  }
  return Array.from(deduped);
}
