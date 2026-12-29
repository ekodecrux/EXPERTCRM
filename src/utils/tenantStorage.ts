import { Branch, TenantWorkspace } from '../types';

export const HQ_TENANT_ID = 'ten-1';

export function createDefaultHeadOfficeBranch(tenant: {
  id: string;
  name: string;
  subdomain: string;
  clientContactName?: string;
  clientPhone?: string;
  clientOnboardEmail?: string;
  createdAt?: string;
}): Branch {
  const codeBase = (tenant.subdomain || tenant.name || 'HQ')
    .replace(/[^a-zA-Z0-9]/g, '')
    .toUpperCase()
    .slice(0, 4) || 'HQ';

  return {
    id: `br-${tenant.id}-ho`,
    name: `${tenant.name} - Head Office`,
    code: `${codeBase}-HO`,
    address: 'Primary Corporate Office',
    city: 'Mumbai',
    state: 'Maharashtra',
    phone: tenant.clientPhone || '',
    email: tenant.clientOnboardEmail || '',
    managerName: tenant.clientContactName || 'Branch Manager',
    status: 'Active',
    isHeadOffice: true,
    createdAt: tenant.createdAt || new Date().toISOString().split('T')[0],
  };
}

export const DEFAULT_TENANTS: TenantWorkspace[] = [
  {
    id: 'ten-1',
    name: 'Expert CRM HQ',
    subdomain: 'expert',
    planId: 'enterprise',
    status: 'Active',
    createdAt: '2026-01-10',
    seatCount: 42,
    domainProvider: 'expertcrm.in',
    clientContactName: 'Super Admin Operational',
    clientOnboardEmail: 'expertaidtech@gmail.com',
    adminPassword: 'AdminSecureKey#1',
    allowBranchCreation: true,
    branches: [
      {
        id: 'br-ten-1-ho',
        name: 'Expert CRM HQ - Mumbai Central',
        code: 'EXPT-HO',
        address: 'Bandra Kurla Complex, Tower 4',
        city: 'Mumbai',
        state: 'Maharashtra',
        phone: '+91 22 4890 1200',
        email: 'expertaidtech@gmail.com',
        managerName: 'M. Mehta',
        status: 'Active',
        isHeadOffice: true,
        createdAt: '2026-01-10',
      },
      {
        id: 'br-ten-1-dl',
        name: 'North Regional Office - Noida',
        code: 'EXPT-NR',
        address: 'Sector 62, Electronic City',
        city: 'Noida',
        state: 'Uttar Pradesh',
        phone: '+91 120 412 8800',
        email: 'noida@expertcrm.in',
        managerName: 'Aman Varma',
        status: 'Active',
        isHeadOffice: false,
        createdAt: '2026-02-18',
      },
    ],
  },
  {
    id: 'ten-2',
    name: 'Mehta Logistics',
    subdomain: 'mehtalog',
    planId: 'pro',
    status: 'Active',
    createdAt: '2026-03-15',
    seatCount: 8,
    domainProvider: 'expertaidtech.in',
    clientContactName: 'Rohan Mehta',
    clientOnboardEmail: 'rohan@mehtalogistics.in',
    adminPassword: 'MehtaLogSecure88',
    allowBranchCreation: true,
    branches: [
      {
        id: 'br-ten-2-ho',
        name: 'Mehta Logistics - Head Office',
        code: 'MEHT-HO',
        address: 'Andheri East Industrial Hub',
        city: 'Mumbai',
        state: 'Maharashtra',
        phone: '+91 98200 11223',
        email: 'rohan@mehtalogistics.in',
        managerName: 'Rohan Mehta',
        status: 'Active',
        isHeadOffice: true,
        createdAt: '2026-03-15',
      },
    ],
  },
  {
    id: 'ten-3',
    name: 'Indus Dynamics Trial',
    subdomain: 'indusdyn',
    planId: 'free',
    status: 'Trialing',
    createdAt: '2026-06-01',
    seatCount: 2,
    domainProvider: 'custom',
    customDomain: 'crm.indusdynamics.in',
    clientContactName: 'Nikhil Sen',
    clientOnboardEmail: 'nikhil@indusdynamics.in',
    adminPassword: 'IndusTrialPower99',
    allowBranchCreation: false,
    branches: [
      {
        id: 'br-ten-3-ho',
        name: 'Indus Dynamics - Head Office',
        code: 'INDU-HO',
        address: 'Whitefield Tech Park',
        city: 'Bengaluru',
        state: 'Karnataka',
        phone: '+91 99001 44556',
        email: 'nikhil@indusdynamics.in',
        managerName: 'Nikhil Sen',
        status: 'Active',
        isHeadOffice: true,
        createdAt: '2026-06-01',
      },
    ],
  },
];

