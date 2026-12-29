import { AccessControl, Department, DepartmentRole, Employee, GradeSalaryComponent, SalaryGrade } from '../types';
import { StatutoryRates, triggerCsvDownload } from './biometricPayroll';

const TODAY = new Date().toISOString().split('T')[0];

export const DEFAULT_DEPARTMENTS: Department[] = [
  {
    id: 'DEPT-SALES',
    name: 'Sales & Growth',
    code: 'SLS',
    headName: 'Aman Varma',
    costCenter: 'CC-101',
    description: 'Outbound sales, enterprise pipeline, and client acquisition.',
    status: 'Active',
    createdAt: TODAY,
  },
  {
    id: 'DEPT-OPS',
    name: 'Operations',
    code: 'OPS',
    headName: 'Ketan Patel',
    costCenter: 'CC-102',
    description: 'Field operations, service dispatch, and SLA delivery.',
    status: 'Active',
    createdAt: TODAY,
  },
  {
    id: 'DEPT-TEL',
    name: 'Telephony & Calling',
    code: 'TEL',
    headName: 'Rohan Sharma',
    costCenter: 'CC-103',
    description: 'Inbound/outbound calling desk and campaign management.',
    status: 'Active',
    createdAt: TODAY,
  },
  {
    id: 'DEPT-CS',
    name: 'Customer Delivery',
    code: 'DEL',
    headName: 'Deepa Rao',
    costCenter: 'CC-104',
    description: 'Customer onboarding, technical support, and account success.',
    status: 'Active',
    createdAt: TODAY,
  },
  {
    id: 'DEPT-ENG',
    name: 'Engineering & IT',
    code: 'ENG',
    headName: 'Siddharth Sen',
    costCenter: 'CC-105',
    description: 'Software engineering, infrastructure, and network systems.',
    status: 'Active',
    createdAt: TODAY,
  },
  {
    id: 'DEPT-HR',
    name: 'Human Resources',
    code: 'HR',
    headName: 'Meera Nair',
    costCenter: 'CC-106',
    description: 'Talent acquisition, attendance compliance, and payroll ops.',
    status: 'Active',
    createdAt: TODAY,
  },
  {
    id: 'DEPT-FIN',
    name: 'Accounts & Finance',
    code: 'FIN',
    headName: 'Rajesh Gupta',
    costCenter: 'CC-107',
    description: 'Billing, statutory filings, reimbursements, and audits.',
    status: 'Active',
    createdAt: TODAY,
  },
];

