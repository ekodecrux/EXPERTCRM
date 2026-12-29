import { Department, Employee, GradeSalaryComponent, SalaryGrade } from '../types';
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

export function calculateGradeSalaryBreakdown(
  baseSalaryRaw: number,
  monthlyAllowanceRaw: number,
  grade: SalaryGrade | undefined,
  globalStatutory: StatutoryRates
): GradeSalaryBreakdown {
  const baseSalary = Math.max(0, Number(baseSalaryRaw) || 0);
  const baseAllowance = Math.max(0, Number(monthlyAllowanceRaw) || 0);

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

  const grossEarnings = baseSalary + baseAllowance + customEarningsTotal + customAllowancesTotal;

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
  const totalDeductions = statutoryDeductions + customDeductionsTotal;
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