export function normalizeTenant(t: TenantWorkspace): TenantWorkspace {
  const allowBranchCreation =
    typeof t.allowBranchCreation === 'boolean' ? t.allowBranchCreation : true;
  const branches =
    Array.isArray(t.branches) && t.branches.length > 0
      ? t.branches
      : [createDefaultHeadOfficeBranch(t)];

  return {
    ...t,
    allowBranchCreation,
    branches,
  };
}

export function loadTenants(): TenantWorkspace[] {
  try {
    const saved = localStorage.getItem('saas_tenants');
    if (saved) {
      const parsed = JSON.parse(saved);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed.map((t: TenantWorkspace) => normalizeTenant(t));
      }
    }
  } catch {
    // Fallback to defaults if storage is corrupted
  }
  return DEFAULT_TENANTS.map((t) => normalizeTenant(t));
}

export function saveTenants(tenants: TenantWorkspace[]): void {
  try {
    localStorage.setItem('saas_tenants', JSON.stringify(tenants));
  } catch {
    // Ignore storage quota errors
  }
}

export function getTenantById(tenantId?: string | null): TenantWorkspace | undefined {
  if (!tenantId) return undefined;
  return loadTenants().find((t) => t.id === tenantId);
}

export function getTenantByName(name?: string | null): TenantWorkspace | undefined {
  if (!name) return undefined;
  return loadTenants().find((t) => t.name === name);
}

export function updateTenantBranches(tenantId: string, branches: Branch[]): TenantWorkspace[] {
  const tenants = loadTenants();
  const updated = tenants.map((t) => (t.id === tenantId ? { ...t, branches } : t));
  saveTenants(updated);
  return updated;
}

export function setTenantAllowBranchCreation(
  tenantId: string,
  allowBranchCreation: boolean
): TenantWorkspace[] {
  const tenants = loadTenants();
  const updated = tenants.map((t) =>
    t.id === tenantId ? { ...t, allowBranchCreation } : t
  );
  saveTenants(updated);
  return updated;
}

export function isClientPortalSession(
  session: { role?: string; tenantId?: string; tenantWorkspaceName?: string } | null | undefined
): boolean {
  if (!session) return false;
  if (session.tenantId && session.tenantId !== HQ_TENANT_ID) return true;
  return false;
}

export function getTenantStorageKey(baseKey: string, tenantScope?: string | null): string {
  if (!tenantScope || tenantScope === HQ_TENANT_ID) {
    return baseKey;
  }
  const safeScope = tenantScope.replace(/[^a-zA-Z0-9_-]/g, '');
  return `tenant_${safeScope}_${baseKey}`;
}

export function readTenantJson<T>(baseKey: string, tenantScope: string | null | undefined, fallback: T): T {
  try {
    const raw = localStorage.getItem(getTenantStorageKey(baseKey, tenantScope));
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function writeTenantJson(baseKey: string, tenantScope: string | null | undefined, value: unknown): void {
  try {
    localStorage.setItem(getTenantStorageKey(baseKey, tenantScope), JSON.stringify(value));
  } catch {
    // Ignore storage quota errors
  }
}