export const DEFAULT_SALARY_GRADES: SalaryGrade[] = [
  {
    id: 'GRD-G1',
    code: 'G1',
    name: 'Associate / Trainee',
    description: 'Entry-level operations, calling, and support personnel.',
    minSalary: 20000,
    defaultSalary: 32000,
    maxSalary: 45000,
    basicPercent: 50,
    hraPercent: 25,
    specialPercent: 25,
    defaultAllowance: 2500,
    profTaxOverride: 200,
    customComponents: [
      { id: 'CMP-G1-1', name: 'Conveyance Allowance', kind: 'allowance', calcType: 'fixed', value: 1200 },
      { id: 'CMP-G1-2', name: 'Medical Insurance', kind: 'deduction', calcType: 'fixed', value: 450 },
    ],
    status: 'Active',
    createdAt: TODAY,
  },
  {
    id: 'GRD-G2',
    code: 'G2',
    name: 'Executive / Specialist',
    description: 'Experienced individual contributors and field executives.',
    minSalary: 40000,
    defaultSalary: 58000,
    maxSalary: 75000,
    basicPercent: 50,
    hraPercent: 25,
    specialPercent: 25,
    defaultAllowance: 4500,
    profTaxOverride: 200,
    customComponents: [
      { id: 'CMP-G2-1', name: 'Conveyance & Fuel', kind: 'allowance', calcType: 'fixed', value: 2000 },
      { id: 'CMP-G2-2', name: 'Medical Allowance', kind: 'earning', calcType: 'fixed', value: 1250 },
      { id: 'CMP-G2-3', name: 'Health Insurance', kind: 'deduction', calcType: 'fixed', value: 650 },
    ],
    status: 'Active',
    createdAt: TODAY,
  },
  {
    id: 'GRD-G3',
    code: 'G3',
    name: 'Senior Lead',
    description: 'Senior engineers, team leads, and key account managers.',
    minSalary: 70000,
    defaultSalary: 90000,
    maxSalary: 120000,
    basicPercent: 48,
    hraPercent: 24,
    specialPercent: 28,
    defaultAllowance: 6000,
    epfRateOverride: 12,
    esiRateOverride: 0,
    tdsRateOverride: 10,
    profTaxOverride: 200,
    customComponents: [
      { id: 'CMP-G3-1', name: 'City Compensatory Allowance', kind: 'earning', calcType: 'percent_of_base', value: 5 },
      { id: 'CMP-G3-2', name: 'Mobile & Broadband', kind: 'allowance', calcType: 'fixed', value: 1500 },
      { id: 'CMP-G3-3', name: 'Group Health Cover', kind: 'deduction', calcType: 'fixed', value: 900 },
    ],
    status: 'Active',
    createdAt: TODAY,
  },
  {
    id: 'GRD-G4',
    code: 'G4',
    name: 'Manager / Department Head',
    description: 'Department managers, project heads, and senior consultants.',
    minSalary: 110000,
    defaultSalary: 140000,
    maxSalary: 185000,
    basicPercent: 45,
    hraPercent: 25,
    specialPercent: 30,
    defaultAllowance: 9500,
    epfRateOverride: 12,
    esiRateOverride: 0,
    tdsRateOverride: 15,
    profTaxOverride: 200,
    customComponents: [
      { id: 'CMP-G4-1', name: 'Performance Bonus', kind: 'earning', calcType: 'percent_of_base', value: 8 },
      { id: 'CMP-G4-2', name: 'Executive Travel', kind: 'allowance', calcType: 'fixed', value: 4000 },
      { id: 'CMP-G4-3', name: 'Executive Health Plan', kind: 'deduction', calcType: 'fixed', value: 1500 },
    ],
    status: 'Active',
    createdAt: TODAY,
  },
  {
    id: 'GRD-G5',
    code: 'G5',
    name: 'Director / VP',
    description: 'Senior leadership, VPs, and executive directors.',
    minSalary: 175000,
    defaultSalary: 230000,
    maxSalary: 350000,
    basicPercent: 45,
    hraPercent: 25,
    specialPercent: 30,
    defaultAllowance: 15000,
    epfRateOverride: 12,
    esiRateOverride: 0,
    tdsRateOverride: 20,
    profTaxOverride: 200,
    customComponents: [
      { id: 'CMP-G5-1', name: 'Leadership Variable Pay', kind: 'earning', calcType: 'percent_of_base', value: 10 },
      { id: 'CMP-G5-2', name: 'Car & Fuel Reimbursement', kind: 'allowance', calcType: 'fixed', value: 8000 },
      { id: 'CMP-G5-3', name: 'Executive Health Cover', kind: 'deduction', calcType: 'fixed', value: 2500 },
    ],
    status: 'Active',
    createdAt: TODAY,
  },
];

export const PERMISSION_META: {
  key: keyof AccessControl['permissions'];
  label: string;
  shortLabel: string;
  description: string;
}[] = [
  { key: 'viewDashboard', label: 'Dashboard', shortLabel: 'Dashboard', description: 'View executive overview and KPI charts' },
  { key: 'manageLeads', label: 'Lead & Sales Management', shortLabel: 'Leads', description: 'Create, update, and progress sales pipeline leads' },
  { key: 'manageCalls', label: 'Calling Management', shortLabel: 'Calling', description: 'Make calls, sync mobile agents, and log call history' },
  { key: 'manageSupport', label: 'Customer Support Management', shortLabel: 'Support', description: 'Handle SLA tickets and customer escalations' },
  { key: 'manageStaff', label: 'Field & Staff Management', shortLabel: 'Field Staff', description: 'Dispatch field staff and track site visits' },
  { key: 'manageTasks', label: 'Task & Activity Management', shortLabel: 'Tasks', description: 'Create, assign, and complete tasks and follow-ups' },
  { key: 'manageHR', label: 'Payroll & HR Management', shortLabel: 'Payroll & HR', description: 'Manage employees, attendance, grades, and salary runs' },
  { key: 'manageComms', label: 'Communication Management', shortLabel: 'Comms', description: 'Send Email, SMS, and WhatsApp communications' },
  { key: 'manageSecurity', label: 'Security & Access Control', shortLabel: 'Security', description: 'Manage user accounts, role permissions, and audits' },
];

export const EMPTY_PERMISSIONS: AccessControl['permissions'] = {
  viewDashboard: true,
  manageLeads: false,
  manageCalls: false,
  manageSupport: false,
  manageStaff: false,
  manageTasks: false,
  manageHR: false,
  manageComms: false,
  manageSecurity: false,
};

export const DEFAULT_DEPARTMENT_ROLES: DepartmentRole[] = [
  {
    id: 'ROLE-SLS-LEAD',
    name: 'Lead Business Developer',
    code: 'SLS-LD',
    departmentId: 'DEPT-SALES',
    defaultGradeId: 'GRD-G4',
    description: 'Drives enterprise revenue targets, pipeline reviews, and key deal negotiations.',
    responsibilities: [
      'Own monthly sales pipeline & revenue targets',
      'Lead enterprise proposals and contract negotiations',
      'Coordinate outbound calling campaigns and follow-ups',
      'Mentor junior sales executives on deal qualification',
    ],
    permissions: {
      viewDashboard: true,
      manageLeads: true,
      manageCalls: true,
      manageSupport: false,
      manageStaff: false,
      manageTasks: true,
      manageHR: false,
      manageComms: true,
      manageSecurity: false,
    },
    status: 'Active',
    createdAt: TODAY,
  },
  {
    id: 'ROLE-SLS-KAM',
    name: 'Key Account Manager',
    code: 'SLS-AM',
    departmentId: 'DEPT-SALES',
    defaultGradeId: 'GRD-G3',
    description: 'Manages strategic accounts, renewals, and cross-sell growth opportunities.',
    responsibilities: [
      'Manage active lead pipeline and client proposals',
      'Schedule demos and maintain CRM follow-up logs',
      'Drive customer renewals and upsell opportunities',
    ],
    permissions: {
      viewDashboard: true,
      manageLeads: true,
      manageCalls: true,
      manageSupport: false,
      manageStaff: false,
      manageTasks: true,
      manageHR: false,
      manageComms: true,
      manageSecurity: false,
    },
    status: 'Active',
    createdAt: TODAY,
  },
  {
    id: 'ROLE-OPS-TECH',
    name: 'Senior Field Technician',
    code: 'OPS-FT',
    departmentId: 'DEPT-OPS',
    defaultGradeId: 'GRD-G3',
    description: 'Leads on-site deployments, hardware setup, and SLA maintenance visits.',
    responsibilities: [
      'Execute on-site installations and diagnostics',
      'Update live field visit progress and checklists',
      'Close dispatched operations tasks within SLA',
    ],
    permissions: {
      viewDashboard: true,
      manageLeads: false,
      manageCalls: false,
      manageSupport: false,
      manageStaff: true,
      manageTasks: true,
      manageHR: false,
      manageComms: false,
      manageSecurity: false,
    },
    status: 'Active',
    createdAt: TODAY,
  },
  {
    id: 'ROLE-OPS-QA',
    name: 'QA & Call Compliance Lead',
    code: 'OPS-QA',
    departmentId: 'DEPT-OPS',
    defaultGradeId: 'GRD-G3',
    description: 'Audits service delivery quality, call compliance, and field SLA adherence.',
    responsibilities: [
      'Audit field visit completion and quality reports',
      'Review recorded calls for compliance standards',
      'Track overdue operational tasks and escalations',
    ],
    permissions: {
      viewDashboard: true,
      manageLeads: false,
      manageCalls: true,
      manageSupport: true,
      manageStaff: true,
      manageTasks: true,
      manageHR: false,
      manageComms: false,
      manageSecurity: false,
    },
    status: 'Active',
    createdAt: TODAY,
  },
  {
    id: 'ROLE-TEL-AGT',
    name: 'Senior Outbound Sales Agent',
    code: 'TEL-AG',
    departmentId: 'DEPT-TEL',
    defaultGradeId: 'GRD-G2',
    description: 'Handles outbound calling queues, lead qualification, and follow-up scheduling.',
    responsibilities: [
      'Execute daily outbound calling targets and dispositions',
      'Qualify interested prospects into sales pipeline',
      'Log call notes and book follow-up reminders',
    ],
    permissions: {
      viewDashboard: true,
      manageLeads: true,
      manageCalls: true,
      manageSupport: false,
      manageStaff: false,
      manageTasks: true,
      manageHR: false,
      manageComms: true,
      manageSecurity: false,
    },
    status: 'Active',
    createdAt: TODAY,
  },
  {
    id: 'ROLE-CS-LEAD',
    name: 'Support Engineering Lead',
    code: 'CS-LD',
    departmentId: 'DEPT-CS',
    defaultGradeId: 'GRD-G3',
    description: 'Leads customer support operations, ticket escalations, and SLA resolution.',
    responsibilities: [
      'Resolve high-priority technical and billing tickets',
      'Monitor SLA turnaround times and escalations',
      'Coordinate client status updates across channels',
    ],
    permissions: {
      viewDashboard: true,
      manageLeads: false,
      manageCalls: true,
      manageSupport: true,
      manageStaff: false,
      manageTasks: true,
      manageHR: false,
      manageComms: true,
      manageSecurity: false,
    },
    status: 'Active',
    createdAt: TODAY,
  },
  {
    id: 'ROLE-ENG-ARCH',
    name: 'Principal Software Architect',
    code: 'ENG-PA',
    departmentId: 'DEPT-ENG',
    defaultGradeId: 'GRD-G5',
    description: 'Owns platform architecture, biometric integrations, and technical security.',
    responsibilities: [
      'Design system architecture and integration pipelines',
      'Oversee device sync reliability and API security',
      'Support critical technical escalations and audits',
    ],
    permissions: {
      viewDashboard: true,
      manageLeads: false,
      manageCalls: false,
      manageSupport: true,
      manageStaff: false,
      manageTasks: true,
      manageHR: false,
      manageComms: false,
      manageSecurity: true,
    },
    status: 'Active',
    createdAt: TODAY,
  },
  {
    id: 'ROLE-HR-MGR',
    name: 'HR & Talent Operations Manager',
    code: 'HR-MG',
    departmentId: 'DEPT-HR',
    defaultGradeId: 'GRD-G4',
    description: 'Oversees recruitment, biometric attendance, salary structures, and appraisals.',
    responsibilities: [
      'Manage employee onboarding, roles, and department mapping',
      'Administer grade salary structures and monthly allocations',
      'Approve leaves, expenses, and biometric payroll runs',
    ],
    permissions: {
      viewDashboard: true,
      manageLeads: false,
      manageCalls: false,
      manageSupport: false,
      manageStaff: true,
      manageTasks: true,
      manageHR: true,
      manageComms: true,
      manageSecurity: false,
    },
    status: 'Active',
    createdAt: TODAY,
  },
  {
    id: 'ROLE-FIN-ANL',
    name: 'Finance & Compliance Analyst',
    code: 'FIN-AN',
    departmentId: 'DEPT-FIN',
    defaultGradeId: 'GRD-G3',
    description: 'Audits payroll disbursements, statutory filings, and reimbursement vouchers.',
    responsibilities: [
      'Verify monthly payroll calculations and statutory deductions',
      'Audit employee expense claims and tax withholdings',
      'Prepare departmental cost-center payroll reports',
    ],
    permissions: {
      viewDashboard: true,
      manageLeads: false,
      manageCalls: false,
      manageSupport: false,
      manageStaff: false,
      manageTasks: true,
      manageHR: true,
      manageComms: false,
      manageSecurity: false,
    },
    status: 'Active',
    createdAt: TODAY,
  },
];

export interface CalculatedComponentItem {
  name: string;
  kind: GradeSalaryComponent['kind'];
  amount: number;
}

export interface GradeSalaryBreakdown {
  basic: number;
  hra: number;
  specialAllowance: number;
  baseAllowance: number;
  customComponents: CalculatedComponentItem[];
  customEarningsTotal: number;
  customAllowancesTotal: number;
  customDeductionsTotal: number;
  individualAdjustment: number;
  grossEarnings: number;
  epfRate: number;
  esiRate: number;
  tdsRate: number;
  profTax: number;
  epfDeduction: number;
  esiDeduction: number;
  tdsDeduction: number;
  statutoryDeductions: number;
  totalDeductions: number;
  netPay: number;
  isWithinScale: boolean;
  scaleMessage?: string;
}

export function resolveGradeForEmployee(
  emp: Pick<Employee, 'gradeId' | 'gradeName' | 'salary'>,
  grades: SalaryGrade[]
): SalaryGrade | undefined {
  if (!grades.length) return undefined;
  if (emp.gradeId) {
    const byId = grades.find((g) => g.id === emp.gradeId);
    if (byId) return byId;
  }
  if (emp.gradeName) {
    const target = emp.gradeName.toLowerCase();
    const byName = grades.find(
      (g) => g.name.toLowerCase() === target || g.code.toLowerCase() === target
    );
    if (byName) return byName;
  }
  return undefined;
}

export function resolveRoleForEmployee(
  emp: Pick<Employee, 'roleId' | 'role' | 'department'>,
  roles: DepartmentRole[],
  departments: Department[]
): DepartmentRole | undefined {
  if (!roles.length) return undefined;
  if (emp.roleId) {
    const byId = roles.find((r) => r.id === emp.roleId);
    if (byId) return byId;
  }
  const empDept = departments.find((d) => d.name === emp.department);
  const targetRole = (emp.role || '').trim().toLowerCase();
  if (targetRole) {
    const exactInDept = roles.find(
      (r) => r.name.toLowerCase() === targetRole && (!empDept || r.departmentId === empDept.id)
    );
    if (exactInDept) return exactInDept;
    const exactAny = roles.find((r) => r.name.toLowerCase() === targetRole);
    if (exactAny) return exactAny;
  }
  return undefined;
}

export function calculateGradeSalaryBreakdown(
  baseSalaryRaw: number,
  monthlyAllowanceRaw: number,
  grade: SalaryGrade | undefined,
  globalStatutory: StatutoryRates,
  individualAdjustmentRaw: number = 0
): GradeSalaryBreakdown {
  const baseSalary = Math.max(0, Number(baseSalaryRaw) || 0);
  const baseAllowance = Math.max(0, Number(monthlyAllowanceRaw) || 0);
  const individualAdjustment = Math.round(Number(individualAdjustmentRaw) || 0);

  const basicPct = grade ? Math.max(0, Math.min(100, Number(grade.basicPercent) || 0)) : 50;
  const hraPct = grade ? Math.max(0, Math.min(100, Number(grade.hraPercent) || 0)) : 25;
  const specialPct = grade
    ? Math.max(0, Math.min(100, Number(grade.specialPercent) || 0))
    : Math.max(0, 100 - basicPct - hraPct);

  const basic = Math.round(baseSalary * (basicPct / 100));
  const hra = Math.round(baseSalary * (hraPct / 100));
  const specialAllowance = Math.round(baseSalary * (specialPct / 100));

  const customComponents: CalculatedComponentItem[] = (grade?.customComponents || []).map((c) => {
    const rawVal = Math.max(0, Number(c.value) || 0);
    const amount = c.calcType === 'percent_of_base' ? Math.round(baseSalary * (rawVal / 100)) : Math.round(rawVal);
    return { name: c.name, kind: c.kind, amount };
  });

  const customEarningsTotal = customComponents
    .filter((c) => c.kind === 'earning')
    .reduce((sum, c) => sum + c.amount, 0);
  const customAllowancesTotal = customComponents
    .filter((c) => c.kind === 'allowance')
    .reduce((sum, c) => sum + c.amount, 0);
  const customDeductionsTotal = customComponents
    .filter((c) => c.kind === 'deduction')
    .reduce((sum, c) => sum + c.amount, 0);

  const adjAddition = individualAdjustment > 0 ? individualAdjustment : 0;
  const adjDeduction = individualAdjustment < 0 ? Math.abs(individualAdjustment) : 0;
  const grossEarnings = baseSalary + baseAllowance + customEarningsTotal + customAllowancesTotal + adjAddition;

  const epfRate =
    grade?.epfRateOverride !== undefined ? Math.max(0, grade.epfRateOverride) : globalStatutory.epfRate;
  const esiRate =
    grade?.esiRateOverride !== undefined ? Math.max(0, grade.esiRateOverride) : globalStatutory.esiRate;
  const tdsRate =
    grade?.tdsRateOverride !== undefined ? Math.max(0, grade.tdsRateOverride) : globalStatutory.tdsRate;
  const profTax =
    grade?.profTaxOverride !== undefined ? Math.max(0, Math.round(grade.profTaxOverride)) : Math.max(0, Math.round(globalStatutory.profTax));

  const epfDeduction = Math.round(basic * (epfRate / 100));
  const esiDeduction = Math.round(grossEarnings * (esiRate / 100));
  const tdsDeduction = Math.round(grossEarnings * (tdsRate / 100));
  const effectiveProfTax = grossEarnings > 0 ? profTax : 0;

  const statutoryDeductions = epfDeduction + esiDeduction + tdsDeduction + effectiveProfTax;
  const totalDeductions = statutoryDeductions + customDeductionsTotal + adjDeduction;
  const netPay = Math.max(0, grossEarnings - totalDeductions);

  let isWithinScale = true;
  let scaleMessage: string | undefined;
  if (grade) {
    if (baseSalary < grade.minSalary) {
      isWithinScale = false;
      scaleMessage = `Below ${grade.code} min (₹ ${grade.minSalary.toLocaleString('en-IN')})`;
    } else if (baseSalary > grade.maxSalary) {
      isWithinScale = false;
      scaleMessage = `Above ${grade.code} max (₹ ${grade.maxSalary.toLocaleString('en-IN')})`;
    }
  }

  return {
    basic,
    hra,
    specialAllowance,
    baseAllowance,
    customComponents,
    customEarningsTotal,
    customAllowancesTotal,
    customDeductionsTotal,
    individualAdjustment,
    grossEarnings,
    epfRate,
    esiRate,
    tdsRate,
    profTax: effectiveProfTax,
    epfDeduction,
    esiDeduction,
    tdsDeduction,
    statutoryDeductions,
    totalDeductions,
    netPay,
    isWithinScale,
    scaleMessage,
  };
}

export function exportSalaryStructureCsv(
  departments: Department[],
  grades: SalaryGrade[],
  globalStatutory: StatutoryRates
): void {
  const deptMap = new Map(departments.map((d) => [d.id, d.name]));
  const headers = [
    'Grade Code',
    'Grade Name',
    'Department Scope',
    'Status',
    'Min Salary (INR)',
    'Default Salary (INR)',
    'Max Salary (INR)',
    'Basic %',
    'HRA %',
    'Special %',
    'Default Allowance (INR)',
    'Custom Components',
    'EPF %',
    'ESI %',
    'TDS %',
    'Prof Tax (INR)',
    'Est. Gross (INR)',
    'Est. Deductions (INR)',
    'Est. Net Take-Home (INR)',
  ];

  const rows = grades.map((g) => {
    const bd = calculateGradeSalaryBreakdown(g.defaultSalary, g.defaultAllowance, g, globalStatutory);
    const compSummary = g.customComponents
      .map((c) => `${c.name} (${c.kind}: ${c.calcType === 'percent_of_base' ? `${c.value}%` : `₹${c.value}`})`)
      .join('; ');
    return [
      g.code,
      g.name,
      g.departmentId ? deptMap.get(g.departmentId) || 'Custom Dept' : 'All Departments',
      g.status,
      g.minSalary,
      g.defaultSalary,
      g.maxSalary,
      g.basicPercent,
      g.hraPercent,
      g.specialPercent,
      g.defaultAllowance,
      compSummary || '-',
      bd.epfRate,
      bd.esiRate,
      bd.tdsRate,
      bd.profTax,
      bd.grossEarnings,
      bd.totalDeductions,
      bd.netPay,
    ];
  });

  triggerCsvDownload('Department_Grade_Salary_Structure.csv', headers, rows);
}

export function exportSalaryAllocationsCsv(
  employees: Employee[],
  departments: Department[],
  grades: SalaryGrade[],
  roles: DepartmentRole[],
  globalStatutory: StatutoryRates
): void {
  const headers = [
    'Employee ID',
    'Employee Name',
    'Department',
    'Assigned Role',
    'Grade Code',
    'Grade Name',
    'Allocation Type',
    'Base Salary (INR)',
    'Allowance (INR)',
    'Individual Adjustment (INR)',
    'Adjustment Reason',
    'Grade Custom Earnings (INR)',
    'Total Deductions (INR)',
    'Est. Monthly Net (INR)',
  ];

  const rows = employees.map((emp) => {
    const grade = resolveGradeForEmployee(emp, grades);
    const role = resolveRoleForEmployee(emp, roles, departments);
    const adj = Number(emp.individualAdjustment) || 0;
    const bd = calculateGradeSalaryBreakdown(emp.salary, emp.allowance, grade, globalStatutory, adj);
    const isAdjusted = Boolean(
      emp.salaryOverride ||
      adj !== 0 ||
      (grade && (emp.salary !== grade.defaultSalary || emp.allowance !== grade.defaultAllowance))
    );
    return [
      emp.id,
      emp.name,
      emp.department,
      role?.name || emp.role,
      grade?.code || '-',
      grade?.name || 'Unassigned',
      !grade ? 'No Grade' : isAdjusted ? 'Individual Adjusted' : 'Grade Standard',
      emp.salary,
      emp.allowance,
      adj,
      emp.individualAdjustmentReason || '-',
      bd.customEarningsTotal + bd.customAllowancesTotal,
      bd.totalDeductions,
      bd.netPay,
    ];
  });

  triggerCsvDownload('Employee_Salary_Allocations.csv', headers, rows);
}

export function exportDepartmentRolesCsv(
  roles: DepartmentRole[],
  departments: Department[],
  grades: SalaryGrade[]
): void {
  const deptMap = new Map(departments.map((d) => [d.id, d.name]));
  const gradeMap = new Map(grades.map((g) => [g.id, `${g.code} - ${g.name}`]));
  const headers = [
    'Role Code',
    'Role Name',
    'Department',
    'Default Grade',
    'Status',
    'Permissions Count',
    'Enabled Modules',
    'Responsibilities',
  ];

  const rows = roles.map((r) => {
    const enabled = PERMISSION_META.filter((p) => r.permissions[p.key]).map((p) => p.shortLabel);
    return [
      r.code,
      r.name,
      deptMap.get(r.departmentId) || 'Unassigned',
      r.defaultGradeId ? gradeMap.get(r.defaultGradeId) || '-' : '-',
      r.status,
      `${enabled.length}/9`,
      enabled.join(', ') || 'None',
      r.responsibilities.join('; '),
    ];
  });

  triggerCsvDownload('Department_Roles_Matrix.csv', headers, rows);
}
