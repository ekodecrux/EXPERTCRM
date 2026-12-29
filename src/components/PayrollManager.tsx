import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { 
  CreditCard, ShieldCheck, Plus, Check, Search, DollarSign, 
  HelpCircle, Sparkles, Send, Coins, Users, Calendar, 
  Trash, Edit2, User, FileText, Printer, Shield, Eye, 
  TrendingUp, Wallet, ArrowUpRight, CheckCircle2, XCircle, 
  Percent, Award, Sliders, ListFilter, AlertCircle, Bookmark, Briefcase,
  Fingerprint, Download, RefreshCw, Layers
} from 'lucide-react';
import {
  BiometricAttendanceRules,
  BiometricPunchLog,
  Department,
  DepartmentRole,
  Employee,
  EmployeeBiometricMapping,
  EmployeeSalaryAdjustment,
  MonthlyPayrollReport,
  SalaryGrade,
  ZKTecoDevice,
} from '../types';
import { INITIAL_EMPLOYEES } from '../initialData';
import { getTenantStorageKey } from '../utils/tenantStorage';
import BiometricAttendancePanel from './BiometricAttendancePanel';
import DepartmentGradeManager from './DepartmentGradeManager';
import SalaryAllocationRolePanel from './SalaryAllocationRolePanel';
import {
  DEFAULT_ATTENDANCE_RULES,
  MONTHS_LIST,
  computeDailyAttendanceForMonth,
  computeMonthlyPayrollReports,
  exportMonthlyPayrollCsv,
  getDefaultBioPin,
  toMonthKey,
} from '../utils/biometricPayroll';
import {
  DEFAULT_DEPARTMENTS,
  DEFAULT_DEPARTMENT_ROLES,
  DEFAULT_SALARY_GRADES,
  PERMISSION_META,
  calculateGradeSalaryBreakdown,
  resolveGradeForEmployee,
  resolveRoleForEmployee,
} from '../utils/salaryStructure';

interface PayrollManagerProps {
  employees: Employee[];
  onAddEmployee: (emp: Omit<Employee, 'id' | 'paidStatus' | 'netPay'>) => void;
  onDisburseAll: () => void;
  onUpdateEmployee: (emp: Employee) => void;
  onDeleteEmployee: (id: string) => void;
  tenantScope?: string;
}

// Inner Tab structure
type HRTab = 'roster' | 'departments_grades' | 'allocation_roles' | 'attendance_leaves' | 'biometric_sync' | 'payroll_calc' | 'expenses' | 'performance';

// Static / Durable storage interfaces
interface LeaveRequest {
  id: string;
  employeeId: string;
  employeeName: string;
  leaveType: 'Casual Leave' | 'Sick Leave' | 'Paid Leave' | 'Unpaid Leave';
  startDate: string;
  endDate: string;
  totalDays: number;
  reason: string;
  status: 'Pending' | 'Approved' | 'Rejected';
  appliedDate: string;
}

interface ExpenseClaim {
  id: string;
  employeeId: string;
  employeeName: string;
  title: string;
  category: 'Travel' | 'Client Entertainment' | 'Hardware/Assets' | 'Training/Certifications' | 'Other';
  amount: number;
  claimDate: string;
  status: 'Pending' | 'Approved' | 'Rejected';
  receiptUrl?: string;
  notes: string;
}

interface PayrollHistoryItem {
  id: string;
  monthYear: string;
  disbursedDate: string;
  totalAmountPaid: number;
  employeesCount: number;
  payoutMethod: 'Bank Wire Direct' | 'Interbank NACH API';
  reconciledBy: string;
}

// Default Leave templates
const INITIAL_LEAVES: LeaveRequest[] = [
  {
    id: "LV-401",
    employeeId: "EMP-01",
    employeeName: "Aman Varma",
    leaveType: "Sick Leave",
    startDate: "2026-06-18",
    endDate: "2026-06-19",
    totalDays: 2,
    reason: "Doctor advised recovery down with viral flu symptoms.",
    status: "Pending",
    appliedDate: "2026-06-16"
  },
  {
    id: "LV-402",
    employeeId: "EMP-02",
    employeeName: "Siddharth Sen",
    leaveType: "Casual Leave",
    startDate: "2026-06-25",
    endDate: "2026-06-26",
    totalDays: 2,
    reason: "Attending critical family function in ancestral town.",
    status: "Approved",
    appliedDate: "2026-06-14"
  },
  {
    id: "LV-403",
    employeeId: "EMP-03",
    employeeName: "Deepa Rao",
    leaveType: "Paid Leave",
    startDate: "2026-07-01",
    endDate: "2026-07-05",
    totalDays: 5,
    reason: "Personal summer vacation with family extension.",
    status: "Approved",
    appliedDate: "2026-06-10"
  },
  {
    id: "LV-404",
    employeeId: "EMP-12",
    employeeName: "Rajesh Gupta",
    leaveType: "Casual Leave",
    startDate: "2026-06-08",
    endDate: "2026-06-12",
    totalDays: 5,
    reason: "Scheduled personal leave for family relocation.",
    status: "Approved",
    appliedDate: "2026-06-04"
  }
];

// Default Expenses templates
const INITIAL_EXPENSES: ExpenseClaim[] = [
  {
    id: "EXP-801",
    employeeId: "EMP-01",
    employeeName: "Aman Varma",
    title: "Ground Travel Noida-Gurugram SLA Meet",
    category: "Travel",
    amount: 1450,
    claimDate: "2026-06-15",
    status: "Pending",
    notes: "Onduty express cab receipt for highway toll. Customer pitching."
  },
  {
    id: "EXP-802",
    employeeId: "EMP-04",
    employeeName: "Ketan Patel",
    title: "Client High-Altitude Router Adapter",
    category: "Hardware/Assets",
    amount: 8900,
    claimDate: "2026-06-10",
    status: "Approved",
    notes: "Crucial emergency purchase of high-gigabit optical receiver."
  },
  {
    id: "EXP-803",
    employeeId: "EMP-02",
    employeeName: "Siddharth Sen",
    title: "Premium Client Strategy Lunch Pitch",
    category: "Client Entertainment",
    amount: 3200,
    claimDate: "2026-06-12",
    status: "Rejected",
    notes: "Annual meet hospitality, omitted executive authorization voucher."
  },
  {
    id: "EXP-804",
    employeeId: "EMP-05",
    employeeName: "Meera Nair",
    title: "Client Site Transit & Fuel Reimbursement",
    category: "Travel",
    amount: 2150,
    claimDate: "2026-06-14",
    status: "Pending",
    notes: "Inter-facility diagnostic inspections."
  },
  {
    id: "EXP-805",
    employeeId: "EMP-07",
    employeeName: "Rohan Sharma",
    title: "Telephony Headset Replacement",
    category: "Hardware/Assets",
    amount: 3400,
    claimDate: "2026-06-11",
    status: "Approved",
    notes: "Noise-cancelling call center operational headset."
  }
];

// Default Payout historical logs
const INITIAL_PAYROLL_HISTORY: PayrollHistoryItem[] = [
  {
    id: "PAY-LOG-90",
    monthYear: "May 2026",
    disbursedDate: "2026-06-01",
    totalAmountPaid: 535000,
    employeesCount: 5,
    payoutMethod: "Interbank NACH API",
    reconciledBy: "Super Admin (M. Mehta)"
  },
  {
    id: "PAY-LOG-89",
    monthYear: "April 2026",
    disbursedDate: "2026-05-02",
    totalAmountPaid: 520000,
    employeesCount: 5,
    payoutMethod: "Bank Wire Direct",
    reconciledBy: "Super Admin (M. Mehta)"
  }
];

export default function PayrollManager({
  employees,
  onAddEmployee,
  onDisburseAll,
  onUpdateEmployee,
  onDeleteEmployee,
  tenantScope
}: PayrollManagerProps) {
  const isScopedClient = Boolean(tenantScope);
  const effectiveScope = tenantScope || 'hq';
  const leavesKey = getTenantStorageKey('crm_hr_leaves', tenantScope);
  const expensesKey = getTenantStorageKey('crm_hr_expenses', tenantScope);
  const historyKey = getTenantStorageKey('crm_hr_history', tenantScope);
  const zkDevicesKey = getTenantStorageKey('crm_zk_devices', tenantScope);
  const zkPunchesKey = getTenantStorageKey('crm_zk_punches', tenantScope);
  const zkMappingsKey = getTenantStorageKey('crm_zk_mappings', tenantScope);
  const zkRulesKey = getTenantStorageKey('crm_zk_rules', tenantScope);
  const zkAdjustmentsKey = getTenantStorageKey('crm_zk_adjustments', tenantScope);
  const departmentsKey = getTenantStorageKey('crm_hr_departments', tenantScope);
  const salaryGradesKey = getTenantStorageKey('crm_hr_grades', tenantScope);
  const deptRolesKey = getTenantStorageKey('crm_hr_dept_roles', tenantScope);
  const securityRoleMapsKey = getTenantStorageKey('crm_security_role_maps', tenantScope);

  const safeParse = <T,>(raw: string | null, fallback: T): T => {
    if (!raw) return fallback;
    try {
      return JSON.parse(raw) as T;
    } catch {
      return fallback;
    }
  };
  
  // Tabs & Views
  const [activeTab, setActiveTab] = useState<HRTab>('roster');
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<'All' | 'Present' | 'Absent' | 'On Leave'>('All');
  const [departmentFilter, setDepartmentFilter] = useState<string>('All');

  // Selected employee for deep analytics (Profile viewer, salary slip, performance)
  const [selectedEmpId, setSelectedEmpId] = useState<string>(employees[0]?.id || (isScopedClient ? '' : 'EMP-01'));
  const selectedEmp = employees.find(e => e.id === selectedEmpId) || employees[0];
  const [leaveApplicantId, setLeaveApplicantId] = useState<string>(employees[0]?.id || (isScopedClient ? '' : 'EMP-01'));
  const [expenseApplicantId, setExpenseApplicantId] = useState<string>(employees[0]?.id || (isScopedClient ? '' : 'EMP-01'));

  // Forms / Dialog controls
  const [isNewEmpOpen, setIsNewEmpOpen] = useState(false);
  const [isEditEmpOpen, setIsEditEmpOpen] = useState(false);
  const [isPayslipOpen, setIsPayslipOpen] = useState(false);
  const [bioYear, setBioYear] = useState<number>(() => new Date().getFullYear());
  const [bioMonthIdx, setBioMonthIdx] = useState<number>(() => new Date().getMonth());
  const [applyBiometricPayroll, setApplyBiometricPayroll] = useState<boolean>(true);
  const [isSyncingZK, setIsSyncingZK] = useState<boolean>(false);
  const payslipMonth = MONTHS_LIST[bioMonthIdx];
  const payslipYear = String(bioYear);
  const setPayslipMonth = (monthName: string) => {
    const idx = MONTHS_LIST.indexOf(monthName);
    if (idx >= 0) setBioMonthIdx(idx);
  };
  const setPayslipYear = (yr: string) => {
    const n = Number(yr);
    if (Number.isFinite(n) && n >= 2020 && n <= 2099) setBioYear(n);
  };
  const [isLeaveRequestOpen, setIsLeaveRequestOpen] = useState(false);
  const [isExpenseClaimOpen, setIsExpenseClaimOpen] = useState(false);

  // States with LocalStorage Persistence
  const [leaves, setLeaves] = useState<LeaveRequest[]>(() =>
    safeParse<LeaveRequest[]>(localStorage.getItem(leavesKey), isScopedClient ? [] : INITIAL_LEAVES)
  );

  const [expenses, setExpenses] = useState<ExpenseClaim[]>(() =>
    safeParse<ExpenseClaim[]>(localStorage.getItem(expensesKey), isScopedClient ? [] : INITIAL_EXPENSES)
  );

  const [payrollHistory, setPayrollHistory] = useState<PayrollHistoryItem[]>(() =>
    safeParse<PayrollHistoryItem[]>(localStorage.getItem(historyKey), isScopedClient ? [] : INITIAL_PAYROLL_HISTORY)
  );

  // ZKTeco Biometric Attendance states (strictly tenant-scoped)
  const [zkDevices, setZkDevices] = useState<ZKTecoDevice[]>(() =>
    safeParse<ZKTecoDevice[]>(localStorage.getItem(zkDevicesKey), [])
  );
  const [zkPunches, setZkPunches] = useState<BiometricPunchLog[]>(() =>
    safeParse<BiometricPunchLog[]>(localStorage.getItem(zkPunchesKey), [])
  );
  const [zkMappings, setZkMappings] = useState<EmployeeBiometricMapping[]>(() =>
    safeParse<EmployeeBiometricMapping[]>(localStorage.getItem(zkMappingsKey), [])
  );
  const [zkRules, setZkRules] = useState<BiometricAttendanceRules>(() => ({
    ...DEFAULT_ATTENDANCE_RULES,
    ...safeParse<Partial<BiometricAttendanceRules>>(localStorage.getItem(zkRulesKey), {}),
  }));
  const [zkAdjustments, setZkAdjustments] = useState<EmployeeSalaryAdjustment[]>(() =>
    safeParse<EmployeeSalaryAdjustment[]>(localStorage.getItem(zkAdjustmentsKey), [])
  );

  // Departments & Grade-Based Salary Structure states (strictly tenant-scoped)
  const [departments, setDepartments] = useState<Department[]>(() =>
    safeParse<Department[]>(localStorage.getItem(departmentsKey), DEFAULT_DEPARTMENTS)
  );
  const [salaryGrades, setSalaryGrades] = useState<SalaryGrade[]>(() =>
    safeParse<SalaryGrade[]>(localStorage.getItem(salaryGradesKey), DEFAULT_SALARY_GRADES)
  );
  const [departmentRoles, setDepartmentRoles] = useState<DepartmentRole[]>(() =>
    safeParse<DepartmentRole[]>(localStorage.getItem(deptRolesKey), DEFAULT_DEPARTMENT_ROLES)
  );

  // Global Config for PF, ESI & Tax
  const [epfRate, setEpfRate] = useState<number>(12); // EPF rate: default 12% of basic
  const [esiRate, setEsiRate] = useState<number>(0.75); // ESIC rate: default 0.75% of Gross
  const [tdsRate, setTdsRate] = useState<number>(10); // Standard TDS: 10%
  const [profTax, setProfTax] = useState<number>(200); // Fixed Professional Tax ₹200

  // Forms states
  // 1. Employee Creation Form
  const [newName, setNewName] = useState('');
  const [newRole, setNewRole] = useState('');
  const [newRoleId, setNewRoleId] = useState<string>('');
  const [newDept, setNewDept] = useState(() => departments[0]?.name || 'Sales & Growth');
  const [newGradeId, setNewGradeId] = useState<string>(() => salaryGrades[2]?.id || salaryGrades[0]?.id || '');
  const [newSalary, setNewSalary] = useState(() => String(salaryGrades[2]?.defaultSalary || 90000));
  const [newAllowance, setNewAllowance] = useState(() => String(salaryGrades[2]?.defaultAllowance || 6000));
  const [newIndivAdj, setNewIndivAdj] = useState<string>('0');
  const [newIndivAdjReason, setNewIndivAdjReason] = useState<string>('');

  // 2. Employee Edit Form
  const [editName, setEditName] = useState('');
  const [editRole, setEditRole] = useState('');
  const [editRoleId, setEditRoleId] = useState<string>('');
  const [editDept, setEditDept] = useState('Sales & Growth');
  const [editGradeId, setEditGradeId] = useState<string>('');
  const [editSalary, setEditSalary] = useState(0);
  const [editAllowance, setEditAllowance] = useState(0);
  const [editIndivAdj, setEditIndivAdj] = useState<number>(0);
  const [editIndivAdjReason, setEditIndivAdjReason] = useState<string>('');

  // 3. Leave Request Form
  const [leaveType, setLeaveType] = useState<LeaveRequest['leaveType']>('Casual Leave');
  const [leaveStart, setLeaveStart] = useState('2026-06-20');
  const [leaveEnd, setLeaveEnd] = useState('2026-06-21');
  const [leaveReason, setLeaveReason] = useState('');

  // 4. Expense Claim Form
  const [expenseTitle, setExpenseTitle] = useState('');
  const [expenseCategory, setExpenseCategory] = useState<ExpenseClaim['category']>('Travel');
  const [expenseAmount, setExpenseAmount] = useState('1500');
  const [expenseNotes, setExpenseNotes] = useState('');

  // Performance Rating and Goals States
  const [newGoalTitle, setNewGoalTitle] = useState('');
  const [managerReviewText, setManagerReviewText] = useState('');
  const [managerRating, setManagerRating] = useState<number>(5);

  // Toast System
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Syncs to Local Storage
  useEffect(() => {
    localStorage.setItem(leavesKey, JSON.stringify(leaves));
  }, [leaves, leavesKey]);

  useEffect(() => {
    localStorage.setItem(expensesKey, JSON.stringify(expenses));
  }, [expenses, expensesKey]);

  useEffect(() => {
    localStorage.setItem(historyKey, JSON.stringify(payrollHistory));
  }, [payrollHistory, historyKey]);

  useEffect(() => {
    localStorage.setItem(departmentsKey, JSON.stringify(departments));
  }, [departments, departmentsKey]);

  useEffect(() => {
    localStorage.setItem(salaryGradesKey, JSON.stringify(salaryGrades));
  }, [salaryGrades, salaryGradesKey]);

  useEffect(() => {
    localStorage.setItem(deptRolesKey, JSON.stringify(departmentRoles));
    // Mirror non-Super-Admin department role permissions into tenant-scoped security maps
    try {
      const existingRaw = localStorage.getItem(securityRoleMapsKey);
      const existing = existingRaw ? JSON.parse(existingRaw) : {};
      const nextMaps = { ...existing };
      for (const r of departmentRoles) {
        if (r.name && r.name !== 'Super Admin') {
          nextMaps[r.name] = { ...r.permissions };
        }
      }
      localStorage.setItem(securityRoleMapsKey, JSON.stringify(nextMaps));
    } catch {
      // ignore storage errors
    }
  }, [departmentRoles, deptRolesKey, securityRoleMapsKey]);

  useEffect(() => {
    localStorage.setItem(zkDevicesKey, JSON.stringify(zkDevices));
  }, [zkDevices, zkDevicesKey]);

  useEffect(() => {
    localStorage.setItem(zkPunchesKey, JSON.stringify(zkPunches.slice(-15000)));
  }, [zkPunches, zkPunchesKey]);

  useEffect(() => {
    localStorage.setItem(zkMappingsKey, JSON.stringify(zkMappings));
  }, [zkMappings, zkMappingsKey]);

  useEffect(() => {
    localStorage.setItem(zkRulesKey, JSON.stringify(zkRules));
  }, [zkRules, zkRulesKey]);

  useEffect(() => {
    localStorage.setItem(zkAdjustmentsKey, JSON.stringify(zkAdjustments));
  }, [zkAdjustments, zkAdjustmentsKey]);

  const triggerToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3000);
  };

  // Deduplicated punch ingestion helper
  const handleAddZKPunches = useCallback((incoming: BiometricPunchLog[]) => {
    if (!incoming.length) return { added: 0, duplicates: 0 };
    let added = 0;
    let duplicates = 0;
    setZkPunches((prev) => {
      const seen = new Set(
        prev.map((p) => `${p.deviceSerial}|${p.biometricUserId}|${p.timestamp}`)
      );
      const next = [...prev];
      for (const item of incoming) {
        const key = `${item.deviceSerial}|${item.biometricUserId}|${item.timestamp}`;
        if (seen.has(key)) {
          duplicates++;
          continue;
        }
        seen.add(key);
        next.push(item);
        added++;
      }
      return next.slice(-15000);
    });
    return { added, duplicates };
  }, []);

  const handleClearMonthPunches = useCallback((monthKey: string) => {
    setZkPunches((prev) => prev.filter((p) => !p.date.startsWith(monthKey)));
    triggerToast(`Cleared synced biometric logs for ${monthKey}.`);
  }, []);

  // Synchronize live ADMS pushes & device status from backend
  const syncZKFromServer = useCallback(async (silent = false) => {
    if (!silent) setIsSyncingZK(true);
    try {
      const resp = await fetch(
        `/api/zkteco/punches?tenantScope=${encodeURIComponent(effectiveScope)}`
      );
      if (!resp.ok) throw new Error('Sync request failed');
      const data = await resp.json();
      const serverPunches: BiometricPunchLog[] = Array.isArray(data.punches) ? data.punches : [];
      const serverDevices: ZKTecoDevice[] = Array.isArray(data.devices) ? data.devices : [];

      const pinMap = new Map<string, Employee>();
      employees.forEach((emp, idx) => {
        const custom = zkMappings.find((m) => m.employeeId === emp.id);
        const pin = (custom?.biometricUserId || getDefaultBioPin(emp.id, idx)).toLowerCase();
        pinMap.set(pin, emp);
        pinMap.set(emp.id.toLowerCase(), emp);
      });

      const linkedPunches = serverPunches.map((p) => {
        if (p.employeeId && p.employeeName) return p;
        const emp = pinMap.get((p.biometricUserId || '').toLowerCase());
        return emp ? { ...p, employeeId: emp.id, employeeName: emp.name } : p;
      });

      let addedCount = 0;
      if (linkedPunches.length > 0) {
        const res = handleAddZKPunches(linkedPunches);
        addedCount = res.added;
      }

      if (serverDevices.length > 0) {
        setZkDevices((prev) => {
          const bySerial = new Map<string, ZKTecoDevice>(
            prev.map((d) => [d.serialNumber.toUpperCase(), d])
          );
          for (const sd of serverDevices) {
            const key = sd.serialNumber.toUpperCase();
            const existing = bySerial.get(key);
            bySerial.set(
              key,
              existing
                ? {
                    ...existing,
                    status: sd.status,
                    lastSyncAt: sd.lastSyncAt || existing.lastSyncAt,
                    totalLogsSynced: Math.max(existing.totalLogsSynced || 0, sd.totalLogsSynced || 0),
                  }
                : sd
            );
          }
          return Array.from(bySerial.values());
        });
      }

      if (!silent) {
        triggerToast(
          addedCount > 0
            ? `ZKTeco sync complete: ${addedCount} new punch record(s) imported.`
            : `ZKTeco devices checked — all attendance records are up to date.`
        );
      }
    } catch {
      if (!silent) {
        triggerToast('Could not reach ZKTeco sync endpoint. Showing locally saved records.');
      }
    } finally {
      if (!silent) setIsSyncingZK(false);
    }
  }, [effectiveScope, employees, zkMappings, handleAddZKPunches]);

  useEffect(() => {
    void syncZKFromServer(true);
    // Run once on mount or tenant switch
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [effectiveScope]);

  // Derived daily attendance & monthly payroll reports
  const dailyAttendanceRecords = useMemo(
    () =>
      computeDailyAttendanceForMonth(
        employees,
        zkPunches,
        leaves,
        zkMappings,
        bioYear,
        bioMonthIdx,
        zkRules
      ),
    [employees, zkPunches, leaves, zkMappings, bioYear, bioMonthIdx, zkRules]
  );

  const monthlyPayrollReports = useMemo(
    () =>
      computeMonthlyPayrollReports(
        employees,
        zkPunches,
        leaves,
        zkMappings,
        zkAdjustments,
        bioYear,
        bioMonthIdx,
        zkRules,
        { epfRate, esiRate, tdsRate, profTax },
        applyBiometricPayroll,
        salaryGrades
      ),
    [
      employees,
      zkPunches,
      leaves,
      zkMappings,
      zkAdjustments,
      bioYear,
      bioMonthIdx,
      zkRules,
      epfRate,
      esiRate,
      tdsRate,
      profTax,
      applyBiometricPayroll,
      salaryGrades,
    ]
  );

  // Active department names (merges configured departments with any legacy employee department values)
  const activeDepartmentNames = useMemo(() => {
    const names = new Set<string>();
    for (const d of departments) {
      if (d.status === 'Active') names.add(d.name);
    }
    for (const e of employees) {
      if (e.department) names.add(e.department);
    }
    return Array.from(names);
  }, [departments, employees]);

  const getAvailableGradesForDept = useCallback(
    (deptName: string) => {
      const dept = departments.find((d) => d.name === deptName);
      return salaryGrades.filter(
        (g) => g.status === 'Active' && (!g.departmentId || (dept && g.departmentId === dept.id))
      );
    },
    [departments, salaryGrades]
  );

  const getAvailableRolesForDept = useCallback(
    (deptName: string) => {
      const dept = departments.find((d) => d.name === deptName);
      if (!dept) return departmentRoles.filter((r) => r.status === 'Active');
      return departmentRoles.filter((r) => r.status === 'Active' && r.departmentId === dept.id);
    },
    [departments, departmentRoles]
  );

  const reportByEmpId = useMemo(() => {
    const map = new Map<string, MonthlyPayrollReport>();
    for (const r of monthlyPayrollReports) map.set(r.employeeId, r);
    return map;
  }, [monthlyPayrollReports]);

  const currentMonthKey = toMonthKey(bioYear, bioMonthIdx);
  const currentMonthPunchCount = useMemo(
    () => zkPunches.filter((p) => p.date.startsWith(currentMonthKey)).length,
    [zkPunches, currentMonthKey]
  );

  // Safe Fallback Selection
  useEffect(() => {
    if (employees.length > 0 && !employees.find(e => e.id === selectedEmpId)) {
      setSelectedEmpId(employees[0].id);
    }
  }, [employees, selectedEmpId]);

  // Sync Edit form values when modal opens or selected employee changes
  useEffect(() => {
    if (selectedEmp) {
      const resolvedRole = resolveRoleForEmployee(selectedEmp, departmentRoles, departments);
      setEditName(selectedEmp.name);
      setEditRole(selectedEmp.role);
      setEditRoleId(resolvedRole?.id || selectedEmp.roleId || '');
      setEditDept(selectedEmp.department);
      setEditGradeId(selectedEmp.gradeId || '');
      setEditSalary(selectedEmp.salary);
      setEditAllowance(selectedEmp.allowance);
      setEditIndivAdj(Number(selectedEmp.individualAdjustment) || 0);
      setEditIndivAdjReason(selectedEmp.individualAdjustmentReason || '');
    }
  }, [selectedEmp, isEditEmpOpen, departmentRoles, departments]);

  // ----------------------------------------------------
  // Dynamic Calculations (Grade-Aware Basic, HRA, PF, ESI, TDS)
  // ----------------------------------------------------
  const globalStatutory = useMemo(
    () => ({ epfRate, esiRate, tdsRate, profTax }),
    [epfRate, esiRate, tdsRate, profTax]
  );

  const calculateBreakdown = (grossSalary: number, allowanceAmt: number, grade?: SalaryGrade) => {
    const bd = calculateGradeSalaryBreakdown(grossSalary, allowanceAmt, grade, globalStatutory);
    return {
      basic: bd.basic,
      hra: bd.hra,
      specialAllowance: bd.specialAllowance,
      epfDeduction: bd.epfDeduction,
      esiDeduction: bd.esiDeduction,
      tdsDeduction: bd.tdsDeduction,
      profTax: bd.profTax,
      totalDeductions: bd.totalDeductions,
      calculatedNet: bd.netPay,
      customComponents: bd.customComponents,
      customEarningsTotal: bd.customEarningsTotal + bd.customAllowancesTotal,
      customDeductionsTotal: bd.customDeductionsTotal,
      epfRate: bd.epfRate,
      esiRate: bd.esiRate,
      tdsRate: bd.tdsRate,
      isWithinScale: bd.isWithinScale,
      scaleMessage: bd.scaleMessage,
    };
  };

  // Selected Employee computed numbers (powered by biometric + grade report when available)
  const selectedReport = selectedEmp ? reportByEmpId.get(selectedEmp.id) : undefined;
  const selectedEmpGrade = selectedEmp ? resolveGradeForEmployee(selectedEmp, salaryGrades) : undefined;
  const selectedEmpRole = selectedEmp ? resolveRoleForEmployee(selectedEmp, departmentRoles, departments) : undefined;
  const selectBreakdown = selectedReport
    ? {
        basic: selectedReport.basic,
        hra: selectedReport.hra,
        specialAllowance: selectedReport.specialAllowance,
        epfDeduction: selectedReport.epfDeduction,
        esiDeduction: selectedReport.esiDeduction,
        tdsDeduction: selectedReport.tdsDeduction,
        profTax: selectedReport.profTax,
        totalDeductions: selectedReport.totalDeductions,
        calculatedNet: selectedReport.netPayable,
      }
    : selectedEmp
    ? calculateBreakdown(selectedEmp.salary, selectedEmp.allowance, selectedEmpGrade)
    : { basic: 0, hra: 0, specialAllowance: 0, epfDeduction: 0, esiDeduction: 0, tdsDeduction: 0, profTax: 0, totalDeductions: 0, calculatedNet: 0 };

  const newEmpSelectedGrade = salaryGrades.find((g) => g.id === newGradeId);
  const newEmpPreview = calculateGradeSalaryBreakdown(
    Number(newSalary) || 0,
    Number(newAllowance) || 0,
    newEmpSelectedGrade,
    globalStatutory,
    Number(newIndivAdj) || 0
  );

  const editEmpSelectedGrade = salaryGrades.find((g) => g.id === editGradeId);
  const editEmpPreview = calculateGradeSalaryBreakdown(
    Number(editSalary) || 0,
    Number(editAllowance) || 0,
    editEmpSelectedGrade,
    globalStatutory,
    Number(editIndivAdj) || 0
  );

  // Format Helper
  const formatINR = (val: number) => `${val < 0 ? '-' : ''}₹ ${Math.abs(Math.round(val)).toLocaleString('en-IN')}`;

  // Let's count some metrics (biometric-adjusted net payroll when enabled)
  const totalRosterRevenue = monthlyPayrollReports.reduce((acc, rep) => acc + rep.netPayable, 0);

  const unpaidCount = employees.filter(e => e.paidStatus === 'Unpaid').length;

  // ----------------------------------------------------
  // Core Payroll Disbursements (With strict monthly audit logging)
  // ----------------------------------------------------
  const handleProcessPayrollLedger = () => {
    if (unpaidCount === 0) {
      triggerToast("All employees are already fully paid during this billing cycle.");
      return;
    }

    const currentMonth = `${MONTHS_LIST[bioMonthIdx]} ${bioYear}`;
    const todayStr = new Date().toISOString().split('T')[0];

    // Compute total processed net using biometric payroll reports
    const newlyDisbursedSum = employees
      .filter(e => e.paidStatus === 'Unpaid')
      .reduce((sum, e) => {
        const rep = reportByEmpId.get(e.id);
        return sum + (rep ? rep.netPayable : calculateBreakdown(e.salary, e.allowance).calculatedNet);
      }, 0);

    // Call upstream trigger
    onDisburseAll();

    // Log the transaction in the history ledger
    const historyItem: PayrollHistoryItem = {
      id: `PAY-LOG-${Date.now().toString().slice(-4)}`,
      monthYear: currentMonth,
      disbursedDate: todayStr,
      totalAmountPaid: newlyDisbursedSum,
      employeesCount: unpaidCount,
      payoutMethod: "Interbank NACH API",
      reconciledBy: isScopedClient ? "Workspace Admin" : "Super Admin (Roster Integrated)"
    };

    setPayrollHistory(prev => [historyItem, ...prev]);
    triggerToast(`Monthly payroll for ${currentMonth} executed successfully! Generated historical record: ${historyItem.id}`);
  };

  // ----------------------------------------------------
  // Leave workflows & metrics
  // ----------------------------------------------------
  const handleRequestLeave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!leaveReason) return;

    const start = new Date(leaveStart);
    const end = new Date(leaveEnd);
    const diffTime = Math.abs(end.getTime() - start.getTime());
    const totalDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24)) + 1;

    const applicant = employees.find(e => e.id === leaveApplicantId) || selectedEmp;
    const newRequest: LeaveRequest = {
      id: `LV-${Date.now().toString().slice(-3)}`,
      employeeId: applicant.id,
      employeeName: applicant.name,
      leaveType,
      startDate: leaveStart,
      endDate: leaveEnd,
      totalDays,
      reason: leaveReason,
      status: 'Pending',
      appliedDate: new Date().toISOString().split('T')[0]
    };

    setLeaves(prev => [newRequest, ...prev]);
    setLeaveReason('');
    setIsLeaveRequestOpen(false);
    triggerToast(`Submitted leave request for ${applicant.name} (${totalDays} day(s))`);
  };

  const handleUpdateLeaveStatus = (id: string, newStatus: 'Approved' | 'Rejected') => {
    setLeaves(prev => prev.map(req => {
      if (req.id === id) {
        // If approved, optionally update employee status
        if (newStatus === 'Approved') {
          const empToUpdate = employees.find(e => e.id === req.employeeId);
          if (empToUpdate) {
            onUpdateEmployee({
              ...empToUpdate,
              attendance: 'On Leave'
            });
          }
        }
        return { ...req, status: newStatus };
      }
      return req;
    }));
    triggerToast(`Leave request ${id} has been marked as "${newStatus}"`);
  };

  // ----------------------------------------------------
  // Expense claims workflows
  // ----------------------------------------------------
  const handleSubmitExpenseClaim = (e: React.FormEvent) => {
    e.preventDefault();
    if (!expenseTitle || !expenseAmount) return;

    const claimant = employees.find(e => e.id === expenseApplicantId) || selectedEmp;
    const newClaim: ExpenseClaim = {
      id: `EXP-${Date.now().toString().slice(-3)}`,
      employeeId: claimant.id,
      employeeName: claimant.name,
      title: expenseTitle,
      category: expenseCategory,
      amount: Math.round(Number(expenseAmount)) || 100,
      claimDate: new Date().toISOString().split('T')[0],
      status: 'Pending',
      notes: expenseNotes
    };

    setExpenses(prev => [newClaim, ...prev]);
    setExpenseTitle('');
    setExpenseNotes('');
    setIsExpenseClaimOpen(false);
    triggerToast(`Reimbursement claim submitted for ${claimant.name}: ₹${Number(expenseAmount).toLocaleString()}`);
  };

  const handleUpdateExpenseStatus = (id: string, newStatus: 'Approved' | 'Rejected') => {
    setExpenses(prev => prev.map(claim => {
      if (claim.id === id) {
        // If approved, increment employee's allowances directly
        if (newStatus === 'Approved') {
          const empToUpdate = employees.find(e => e.id === claim.employeeId);
          if (empToUpdate) {
            const updatedAllowance = empToUpdate.allowance + claim.amount;
            const updatedNet = empToUpdate.salary + updatedAllowance - empToUpdate.deduction;
            onUpdateEmployee({
              ...empToUpdate,
              allowance: updatedAllowance,
              netPay: updatedNet
            });
          }
        }
        return { ...claim, status: newStatus };
      }
      return claim;
    }));
    triggerToast(`Expense claim ${id} marked as "${newStatus}"`);
  };

  // ----------------------------------------------------
  // CRUD actions for Employee Management
  // ----------------------------------------------------
  const handleCreateEmployeeSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName || !newRole) return;

    const sal = Math.max(0, Number(newSalary) || 50000);
    const allow = Math.max(0, Number(newAllowance) || 0);
    const indivAdj = Math.round(Number(newIndivAdj) || 0);
    const chosenGrade = salaryGrades.find((g) => g.id === newGradeId);
    const chosenRole = departmentRoles.find((r) => r.id === newRoleId);
    const breakdown = calculateGradeSalaryBreakdown(sal, allow, chosenGrade, globalStatutory, indivAdj);
    const isOverride = Boolean(
      indivAdj !== 0 ||
      (chosenGrade && (sal !== chosenGrade.defaultSalary || allow !== chosenGrade.defaultAllowance))
    );

    onAddEmployee({
      name: newName,
      role: chosenRole?.name || newRole,
      roleId: chosenRole?.id,
      department: newDept,
      gradeId: chosenGrade?.id,
      gradeName: chosenGrade?.name,
      salaryOverride: isOverride,
      individualAdjustment: indivAdj,
      individualAdjustmentReason: newIndivAdjReason.trim() || undefined,
      attendance: 'Present',
      salary: sal,
      allowance: allow,
      deduction: breakdown.totalDeductions,
    });

    setNewName('');
    setNewRole('');
    setNewRoleId('');
    setNewIndivAdj('0');
    setNewIndivAdjReason('');
    setNewSalary(String(chosenGrade?.defaultSalary || 90000));
    setNewAllowance(String(chosenGrade?.defaultAllowance || 6000));
    setIsNewEmpOpen(false);
    triggerToast(
      `Registered "${newName}" in ${newDept}${chosenGrade ? ` (${chosenGrade.code} — ${chosenGrade.name})` : ''}!`
    );
  };

  const handleEditEmployeeSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedEmp) return;

    const sal = Math.max(0, Number(editSalary) || 50000);
    const allow = Math.max(0, Number(editAllowance) || 0);
    const indivAdj = Math.round(Number(editIndivAdj) || 0);
    const chosenGrade = salaryGrades.find((g) => g.id === editGradeId);
    const chosenRole = departmentRoles.find((r) => r.id === editRoleId);
    const breakdown = calculateGradeSalaryBreakdown(sal, allow, chosenGrade, globalStatutory, indivAdj);
    const isOverride = Boolean(
      indivAdj !== 0 ||
      (chosenGrade && (sal !== chosenGrade.defaultSalary || allow !== chosenGrade.defaultAllowance))
    );

    onUpdateEmployee({
      ...selectedEmp,
      name: editName,
      role: editRole || chosenRole?.name || selectedEmp.role,
      roleId: chosenRole?.id,
      department: editDept,
      gradeId: chosenGrade?.id,
      gradeName: chosenGrade?.name,
      salaryOverride: isOverride,
      individualAdjustment: indivAdj,
      individualAdjustmentReason: editIndivAdjReason.trim() || undefined,
      salary: sal,
      allowance: allow,
      deduction: breakdown.totalDeductions,
      netPay: breakdown.netPay,
    });

    setIsEditEmpOpen(false);
    triggerToast(`Employee profile, role & salary allocation updated!`);
  };

  const handleRenameDepartmentAcrossEmployees = (oldName: string, newName: string) => {
    employees.forEach((emp) => {
      if (emp.department === oldName) {
        onUpdateEmployee({ ...emp, department: newName });
      }
    });
    if (departmentFilter === oldName) setDepartmentFilter(newName);
    if (newDept === oldName) setNewDept(newName);
  };

  const handleApplyGradeToEmployees = (grade: SalaryGrade) => {
    let updatedCount = 0;
    employees.forEach((emp) => {
      if (emp.gradeId === grade.id) {
        const bd = calculateGradeSalaryBreakdown(emp.salary, emp.allowance, grade, globalStatutory);
        onUpdateEmployee({
          ...emp,
          gradeName: grade.name,
          deduction: bd.totalDeductions,
          netPay: bd.netPay,
        });
        updatedCount++;
      }
    });
    triggerToast(`Synced ${updatedCount} employee(s) with updated grade "${grade.code}".`);
  };

  const handleDeleteEmployeeSecure = (id: string, name: string) => {
    if (confirm(`Are you absolutely sure you want to remove ${name} from the active staff directory? This delete cannot be undone.`)) {
      onDeleteEmployee(id);
      triggerToast(`Staff listing "${name}" removed safely.`);
    }
  };

  const handleMarkAttendanceDirect = (empId: string, value: 'Present' | 'Absent' | 'On Leave') => {
    const emp = employees.find(e => e.id === empId);
    if (emp) {
      onUpdateEmployee({
        ...emp,
        attendance: value
      });
      triggerToast(`Attendance for ${emp.name} set to ${value}.`);
    }
  };

  // Simulated goals/rating updates
  const handleSaveManagerReview = () => {
    if (!managerReviewText) return;
    triggerToast(`Manager rating of ${managerRating} Stars and professional notes processed for ${selectedEmp.name}!`);
    setManagerReviewText('');
  };

  const handleAddKRAPerformanceGoal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newGoalTitle) return;
    
    triggerToast(`Appraisal target goal "${newGoalTitle}" successfully assigned to ${selectedEmp.name}.`);
    setNewGoalTitle('');
  };

  const handleResetAllEmployees = () => {
    const existingNames = new Set(employees.map(e => e.name.toLowerCase()));
    const existingIds = new Set(employees.map(e => e.id));
    let addedCount = 0;
    for (const defaultEmp of INITIAL_EMPLOYEES) {
      if (!existingNames.has(defaultEmp.name.toLowerCase()) && !existingIds.has(defaultEmp.id)) {
        onAddEmployee(defaultEmp);
        addedCount++;
      }
    }
    setDepartmentFilter('All');
    setStatusFilter('All');
    setSearchTerm('');
    triggerToast(addedCount > 0 
      ? `Synchronized roster: added ${addedCount} missing organization employee(s).` 
      : `All ${employees.length} organization employees are active and synchronized.`);
  };

  // Filtering list across all criteria
  const filteredEmployeesOnTerms = employees.filter(e => {
    const labelMatch = 
      e.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      e.role.toLowerCase().includes(searchTerm.toLowerCase()) ||
      e.department.toLowerCase().includes(searchTerm.toLowerCase()) ||
      e.id.toLowerCase().includes(searchTerm.toLowerCase());
    
    const statusMatch = statusFilter === 'All' || e.attendance === statusFilter;
    const deptMatch = departmentFilter === 'All' || e.department === departmentFilter;
    return labelMatch && statusMatch && deptMatch;
  });

  return (
    <div id="payroll-hr-subsystem" className="space-y-6 font-sans">
      
      {/* Dynamic Toast Messages */}
      {toastMessage && (
        <div className="fixed bottom-4 right-4 bg-[#041845] border border-[#1e3a8a]/60 text-white rounded-xl px-4 py-3.5 shadow-2xl flex items-center gap-2.5 z-50 animate-bounce">
          <Sparkles className="w-4 h-4 text-emerald-400" />
          <span className="text-xs font-semibold">{toastMessage}</span>
        </div>
      )}

      {/* Main Feature Title Header */}
      <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-xxs flex flex-col xl:flex-row justify-between items-start xl:items-center gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <div className="p-2 bg-rose-50 text-rose-600 rounded-xl">
              <CreditCard className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-md font-black text-[#082458] tracking-tight">Payroll & HR System</h1>
              <p className="text-xs text-slate-400">All-in-one dynamic suite for personnel management, leaves, salary calculations, PF/ESI taxes, reimbursement, and appraisals.</p>
            </div>
          </div>
        </div>

        {/* Unified Top Tabs bar */}
        <div className="flex flex-wrap items-center gap-1 bg-slate-100 p-1 rounded-xl w-full xl:w-auto">
          <button 
            onClick={() => setActiveTab('roster')}
            className={`flex-1 sm:flex-none px-3.5 py-2 rounded-lg text-xs font-bold transition flex items-center justify-center gap-1.5 ${
              activeTab === 'roster' ? 'bg-white text-[#082458] shadow-xxs' : 'text-slate-500 hover:text-[#082458]'
            }`}
          >
            <Users className="w-3.5 h-3.5" /> Employee Management
          </button>

          <button 
            onClick={() => setActiveTab('departments_grades')}
            className={`flex-1 sm:flex-none px-3.5 py-2 rounded-lg text-xs font-bold transition flex items-center justify-center gap-1.5 ${
              activeTab === 'departments_grades' ? 'bg-white text-[#082458] shadow-xxs' : 'text-slate-500 hover:text-[#082458]'
            }`}
          >
            <Layers className="w-3.5 h-3.5 text-[#0b74f0]" /> Depts & Grades ({salaryGrades.length})
          </button>

          <button 
            onClick={() => setActiveTab('allocation_roles')}
            className={`flex-1 sm:flex-none px-3.5 py-2 rounded-lg text-xs font-bold transition flex items-center justify-center gap-1.5 ${
              activeTab === 'allocation_roles' ? 'bg-white text-[#082458] shadow-xxs' : 'text-slate-500 hover:text-[#082458]'
            }`}
          >
            <Briefcase className="w-3.5 h-3.5 text-[#0b74f0]" /> Allocation & Roles ({departmentRoles.length})
          </button>
          
          <button 
            onClick={() => setActiveTab('attendance_leaves')}
            className={`flex-1 sm:flex-none px-3.5 py-2 rounded-lg text-xs font-bold transition flex items-center justify-center gap-1.5 ${
              activeTab === 'attendance_leaves' ? 'bg-white text-[#082458] shadow-xxs' : 'text-slate-500 hover:text-[#082458]'
            }`}
          >
            <Calendar className="w-3.5 h-3.5" /> Leaves & Attendance
          </button>

          <button 
            onClick={() => setActiveTab('biometric_sync')}
            className={`flex-1 sm:flex-none px-3.5 py-2 rounded-lg text-xs font-bold transition flex items-center justify-center gap-1.5 ${
              activeTab === 'biometric_sync' ? 'bg-white text-[#082458] shadow-xxs' : 'text-slate-500 hover:text-[#082458]'
            }`}
          >
            <Fingerprint className="w-3.5 h-3.5 text-[#0b74f0]" /> Biometric Sync ({zkDevices.length})
          </button>

          <button 
            onClick={() => setActiveTab('payroll_calc')}
            className={`flex-1 sm:flex-none px-3.5 py-2 rounded-lg text-xs font-bold transition flex items-center justify-center gap-1.5 ${
              activeTab === 'payroll_calc' ? 'bg-white text-[#082458] shadow-xxs' : 'text-slate-500 hover:text-[#082458]'
            }`}
          >
            <Sliders className="w-3.5 h-3.5" /> Salary & Payouts ({unpaidCount})
          </button>

          <button 
            onClick={() => setActiveTab('expenses')}
            className={`flex-1 sm:flex-none px-3.5 py-2 rounded-lg text-xs font-bold transition flex items-center justify-center gap-1.5 ${
              activeTab === 'expenses' ? 'bg-white text-[#082458] shadow-xxs' : 'text-slate-500 hover:text-[#082458]'
            }`}
          >
            <Wallet className="w-3.5 h-3.5" /> Expenses Roster
          </button>

          <button 
            onClick={() => setActiveTab('performance')}
            className={`flex-1 sm:flex-none px-3.5 py-2 rounded-lg text-xs font-bold transition flex items-center justify-center gap-1.5 ${
              activeTab === 'performance' ? 'bg-white text-[#082458] shadow-xxs' : 'text-slate-500 hover:text-[#082458]'
            }`}
          >
            <Award className="w-3.5 h-3.5" /> Appraisals
          </button>
        </div>
      </div>

      {/* Roster Overview Micro Metric Widgets */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-white p-4 rounded-xl border border-slate-100 shadow-xxs">
          <span className="text-[10px] font-black uppercase text-slate-400 block mb-1">Active Roster Size</span>
          <div className="flex items-center gap-2">
            <span className="text-xl font-black text-[#082458]">{employees.length} Members</span>
          </div>
          <span className="text-[9.5px] text-emerald-500 mt-1 block font-medium">● {zkDevices.length} ZKTeco device(s) • {currentMonthPunchCount} punches</span>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-100 shadow-xxs">
          <span className="text-[10px] font-black uppercase text-slate-400 block mb-1">Today's Presence</span>
          <div className="flex items-baseline gap-1.5">
            <span className="text-xl font-black text-[#082458]">
              {employees.filter(e => e.attendance === 'Present').length} / {employees.length}
            </span>
            <span className="text-[10px] text-slate-400 font-semibold">Active Today</span>
          </div>
          <div className="w-full bg-slate-100 h-1 rounded-full mt-2 overflow-hidden">
            <div className="bg-emerald-500 h-full" style={{ width: `${employees.length > 0 ? (employees.filter(e => e.attendance === 'Present').length / employees.length) * 100 : 0}%` }}></div>
          </div>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-100 shadow-xxs">
          <span className="text-[10px] font-black uppercase text-slate-400 block mb-1">Active Claims Value</span>
          <div className="flex items-baseline gap-1">
            <span className="text-xl font-black text-amber-600">
              {formatINR(expenses.filter(e => e.status === 'Pending').reduce((acc, c) => acc + c.amount, 0))}
            </span>
            <span className="text-[10px] text-slate-400">Pending</span>
          </div>
          <span className="text-[9.5px] text-slate-400 block mt-1">{expenses.filter(e => e.status === 'Pending').length} requests needing audit</span>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-100 shadow-xxs">
          <span className="text-[10px] font-black uppercase text-slate-400 block mb-1">Reconciled Net Payroll</span>
          <span className="text-xl font-black text-[#082458] font-mono tracking-tight block">
            {formatINR(totalRosterRevenue)}
          </span>
          <span className="text-[9.5px] text-slate-400 block mt-1 font-semibold text-rose-500">
            {unpaidCount > 0 ? `⚠️ ${unpaidCount} Pending Payouts` : "✅ Closed & Reconciled"}
          </span>
        </div>
      </div>

      {/* ===================== TAB 1: EMPLOYEE MANAGEMENT ===================== */}
      {activeTab === 'roster' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          
          {/* Roster list: cols span 8 */}
          <div className="lg:col-span-8 bg-white p-4 rounded-2xl border border-slate-100 shadow-xs flex flex-col justify-between">
            <div>
              <div className="flex flex-col sm:flex-row justify-between items-stretch sm:items-center gap-3 pb-3 border-b border-slate-100">
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-sm font-black text-[#041845] uppercase tracking-tight">Active Team Directory</h3>
                    <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 text-[10px] font-extrabold font-mono">
                      {employees.length} Total Workforce
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-400">Detailed staffing grid displaying all employees across all operational departments.</p>
                </div>

                <div className="flex items-center gap-2">
                  <button 
                    onClick={handleResetAllEmployees}
                    className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-bold flex items-center gap-1.5 transition cursor-pointer"
                    title="Verify and load all standard organization employees"
                  >
                    <Users className="w-3.5 h-3.5 text-slate-500" />
                    <span>Sync All Staff ({employees.length})</span>
                  </button>

                  <button 
                    onClick={() => setIsNewEmpOpen(true)}
                    className="px-3.5 py-1.5 bg-rose-600 hover:bg-rose-700 text-white rounded-lg text-xs font-bold flex items-center gap-1.5 shadow-sm transition cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" /> Recruit Personnel
                  </button>
                </div>
              </div>

              {/* Dynamic Department Tabs Bar */}
              <div className="flex items-center gap-1.5 overflow-x-auto pb-2 border-b border-slate-100 my-2 text-xs no-scrollbar">
                <span className="text-[10px] font-extrabold text-slate-400 uppercase shrink-0">Department:</span>
                {[
                  { id: 'All', label: 'All Departments' },
                  ...activeDepartmentNames.map((name) => ({ id: name, label: name })),
                ].map(dept => {
                  const count = dept.id === 'All' 
                    ? employees.length 
                    : employees.filter(e => e.department === dept.id).length;
                  return (
                    <button
                      key={dept.id}
                      onClick={() => setDepartmentFilter(dept.id)}
                      className={`px-2.5 py-1 rounded-lg text-[10.5px] font-bold whitespace-nowrap transition flex items-center gap-1.5 cursor-pointer ${
                        departmentFilter === dept.id
                          ? 'bg-rose-50 text-rose-700 border border-rose-200 shadow-xxs'
                          : 'text-slate-500 hover:text-[#082458] bg-slate-50 hover:bg-slate-100 border border-slate-200'
                      }`}
                    >
                      <span>{dept.label}</span>
                      <span className={`text-[9.5px] px-1.5 py-0.2 rounded-full font-extrabold ${
                        departmentFilter === dept.id ? 'bg-rose-600 text-white' : 'bg-slate-200 text-slate-600'
                      }`}>
                        {count}
                      </span>
                    </button>
                  );
                })}
                <button
                  type="button"
                  onClick={() => setActiveTab('departments_grades')}
                  className="px-2 py-1 rounded-lg text-[10px] font-bold whitespace-nowrap text-[#0b74f0] bg-[#eef4fb] hover:bg-[#dceafb] border border-[#0b74f0]/20 cursor-pointer shrink-0"
                >
                  + Manage
                </button>
              </div>

              {/* Filters toolbar */}
              <div className="flex flex-wrap items-center justify-between gap-3 my-2.5">
                <div className="relative w-full sm:w-64">
                  <Search className="absolute left-2.5 top-2.5 w-3.5 h-3.5 text-slate-400" />
                  <input 
                    type="text" 
                    placeholder="Search name, job role, department, or ID..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="w-full text-xs p-2 pl-8.5 bg-slate-50 border border-slate-205 rounded-xl focus:bg-white transition"
                  />
                </div>

                <div className="flex items-center gap-1 bg-slate-200 p-0.5 rounded-lg text-xs">
                  <span className="text-[9.5px] font-bold text-slate-500 uppercase px-2">Daily Presence:</span>
                  {(['All', 'Present', 'Absent', 'On Leave'] as const).map(tab => (
                    <button
                      key={tab}
                      onClick={() => setStatusFilter(tab)}
                      className={`px-2.5 py-1 rounded-md font-bold text-[10.5px] transition cursor-pointer ${
                        statusFilter === tab ? 'bg-white text-[#082458] shadow-xxs' : 'text-slate-500 hover:text-[#082458]'
                      }`}
                    >
                      {tab}
                    </button>
                  ))}
                </div>
              </div>

              {/* Directory Table */}
              <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-slate-500 font-extrabold uppercase text-[8.5px] border-b border-slate-200">
                    <tr>
                      <th className="p-3">Reference ID</th>
                      <th className="p-3">Full Name</th>
                      <th className="p-3">Department & Role</th>
                      <th className="p-3">Daily Status</th>
                      <th className="p-3">Payout Status</th>
                      <th className="p-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-medium">
                    {filteredEmployeesOnTerms.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="text-center py-12 text-slate-400 italic bg-slate-50/50">
                          No workers matched search criteria or attendance filters.
                        </td>
                      </tr>
                    ) : (
                      filteredEmployeesOnTerms.map(emp => (
                        <tr 
                          key={emp.id} 
                          onClick={() => setSelectedEmpId(emp.id)}
                          className={`hover:bg-slate-50/80 cursor-pointer transition ${
                            selectedEmpId === emp.id ? 'bg-rose-50/30' : ''
                          }`}
                        >
                          <td className="p-3 font-mono font-bold text-slate-400">{emp.id}</td>
                          <td className="p-3">
                            <span className="text-[#082458] font-extrabold block">{emp.name}</span>
                            <span className="text-[10px] text-slate-400">{emp.role}</span>
                          </td>
                          <td className="p-3 text-slate-700">
                            <strong className="block">{emp.department}</strong>
                            {(() => {
                              const grd = resolveGradeForEmployee(emp, salaryGrades);
                              return grd ? (
                                <span className="inline-block mt-0.5 px-1.5 py-0.5 rounded bg-[#eef4fb] text-[#0b74f0] font-mono font-black text-[9px]">
                                  {grd.code} • {grd.name}
                                </span>
                              ) : null;
                            })()}
                          </td>
                          <td className="p-3">
                            <select
                              value={emp.attendance}
                              onChange={(e) => handleMarkAttendanceDirect(emp.id, e.target.value as any)}
                              className={`p-1 text-[10px] font-bold rounded-md bg-white border ${
                                emp.attendance === 'Present' ? 'text-emerald-700 border-emerald-200' :
                                emp.attendance === 'On Leave' ? 'text-amber-700 border-amber-200' : 'text-rose-700 border-rose-200'
                              }`}
                            >
                              <option value="Present">Present</option>
                              <option value="Absent">Absent</option>
                              <option value="On Leave">On Leave</option>
                            </select>
                          </td>
                          <td className="p-3">
                            <span className={`inline-block px-2 py-0.5 rounded text-[9px] font-black uppercase tracking-wider ${
                              emp.paidStatus === 'Paid' ? 'bg-emerald-50 text-emerald-600 border border-emerald-150' : 'bg-amber-50 text-amber-600 border border-amber-150 animate-pulse'
                            }`}>
                              {emp.paidStatus}
                            </span>
                          </td>
                          <td className="p-3 text-right" onClick={(e) => e.stopPropagation()}>
                            <div className="flex items-center justify-end gap-1">
                              <button 
                                onClick={() => { setSelectedEmpId(emp.id); setIsPayslipOpen(true); }}
                                className="p-1.5 bg-[#eef4fb] text-[#0b74f0] rounded-lg border border-[#0b74f0]/25 hover:bg-[#dceafb] hover:text-[#082458]"
                                title="View & Print Payslip"
                              >
                                <Printer className="w-3.5 h-3.5" />
                              </button>
                              <button 
                                onClick={() => { setSelectedEmpId(emp.id); setIsEditEmpOpen(true); }}
                                className="p-1.5 bg-slate-50 text-slate-600 rounded-lg border border-slate-200 hover:bg-slate-100 hover:text-[#082458]"
                                title="Edit employee baseline parameters"
                              >
                                <Edit2 className="w-3.5 h-3.5" />
                              </button>
                              <button 
                                onClick={() => handleDeleteEmployeeSecure(emp.id, emp.name)}
                                className="p-1.5 bg-rose-50 text-rose-600 rounded-lg border border-rose-100 hover:bg-rose-100"
                                title="Delete/Offboard employee"
                              >
                                <Trash className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            <p className="text-[10px] text-slate-400 mt-2 italic font-medium">
              * Click any row to focus profile details, appraisals, customized leave trackers, and printable slips on the right panel.
            </p>
          </div>

          {/* Detailed Profile drawer: cols span 4 */}
          <div className="lg:col-span-4 bg-white p-4 rounded-2xl border border-slate-200 shadow-xs flex flex-col justify-between">
            {selectedEmp ? (
              <div className="space-y-4">
                
                {/* Header card info */}
                <div className="text-center pb-4 border-b border-slate-100">
                  <div className="w-14 h-14 bg-rose-500 text-white rounded-full mx-auto flex items-center justify-center font-black text-lg shadow-sm border border-rose-600/30 mb-2">
                    {selectedEmp.name.split(' ').map(n=>n[0]).join('')}
                  </div>
                  <h3 className="font-extrabold text-[#082458] text-sm">{selectedEmp.name}</h3>
                  <span className="text-[10px] text-slate-400 font-bold block uppercase tracking-wider">{selectedEmp.role}</span>
                  <div className="mt-2 flex flex-wrap justify-center gap-1.5">
                    <span className="px-2 py-0.5 bg-slate-100 text-slate-600 rounded text-[9.5px] font-black">{selectedEmp.department}</span>
                    {selectedEmpGrade && (
                      <span className="px-2 py-0.5 bg-[#eef4fb] text-[#0b74f0] rounded text-[9.5px] font-black font-mono">
                        {selectedEmpGrade.code} • {selectedEmpGrade.name}
                      </span>
                    )}
                    <span className={`px-2 py-0.5 rounded text-[9.5px] font-black ${
                      selectedEmp.attendance === 'Present' ? 'bg-emerald-50 text-emerald-600' : 'bg-rose-50 text-rose-500'
                    }`}>
                      {selectedEmp.attendance}
                    </span>
                  </div>
                </div>

                {/* Detailed financial attributes */}
                <div className="space-y-3 text-xs bg-slate-50 p-3.5 rounded-xl">
                  <h4 className="text-[10px] font-extrabold uppercase text-slate-400 tracking-wider">Baseline Compensation Mapping</h4>
                  
                  <div className="flex justify-between">
                    <span className="text-slate-500">Gross Salary (Base)</span>
                    <span className="font-mono text-[#082458] font-extrabold">{formatINR(selectedEmp.salary)}</span>
                  </div>
                  
                  <div className="flex justify-between">
                    <span className="text-slate-500">Reimbursed Allowances</span>
                    <span className="font-mono text-emerald-600 font-extrabold">+{formatINR(selectedEmp.allowance)}</span>
                  </div>

                  <div className="flex justify-between">
                    <span className="text-slate-500">Baseline Deductions</span>
                    <span className="font-mono text-rose-500 font-extrabold">-{formatINR(selectedEmp.deduction)}</span>
                  </div>

                  {(Number(selectedEmp.individualAdjustment) || 0) !== 0 && (
                    <div className="flex justify-between">
                      <span className="text-slate-500">Individual Adjustment</span>
                      <span className={`font-mono font-extrabold ${(Number(selectedEmp.individualAdjustment) || 0) > 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
                        {(Number(selectedEmp.individualAdjustment) || 0) > 0 ? '+' : ''}{formatINR(Number(selectedEmp.individualAdjustment) || 0)}
                      </span>
                    </div>
                  )}

                  <div className="border-t border-slate-200 pt-2 flex justify-between items-center">
                    <span className="font-extrabold text-[#082458]">Net Estimated Pay</span>
                    <span className="font-mono font-black text-rose-600 text-sm">{formatINR(selectBreakdown.calculatedNet)}</span>
                  </div>
                </div>

                {selectedEmpRole && (
                  <div className="bg-[#eef4fb]/70 border border-[#0b74f0]/20 rounded-xl p-3 space-y-2 text-[11px]">
                    <div className="flex items-center justify-between">
                      <span className="text-[9.5px] font-black uppercase tracking-wider text-[#082458]">
                        Role Permissions & Duties
                      </span>
                      <span className="text-[9.5px] font-mono font-bold text-[#0b74f0]">
                        {selectedEmpRole.code}
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-1">
                      {PERMISSION_META.filter((p) => selectedEmpRole.permissions[p.key]).map((p) => (
                        <span
                          key={p.key}
                          className="px-1.5 py-0.5 rounded bg-white border border-[#0b74f0]/20 text-[9px] font-bold text-[#082458]"
                        >
                          {p.shortLabel}
                        </span>
                      ))}
                    </div>
                    {selectedEmpRole.responsibilities.length > 0 && (
                      <ul className="space-y-0.5 text-[10px] text-slate-600 pt-0.5">
                        {selectedEmpRole.responsibilities.slice(0, 2).map((d, idx) => (
                          <li key={idx} className="truncate">• {d}</li>
                        ))}
                      </ul>
                    )}
                  </div>
                )}

                {/* Subsystem quick actions */}
                <div className="space-y-2">
                  <h4 className="text-[10px] font-extrabold uppercase text-slate-400 tracking-wider">SLA Quick Handlers</h4>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      onClick={() => setIsPayslipOpen(true)}
                      className="px-3 py-2 bg-[#041845] hover:bg-[#082458] text-white font-bold text-xs rounded-xl flex items-center justify-center gap-1 shadow-sm text-center"
                    >
                      <FileText className="w-3.5 h-3.5" /> View Payslip
                    </button>
                    <button
                      onClick={() => setIsEditEmpOpen(true)}
                      className="px-3 py-2 border border-slate-205 text-slate-700 bg-slate-50 hover:bg-slate-100 font-bold text-xs rounded-xl flex items-center justify-center gap-1 text-center"
                    >
                      <Sliders className="w-3.5 h-3.5" /> Edit Profile
                    </button>
                  </div>
                </div>

                {/* Key parameters of Leaves & Claims */}
                <div className="space-y-2.5 text-xs">
                  <h4 className="text-[10px] font-extrabold uppercase text-slate-400 tracking-wider">Leave Balances (Allotted 18)</h4>
                  <div className="grid grid-cols-3 gap-2 text-center text-[10px]">
                    <div className="bg-slate-50 p-2 rounded-lg border border-slate-100">
                      <span className="text-slate-400 block font-bold uppercase">Casual</span>
                      <span className="text-xs font-black text-[#082458]">8 / 12 left</span>
                    </div>
                    <div className="bg-slate-50 p-2 rounded-lg border border-slate-100">
                      <span className="text-slate-400 block font-bold uppercase">Sick</span>
                      <span className="text-xs font-black text-[#082458]">5 / 6 left</span>
                    </div>
                    <div className="bg-slate-50 p-2 rounded-lg border border-slate-100">
                      <span className="text-slate-400 block font-bold uppercase">Earned</span>
                      <span className="text-xs font-black text-[#082458]">14 / 15 left</span>
                    </div>
                  </div>
                </div>

              </div>
            ) : (
              <div className="text-center py-20 text-slate-400 italic">No Employee Selected. Recruit or select to analyze.</div>
            )}

            <div className="border-t border-slate-100 pt-3 text-[10.5px] text-slate-400 text-center flex items-center justify-center gap-1 font-semibold block mt-4">
              <Shield className="w-3 h-3 text-rose-500" /> Authorized HR Auditor Profile Access
            </div>
          </div>
        </div>
      )}

      {/* ===================== TAB 1B: DEPARTMENTS & GRADE SALARY STRUCTURE ===================== */}
      {activeTab === 'departments_grades' && (
        <DepartmentGradeManager
          departments={departments}
          grades={salaryGrades}
          employees={employees}
          globalStatutory={globalStatutory}
          onUpdateDepartments={setDepartments}
          onRenameDepartmentAcrossEmployees={handleRenameDepartmentAcrossEmployees}
          onUpdateGrades={setSalaryGrades}
          onApplyGradeToEmployees={handleApplyGradeToEmployees}
          onToast={triggerToast}
        />
      )}

      {/* ===================== TAB 1C: SALARY ALLOCATION & ROLE MANAGEMENT ===================== */}
      {activeTab === 'allocation_roles' && (
        <SalaryAllocationRolePanel
          employees={employees}
          departments={departments}
          grades={salaryGrades}
          roles={departmentRoles}
          globalStatutory={globalStatutory}
          isClientPortal={isScopedClient}
          onUpdateEmployee={onUpdateEmployee}
          onUpdateRoles={setDepartmentRoles}
          onOpenDeptGradeTab={() => setActiveTab('departments_grades')}
          onToast={triggerToast}
        />
      )}

      {/* ===================== TAB 2: LEAVES & ATTENDANCE TRACKING ===================== */}
      {activeTab === 'attendance_leaves' && (
        <div className="space-y-6">
          
          <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-3 bg-white p-4 rounded-xl border border-slate-100">
            <div>
              <h3 className="text-sm font-black text-[#082458] uppercase">Attendance & Leave Tracking Dashboard</h3>
              <p className="text-xs text-slate-400">Audit employee absence parameters, approve customized leave policies, and review active requests.</p>
            </div>
            
            <button
              onClick={() => setIsLeaveRequestOpen(true)}
              className="px-3.5 py-1.5 bg-rose-600 hover:bg-rose-700 text-white rounded-lg text-xs font-bold flex items-center gap-1 shadow-sm transition"
            >
              <Plus className="w-3.5 h-3.5" /> Log Leave Application
            </button>
          </div>

          {/* Active Leave Requests */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
            <div className="lg:col-span-8 bg-white p-4 rounded-2xl border border-slate-100 shadow-xs">
              <h4 className="text-xs font-black uppercase text-slate-400 tracking-wider mb-3">Incoming Leave Request Pipeline</h4>
              
              <div className="overflow-x-auto rounded-xl border border-slate-200">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-slate-500 font-extrabold uppercase text-[8.5px] border-b border-slate-200">
                    <tr>
                      <th className="p-3">Reference ID</th>
                      <th className="p-3">Applicant Name</th>
                      <th className="p-3">Leave Type</th>
                      <th className="p-3">Period & Duration</th>
                      <th className="p-3">Reason Summary</th>
                      <th className="p-3">Workflow State</th>
                      <th className="p-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-medium">
                    {leaves.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="text-center py-10 text-slate-400 italic">No leaves records tracked. Submit a log above.</td>
                      </tr>
                    ) : (
                      leaves.map(req => (
                        <tr key={req.id} className="hover:bg-slate-50/50">
                          <td className="p-3 font-mono font-bold text-slate-400 text-xxs">{req.id}</td>
                          <td className="p-3 font-bold text-[#041845]">{req.employeeName}</td>
                          <td className="p-3 font-semibold text-slate-500">{req.leaveType}</td>
                          <td className="p-3">
                            <span className="block font-semibold">{req.startDate} to {req.endDate}</span>
                            <span className="text-[10px] text-[8.5px] bg-slate-100 text-slate-600 px-1 py-0.2 rounded font-black">{req.totalDays} Workdays</span>
                          </td>
                          <td className="p-3 text-slate-500 max-w-xxs truncate" title={req.reason}>{req.reason}</td>
                          <td className="p-3">
                            <span className={`inline-block px-1.5 py-0.5 rounded text-[9.5px] font-bold ${
                              req.status === 'Approved' ? 'bg-emerald-50 text-emerald-600 border border-emerald-150' :
                              req.status === 'Rejected' ? 'bg-rose-50 text-rose-600 border border-rose-150' : 'bg-amber-50 text-amber-600 border border-amber-150 animate-pulse'
                            }`}>
                              {req.status}
                            </span>
                          </td>
                          <td className="p-3 text-right">
                            {req.status === 'Pending' ? (
                              <div className="flex gap-1 justify-end">
                                <button
                                  onClick={() => handleUpdateLeaveStatus(req.id, 'Approved')}
                                  className="p-1 px-2 text-[10px] font-bold bg-emerald-50 text-emerald-600 border border-emerald-150 rounded hover:bg-emerald-100 transition"
                                >
                                  Approve
                                </button>
                                <button
                                  onClick={() => handleUpdateLeaveStatus(req.id, 'Rejected')}
                                  className="p-1 px-2 text-[10px] font-bold bg-rose-50 text-rose-600 border border-rose-150 rounded hover:bg-rose-100 transition"
                                >
                                  Reject
                                </button>
                              </div>
                            ) : (
                              <span className="text-[10px] text-slate-400 font-bold">Closed</span>
                            )}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Leave Policy Balances card info */}
            <div className="lg:col-span-4 bg-[#0f172a] text-white p-5 rounded-2xl border border-[#1e3a8a]/50 shadow-xs space-y-4">
              <h4 className="text-[10.5px] font-extrabold text-slate-400 uppercase tracking-widest flex items-center gap-1">
                <Bookmark className="w-3.5 h-3.5 text-rose-500" /> Active Roster Leave Balance Rules
              </h4>

              <p className="text-[11px] text-slate-300 italic">
                Standard institutional leave policies automatically allocated to active employees during financial appraisal cycles.
              </p>

              <div className="space-y-3 pt-2 text-xs">
                <div>
                  <div className="flex justify-between mb-1">
                    <span>Casual Leave (CL) Allowance</span>
                    <span className="font-bold text-rose-400">12 Days / Year</span>
                  </div>
                  <div className="w-full bg-[#082458] h-1.5 rounded-full overflow-hidden">
                    <div className="bg-rose-500 h-full w-[70%]"></div>
                  </div>
                </div>

                <div>
                  <div className="flex justify-between mb-1">
                    <span>Sick Leave (SL) Allocation</span>
                    <span className="font-bold text-amber-400">6 Days / Year</span>
                  </div>
                  <div className="w-full bg-[#082458] h-1.5 rounded-full overflow-hidden">
                    <div className="bg-amber-400 h-full w-[45%]"></div>
                  </div>
                </div>

                <div>
                  <div className="flex justify-between mb-1">
                    <span>Earned/Special Leave (EL)</span>
                    <span className="font-bold text-[#16c2ff]">15 Days / Year</span>
                  </div>
                  <div className="w-full bg-[#082458] h-1.5 rounded-full overflow-hidden">
                    <div className="bg-[#38bdf8] h-full w-[80%]"></div>
                  </div>
                </div>
              </div>

              <div className="bg-[#082458]/50 p-3 rounded-lg border border-[#1e3a8a]/60/60 text-[10px] text-slate-300">
                <span className="font-extrabold block text-slate-200 mb-1">⚠️ Policy Note:</span>
                Unutilized casual leaves do not carry forward into next calendar year. Sick leaves require signed doctor's diagnostics for approvals.
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ===================== TAB 2B: BIOMETRIC SYNC (ZKTECO) ===================== */}
      {activeTab === 'biometric_sync' && (
        <BiometricAttendancePanel
          tenantScope={effectiveScope}
          employees={employees}
          devices={zkDevices}
          punches={zkPunches}
          mappings={zkMappings}
          rules={zkRules}
          adjustments={zkAdjustments}
          dailyRecords={dailyAttendanceRecords}
          selectedYear={bioYear}
          selectedMonthIdx={bioMonthIdx}
          onChangePeriod={(y, m) => {
            setBioYear(y);
            setBioMonthIdx(m);
          }}
          onUpdateDevices={setZkDevices}
          onAddPunches={handleAddZKPunches}
          onClearMonthPunches={handleClearMonthPunches}
          onUpdateMappings={setZkMappings}
          onUpdateRules={setZkRules}
          onUpdateAdjustments={setZkAdjustments}
          onSyncFromServer={() => syncZKFromServer(false)}
          isSyncing={isSyncingZK}
          onToast={triggerToast}
        />
      )}

      {/* ===================== TAB 3: SALARY BREAKDOWN & PAYROLL ===================== */}
      {activeTab === 'payroll_calc' && (
        <div className="space-y-6">
          
          <div className="bg-white p-4 rounded-xl border border-slate-100 flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4">
            <div>
              <h3 className="text-sm font-black text-[#082458] uppercase">Monthly Payroll Processing Command</h3>
              <p className="text-xs text-slate-400">
                Auto-calculated from ZKTeco attendance logs, working days, late arrivals, overtime, leaves, salary adjustments, and PF/ESI/TDS taxes.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                value={bioMonthIdx}
                onChange={(e) => setBioMonthIdx(Number(e.target.value))}
                className="bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs font-bold text-[#082458]"
              >
                {MONTHS_LIST.map((m, idx) => (
                  <option key={m} value={idx}>{m}</option>
                ))}
              </select>
              <select
                value={bioYear}
                onChange={(e) => setBioYear(Number(e.target.value))}
                className="bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs font-bold text-[#082458]"
              >
                {[2024, 2025, 2026, 2027, 2028].map((y) => (
                  <option key={y} value={y}>{y}</option>
                ))}
              </select>
              <button
                onClick={() => syncZKFromServer(false)}
                disabled={isSyncingZK}
                className="px-3 py-1.5 bg-[#eef4fb] hover:bg-[#dce8f8] text-[#082458] border border-[#0b74f0]/20 rounded-lg text-xs font-bold flex items-center gap-1.5 transition cursor-pointer disabled:opacity-60"
              >
                <RefreshCw className={`w-3.5 h-3.5 text-[#0b74f0] ${isSyncingZK ? 'animate-spin' : ''}`} />
                Sync ZKTeco
              </button>
              <button
                onClick={() => exportMonthlyPayrollCsv(monthlyPayrollReports, MONTHS_LIST[bioMonthIdx], bioYear)}
                disabled={monthlyPayrollReports.length === 0}
                className="px-3 py-1.5 bg-[#041845] hover:bg-[#082458] text-white rounded-lg text-xs font-bold flex items-center gap-1.5 transition cursor-pointer disabled:opacity-50"
              >
                <Download className="w-3.5 h-3.5" /> Export Report (CSV)
              </button>
              <button
                onClick={handleProcessPayrollLedger}
                className="px-4 py-1.5 bg-rose-600 hover:bg-rose-700 text-white rounded-lg text-xs font-bold flex items-center gap-1.5 shadow-sm transition cursor-pointer"
              >
                <Coins className="w-4 h-4" /> Bulk Disburse ({unpaidCount})
              </button>
            </div>
          </div>

          {/* Monthly Biometric Payroll Summary Strip */}
          <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
            <div className="bg-white p-3.5 rounded-xl border border-slate-100 shadow-xxs">
              <span className="text-[9.5px] font-black uppercase text-slate-400 block">Overtime Payable</span>
              <span className="text-base font-black font-mono text-emerald-600">
                +{formatINR(monthlyPayrollReports.reduce((s, r) => s + r.overtimePay, 0))}
              </span>
              <span className="text-[9.5px] text-slate-400 block">
                {monthlyPayrollReports.reduce((s, r) => s + r.totalOvertimeHours, 0).toFixed(1)} total OT hrs
              </span>
            </div>
            <div className="bg-white p-3.5 rounded-xl border border-slate-100 shadow-xxs">
              <span className="text-[9.5px] font-black uppercase text-slate-400 block">Absence / Leave Ded.</span>
              <span className="text-base font-black font-mono text-rose-600">
                -{formatINR(monthlyPayrollReports.reduce((s, r) => s + r.absenceDeduction + r.unpaidLeaveDeduction, 0))}
              </span>
              <span className="text-[9.5px] text-slate-400 block">
                {monthlyPayrollReports.reduce((s, r) => s + r.absentDays + r.unpaidLeaveDays, 0)} absent/LWP days
              </span>
            </div>
            <div className="bg-white p-3.5 rounded-xl border border-slate-100 shadow-xxs">
              <span className="text-[9.5px] font-black uppercase text-slate-400 block">Late Arrival Ded.</span>
              <span className="text-base font-black font-mono text-amber-600">
                -{formatINR(monthlyPayrollReports.reduce((s, r) => s + r.lateDeduction, 0))}
              </span>
              <span className="text-[9.5px] text-slate-400 block">
                {monthlyPayrollReports.reduce((s, r) => s + r.lateDays, 0)} late check-ins
              </span>
            </div>
            <div className="bg-white p-3.5 rounded-xl border border-slate-100 shadow-xxs">
              <span className="text-[9.5px] font-black uppercase text-slate-400 block">Salary Adjustments</span>
              <span className={`text-base font-black font-mono ${monthlyPayrollReports.reduce((s, r) => s + r.salaryAdjustment, 0) >= 0 ? 'text-[#0b74f0]' : 'text-rose-600'}`}>
                {monthlyPayrollReports.reduce((s, r) => s + r.salaryAdjustment, 0) >= 0 ? '+' : ''}
                {formatINR(monthlyPayrollReports.reduce((s, r) => s + r.salaryAdjustment, 0))}
              </span>
              <span className="text-[9.5px] text-slate-400 block">Bonuses / recoveries</span>
            </div>
            <div className="bg-[#041845] p-3.5 rounded-xl text-white shadow-xxs">
              <span className="text-[9.5px] font-black uppercase text-[#16c2ff] block">Total Net Payable</span>
              <span className="text-base font-black font-mono text-emerald-400">
                {formatINR(totalRosterRevenue)}
              </span>
              <span className="text-[9.5px] text-slate-300 block">
                {MONTHS_LIST[bioMonthIdx]} {bioYear}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
            
            {/* PF, ESI & Tax Rules Slider Config Box */}
            <div className="xl:col-span-3 bg-white p-4 rounded-2xl border border-slate-200 shadow-xs space-y-4">
              <div className="flex items-center gap-2 pb-2 border-b border-slate-100">
                <Sliders className="w-4 h-4 text-rose-500" />
                <h4 className="text-xs font-black uppercase text-[#082458] tracking-wider">PF, ESI & Tax Config</h4>
              </div>

              <label className="flex items-start gap-2 p-2.5 rounded-xl bg-[#eef4fb] border border-[#0b74f0]/20 cursor-pointer">
                <input
                  type="checkbox"
                  checked={applyBiometricPayroll}
                  onChange={(e) => setApplyBiometricPayroll(e.target.checked)}
                  className="mt-0.5 accent-[#0b74f0]"
                />
                <span className="text-[10.5px] font-bold text-[#082458] leading-snug">
                  Apply Biometric Attendance & Leave Adjustments
                  <span className="block text-[9.5px] font-medium text-slate-500 mt-0.5">
                    Includes OT pay, absence, late, unpaid leave deductions & monthly adjustments.
                  </span>
                </span>
              </label>

              <div className="space-y-3.5 text-xs text-slate-600">
                {/* EPF Rule Slider */}
                <div>
                  <div className="flex justify-between mb-1 font-bold">
                    <span>EPF (on Basic 50%)</span>
                    <span className="text-rose-600 font-mono">{epfRate}%</span>
                  </div>
                  <input 
                    type="range" min={6} max={18} step={0.5}
                    value={epfRate}
                    onChange={(e) => setEpfRate(Number(e.target.value))}
                    className="w-full accent-rose-600"
                  />
                </div>

                {/* ESI Rule Slider */}
                <div>
                  <div className="flex justify-between mb-1 font-bold">
                    <span>ESI (on Gross)</span>
                    <span className="text-rose-600 font-mono">{esiRate}%</span>
                  </div>
                  <input 
                    type="range" min={0.25} max={3.0} step={0.05}
                    value={esiRate}
                    onChange={(e) => setEsiRate(Number(e.target.value))}
                    className="w-full accent-rose-600"
                  />
                </div>

                {/* TDS Rule Slider */}
                <div>
                  <div className="flex justify-between mb-1 font-bold">
                    <span>TDS Tax Baseline</span>
                    <span className="text-rose-600 font-mono">{tdsRate}%</span>
                  </div>
                  <input 
                    type="range" min={0} max={30} step={1}
                    value={tdsRate}
                    onChange={(e) => setTdsRate(Number(e.target.value))}
                    className="w-full accent-rose-600"
                  />
                </div>

                {/* Profession Tax fixed */}
                <div>
                  <div className="flex justify-between mb-1 font-bold">
                    <span>Professional Tax (PT)</span>
                    <span className="text-[#082458] font-mono">₹ {profTax}</span>
                  </div>
                  <input 
                    type="number" 
                    value={profTax}
                    onChange={(e) => setProfTax(Number(e.target.value))}
                    className="w-full text-xs p-1.5 border border-slate-205 rounded-lg bg-slate-50"
                  />
                </div>
              </div>

              {currentMonthPunchCount === 0 && (
                <div className="bg-amber-50 text-amber-800 p-3 rounded-lg text-[10px] leading-relaxed border border-amber-100 space-y-1.5">
                  <div className="flex items-start gap-1.5">
                    <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                    <span>
                      No ZKTeco punches synced for {MONTHS_LIST[bioMonthIdx]} {bioYear} yet. Absence deductions remain paused until punches are synced.
                    </span>
                  </div>
                  <button
                    onClick={() => setActiveTab('biometric_sync')}
                    className="text-[#0b74f0] font-bold underline cursor-pointer"
                  >
                    Open Biometric Sync (ZKTeco) →
                  </button>
                </div>
              )}
            </div>

            {/* Calculations and Breakdown Table wrapper */}
            <div className="xl:col-span-9 bg-white p-4 rounded-2xl border border-slate-100 shadow-xs space-y-4">
              <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2">
                <div>
                  <h4 className="text-xs font-black uppercase text-[#082458] tracking-wider">
                    Salary Computation Ledger — {MONTHS_LIST[bioMonthIdx]} {bioYear}
                  </h4>
                  <span className="text-[10px] text-slate-400">
                    Displaying {filteredEmployeesOnTerms.length} of {employees.length} employees ({departmentFilter === 'All' ? 'All Departments' : departmentFilter})
                  </span>
                </div>
                <div className="relative w-full sm:w-52">
                  <Search className="absolute left-2.5 top-2.5 w-3 h-3 text-slate-400" />
                  <input
                    type="text"
                    placeholder="Search employee or role..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="text-xs p-1.5 pl-7 bg-slate-50 border border-slate-205 rounded-lg w-full focus:bg-white"
                  />
                </div>
              </div>
              
              <div className="overflow-x-auto rounded-xl border border-slate-200">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-slate-500 font-extrabold uppercase text-[8.5px] border-b border-slate-200">
                    <tr>
                      <th className="p-2.5">Employee / PIN</th>
                      <th className="p-2.5">Attendance (W/P/L/HD/A)</th>
                      <th className="p-2.5">Gross Base</th>
                      <th className="p-2.5">OT Pay (+)</th>
                      <th className="p-2.5">Attend. Ded. (-)</th>
                      <th className="p-2.5">Adj. (±)</th>
                      <th className="p-2.5">PF/ESI/TDS/PT</th>
                      <th className="p-2.5 font-semibold text-[#082458] text-right">Net Payable</th>
                      <th className="p-2.5 text-center">Status</th>
                      <th className="p-2.5 text-right">Payslip</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-medium">
                    {filteredEmployeesOnTerms.map(emp => {
                      const rep = reportByEmpId.get(emp.id);
                      const fallback = calculateBreakdown(emp.salary, emp.allowance);
                      const netPay = rep ? rep.netPayable : fallback.calculatedNet;
                      const statDed = rep ? rep.statutoryDeductions : fallback.totalDeductions;
                      const attendDed = rep ? rep.attendanceDeductions : 0;
                      const otPay = rep ? rep.overtimePay : 0;
                      const adj = rep ? rep.salaryAdjustment : 0;
                      return (
                        <tr key={emp.id} className="hover:bg-slate-50/50">
                          <td className="p-2.5">
                            <span className="font-extrabold text-[#082458] block">{emp.name}</span>
                            <span className="text-[9.5px] text-slate-400 font-mono block">
                              {emp.id}{rep?.biometricUserId ? ` • PIN ${rep.biometricUserId}` : ''}
                            </span>
                            {rep?.gradeCode && (
                              <span className="inline-block mt-0.5 px-1.5 py-0.2 rounded bg-[#eef4fb] text-[#0b74f0] font-mono font-bold text-[8.5px]">
                                {rep.gradeCode} • {rep.gradeName}
                              </span>
                            )}
                          </td>
                          <td className="p-2.5">
                            {rep ? (
                              <div className="space-y-0.5">
                                <div className="flex flex-wrap gap-1 text-[9px] font-bold font-mono">
                                  <span className="px-1 py-0.5 rounded bg-slate-100 text-slate-600">W:{rep.workingDays}</span>
                                  <span className="px-1 py-0.5 rounded bg-emerald-50 text-emerald-700">P:{rep.presentDays}</span>
                                  <span className="px-1 py-0.5 rounded bg-amber-50 text-amber-700">L:{rep.lateDays}</span>
                                  {rep.halfDays > 0 && (
                                    <span className="px-1 py-0.5 rounded bg-orange-50 text-orange-700">HD:{rep.halfDays}</span>
                                  )}
                                  <span className="px-1 py-0.5 rounded bg-rose-50 text-rose-700">A:{rep.absentDays}</span>
                                </div>
                                {(rep.paidLeaveDays > 0 || rep.unpaidLeaveDays > 0 || rep.totalOvertimeHours > 0) && (
                                  <span className="text-[9px] text-slate-400 block">
                                    Lv: {rep.paidLeaveDays}P/{rep.unpaidLeaveDays}U • OT: {rep.totalOvertimeHours.toFixed(1)}h
                                  </span>
                                )}
                              </div>
                            ) : (
                              <span className="text-[10px] text-slate-400">—</span>
                            )}
                          </td>
                          <td className="p-2.5 font-mono text-slate-600 font-semibold">
                            {formatINR(emp.salary)}
                            {emp.allowance > 0 && (
                              <span className="block text-[9px] text-emerald-600">+{formatINR(emp.allowance)} alw</span>
                            )}
                          </td>
                          <td className="p-2.5 font-mono text-emerald-600 font-semibold">
                            {otPay > 0 ? `+${formatINR(otPay)}` : '—'}
                          </td>
                          <td className="p-2.5 font-mono text-rose-600">
                            {attendDed > 0 ? `-${formatINR(attendDed)}` : '—'}
                            {rep && (rep.absenceDeduction > 0 || rep.unpaidLeaveDeduction > 0 || rep.lateDeduction > 0) && (
                              <span className="block text-[8.5px] text-slate-400">
                                {rep.absenceDeduction > 0 ? `A:${Math.round(rep.absenceDeduction)} ` : ''}
                                {rep.unpaidLeaveDeduction > 0 ? `U:${Math.round(rep.unpaidLeaveDeduction)} ` : ''}
                                {rep.lateDeduction > 0 ? `L:${Math.round(rep.lateDeduction)}` : ''}
                              </span>
                            )}
                          </td>
                          <td className={`p-2.5 font-mono font-semibold ${adj > 0 ? 'text-[#0b74f0]' : adj < 0 ? 'text-rose-500' : 'text-slate-400'}`}>
                            {adj !== 0 ? `${adj > 0 ? '+' : ''}${formatINR(adj)}` : '—'}
                          </td>
                          <td className="p-2.5 text-rose-500 font-mono">
                            -{formatINR(statDed)}
                          </td>
                          <td className="p-2.5 font-mono font-black text-emerald-600 text-right">
                            {formatINR(netPay)}
                          </td>
                          <td className="p-2.5 text-center">
                            <span className={`inline-block px-1.5 py-0.5 rounded text-[8.5px] font-black uppercase tracking-wider ${
                              emp.paidStatus === 'Paid' ? 'bg-emerald-50 text-emerald-600' : 'bg-rose-50 text-rose-600'
                            }`}>
                              {emp.paidStatus}
                            </span>
                          </td>
                          <td className="p-2.5 text-right" onClick={(e) => e.stopPropagation()}>
                            <button
                              onClick={() => {
                                setSelectedEmpId(emp.id);
                                setIsPayslipOpen(true);
                              }}
                              className="px-2.5 py-1 bg-[#041845] hover:bg-[#082458] text-white rounded-lg text-[10.5px] font-bold inline-flex items-center gap-1 shadow-sm transition cursor-pointer"
                              title="Print Statement"
                            >
                              <Printer className="w-3.5 h-3.5" />
                              <span>Print</span>
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                    {filteredEmployeesOnTerms.length === 0 && (
                      <tr>
                        <td colSpan={10} className="p-6 text-center text-slate-400 text-xs">
                          No employees match the current filter.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>

          </div>

          {/* Historical Run Audit Trail log */}
          <div className="bg-white p-4 rounded-xl border border-slate-100 shadow-xs">
            <h4 className="text-xs font-black uppercase text-slate-400 tracking-wider mb-2.5">Historical Executed Payroll Runs</h4>
            <div className="overflow-x-auto rounded-lg border border-slate-200">
              <table className="w-full text-left text-xs bg-white">
                <thead className="bg-slate-50 text-slate-500 font-extrabold uppercase text-[8px] tracking-wide border-b border-slate-200">
                  <tr>
                    <th className="p-2.5">Run Reference</th>
                    <th className="p-2.5">Billing Period</th>
                    <th className="p-2.5">Release Date</th>
                    <th className="p-2.5">Total Paid Sum</th>
                    <th className="p-2.5">Staff Headcount</th>
                    <th className="p-2.5">Distribution Mode</th>
                    <th className="p-2.5">Reconciliation Officer</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-medium">
                  {payrollHistory.map(hist => (
                    <tr key={hist.id} className="hover:bg-slate-50/50">
                      <td className="p-2.5 font-mono text-[#082458] font-bold">{hist.id}</td>
                      <td className="p-2.5 font-extrabold text-[#082458]">{hist.monthYear}</td>
                      <td className="p-2.5 text-slate-500">{hist.disbursedDate}</td>
                      <td className="p-2.5 text-emerald-600 font-mono font-bold">{formatINR(hist.totalAmountPaid)}</td>
                      <td className="p-2.5">{hist.employeesCount} Employees</td>
                      <td className="p-2.5 font-semibold text-[#0b74f0] text-xxs">{hist.payoutMethod}</td>
                      <td className="p-2.5 text-slate-400">{hist.reconciledBy}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

        </div>
      )}

      {/* ===================== TAB 4: EXPENSES MANAGEMENT ===================== */}
      {activeTab === 'expenses' && (
        <div className="space-y-6">
          
          <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-3 bg-white p-4 rounded-xl border border-slate-100">
            <div>
              <h3 className="text-sm font-black text-[#082458] uppercase">Expense Claims & Reimbursement Control</h3>
              <p className="text-xs text-slate-400">Verify client hospitality vouchers, field travel logs, and issue payouts immediately.</p>
            </div>

            <button
              onClick={() => setIsExpenseClaimOpen(true)}
              className="px-3.5 py-1.5 bg-rose-600 hover:bg-rose-700 text-white rounded-lg text-xs font-bold flex items-center gap-1 shadow-sm transition"
            >
              <Plus className="w-3.5 h-3.5" /> Submit Expense Claim
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
            
            {/* Expense spreadsheet logs list */}
            <div className="lg:col-span-8 bg-white p-4 rounded-2xl border border-slate-100 shadow-xs">
              <h4 className="text-xs font-black uppercase text-slate-400 tracking-wider mb-3">Claims spreadsheet</h4>
              <div className="overflow-x-auto rounded-xl border border-slate-200">
                <table className="w-full text-left text-xs bg-white">
                  <thead className="bg-slate-50 text-slate-500 font-extrabold uppercase text-[8.5px] border-b border-slate-200">
                    <tr>
                      <th className="p-3">Reference ID</th>
                      <th className="p-3">Claimant Name</th>
                      <th className="p-3">Title Description</th>
                      <th className="p-3">Category</th>
                      <th className="p-3">Amount</th>
                      <th className="p-3">Claim Date</th>
                      <th className="p-3">State</th>
                      <th className="p-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-medium">
                    {expenses.length === 0 ? (
                      <tr>
                        <td colSpan={8} className="text-center py-10 italic text-slate-400">No active expense reports tracked.</td>
                      </tr>
                    ) : (
                      expenses.map(claim => (
                        <tr key={claim.id} className="hover:bg-slate-50/50">
                          <td className="p-3 font-mono font-bold text-slate-400 text-xxs">{claim.id}</td>
                          <td className="p-3 font-bold text-[#041845]">{claim.employeeName}</td>
                          <td className="p-3">
                            <span className="block font-bold text-[#082458]">{claim.title}</span>
                            <span className="text-[10px] text-slate-400 max-w-xxs block truncate" title={claim.notes}>{claim.notes}</span>
                          </td>
                          <td className="p-3">
                            <span className="px-2 py-0.5 bg-slate-100 text-slate-600 rounded text-[9.5px] font-black uppercase">{claim.category}</span>
                          </td>
                          <td className="p-3 font-mono font-bold text-[#082458]">{formatINR(claim.amount)}</td>
                          <td className="p-3 text-slate-500 font-medium">{claim.claimDate}</td>
                          <td className="p-3">
                            <span className={`inline-block px-1.5 py-0.5 rounded text-[9.5px] font-extrabold ${
                              claim.status === 'Approved' ? 'bg-emerald-50 text-emerald-600 border border-emerald-150' :
                              claim.status === 'Rejected' ? 'bg-rose-50 text-rose-600 border border-rose-150' : 'bg-amber-50 text-amber-600 border border-amber-150 animate-pulse'
                            }`}>
                              {claim.status}
                            </span>
                          </td>
                          <td className="p-3 text-right">
                            {claim.status === 'Pending' ? (
                              <div className="flex gap-1 justify-end">
                                <button
                                  onClick={() => handleUpdateExpenseStatus(claim.id, 'Approved')}
                                  className="p-1 px-1.5 text-[10px] font-bold bg-emerald-50 text-emerald-600 border border-emerald-150 rounded hover:bg-emerald-100"
                                  title="Approve immediately (Increments current-period allowance)"
                                >
                                  Approve
                                </button>
                                <button
                                  onClick={() => handleUpdateExpenseStatus(claim.id, 'Rejected')}
                                  className="p-1 px-1.5 text-[10px] font-bold bg-rose-50 text-rose-600 border border-rose-150 rounded hover:bg-rose-100"
                                >
                                  Reject
                                </button>
                              </div>
                            ) : (
                              <span className="text-[10px] text-slate-400 font-bold">Processed</span>
                            )}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Claims Audit statistics */}
            <div className="lg:col-span-4 bg-slate-50 p-4 rounded-2xl border border-slate-200 space-y-4 font-sans text-[#082458] flex flex-col justify-between">
              <div className="space-y-3.5">
                <h4 className="text-[10px] font-black uppercase text-slate-400 tracking-wider">Expense Audit Policy Guidelines</h4>
                <p className="text-[11px] text-slate-500 leading-relaxed">
                  Employees must provide digital/scanned vouchers for any claims above ₹500. Travel allowances are reimbursed at ₹12/km for vehicles standard rate.
                </p>

                <div className="border-t border-slate-200 pt-3 space-y-2 text-xs">
                  <div className="flex justify-between font-bold">
                    <span>Approved in June</span>
                    <span className="text-emerald-600 font-mono">{formatINR(expenses.filter(e => e.status === 'Approved').reduce((acc, c) => acc + c.amount, 0))}</span>
                  </div>
                  <div className="flex justify-between font-medium">
                    <span>Pending Processing</span>
                    <span className="text-amber-600 font-mono">{formatINR(expenses.filter(e => e.status === 'Pending').reduce((acc, c) => acc + c.amount, 0))}</span>
                  </div>
                  <div className="flex justify-between font-medium text-slate-400">
                    <span>Rejected/Omitted Claims</span>
                    <span className="font-mono">{formatINR(expenses.filter(e => e.status === 'Rejected').reduce((acc, c) => acc + c.amount, 0))}</span>
                  </div>
                </div>
              </div>

              <div className="bg-white p-3.5 rounded-xl border border-slate-200 mt-4 text-[10px] text-slate-400">
                <span className="font-bold text-slate-600 block mb-1">💡 Interactive Feature:</span>
                Approving a claim will instantly increment that employee's allowance and update their month-to-date estimated payments!
              </div>
            </div>

          </div>

        </div>
      )}

      {/* ===================== TAB 5: APPRAISALS & PERFORMANCE ===================== */}
      {activeTab === 'performance' && (
        <div className="space-y-6">
          
          <div className="bg-white p-4 rounded-xl border border-slate-100 flex flex-col md:flex-row justify-between items-start md:items-center gap-3">
            <div>
              <h3 className="text-sm font-black text-[#082458] uppercase">Appraisals & Performance Evaluator</h3>
              <p className="text-xs text-slate-400">Record evaluations, adjust operational KRA ratings, and align company goals.</p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
            
            {/* Left panel: Selected Employee overview */}
            <div className="lg:col-span-5 bg-white p-4 rounded-2xl border border-slate-200 shadow-xs space-y-4">
              <div className="flex items-center gap-2 pb-2 border-b border-slate-100">
                <Award className="w-4 h-4 text-rose-500" />
                <h4 className="text-xs font-black uppercase text-[#082458] tracking-wider">Focus Performance appraisal</h4>
              </div>

              {/* Workforce Employee Selector */}
              <div className="space-y-1">
                <label className="block text-[10px] font-extrabold text-slate-500 uppercase tracking-wider">Select Employee from Workforce ({employees.length} Total)</label>
                <select
                  value={selectedEmpId}
                  onChange={(e) => setSelectedEmpId(e.target.value)}
                  className="w-full text-xs p-2 bg-slate-50 border border-slate-205 rounded-xl font-bold text-[#082458] focus:bg-white"
                >
                  {employees.map(emp => (
                    <option key={emp.id} value={emp.id}>
                      {emp.name} ({emp.id}) — {emp.role} [{emp.department}]
                    </option>
                  ))}
                </select>
              </div>

              {selectedEmp ? (
                <div className="space-y-4 text-xs">
                  <div className="flex items-center gap-3 bg-slate-50 p-3 rounded-xl border border-slate-100">
                    <div className="w-10 h-10 rounded-full bg-[#041845] text-white font-bold flex items-center justify-center">
                      {selectedEmp.name.slice(0, 2).toUpperCase()}
                    </div>
                    <div>
                      <span className="font-extrabold text-[#082458] block">{selectedEmp.name}</span>
                      <span className="text-[10px] text-slate-400 font-bold block bg-white px-2 py-0.5 rounded border border-slate-200 mt-0.5">{selectedEmp.role}</span>
                    </div>
                  </div>

                  {/* Rating selection input */}
                  <div>
                    <label className="block text-[10px] font-extrabold text-slate-400 uppercase tracking-widest mb-1">Overall Appraisal Rating (1-5)</label>
                    <div className="flex items-center gap-1.5">
                      {[1, 2, 3, 4, 5].map(star => (
                        <button
                          key={star}
                          onClick={() => setManagerRating(star)}
                          className="p-1 transition focus:outline-none"
                        >
                          <span className={`text-xl ${star <= managerRating ? 'text-amber-500 font-bold' : 'text-slate-200'}`}>★</span>
                        </button>
                      ))}
                      <span className="text-[10.5px] font-extrabold text-slate-500 ml-2">Rating: {managerRating}.0 Stars</span>
                    </div>
                  </div>

                  {/* Feedback text */}
                  <div>
                    <label className="block text-[10px] font-extrabold text-slate-400 uppercase tracking-widest mb-1">HR Manager Evaluation Comments</label>
                    <textarea
                      rows={3}
                      className="w-full border border-slate-205 rounded-xl p-2.5 text-xs focus:bg-white bg-slate-50 focus:outline-none focus:ring-1 focus:ring-rose-500"
                      placeholder="e.g. Aman continues to demonstrate fantastic field client mapping. Conversion rates are outstanding..."
                      value={managerReviewText}
                      onChange={(e) => setManagerReviewText(e.target.value)}
                    ></textarea>
                  </div>

                  <button
                    onClick={handleSaveManagerReview}
                    className="w-full py-2 bg-[#031338] text-white font-bold rounded-xl text-center hover:bg-[#082458] transition shadow-sm text-xs"
                  >
                    Lock Manager Evaluation Score
                  </button>

                </div>
              ) : (
                <div className="text-center py-10 italic text-slate-300">Select employee to audit scorecards.</div>
              )}
            </div>

            {/* Right Panel: KRA Performance targets goals list */}
            <div className="lg:col-span-7 bg-white p-4 rounded-2xl border border-slate-100 shadow-xs space-y-4">
              <h4 className="text-xs font-black uppercase text-slate-400 tracking-wider">Key Result Areas (KRAs) & Corporate Target Goals</h4>
              
              <form onSubmit={handleAddKRAPerformanceGoal} className="flex gap-2">
                <input
                  type="text"
                  required
                  placeholder="e.g. Achieve 100% SLA uptime on customer networks..."
                  className="flex-1 text-xs border border-slate-205 rounded-xl p-2 focus:bg-white bg-slate-50"
                  value={newGoalTitle}
                  onChange={(e) => setNewGoalTitle(e.target.value)}
                />
                <button
                  type="submit"
                  className="px-3.5 py-1 text-xs font-bold bg-rose-600 hover:bg-rose-700 text-white rounded-xl shadow-xs shrink-0"
                >
                  Assign Goal
                </button>
              </form>

              {/* List of active appraisals goals */}
              <div className="space-y-2 text-xs">
                <div className="p-3 bg-[#eef4fb]/50 border border-[#0b74f0]/25 rounded-xl flex items-center justify-between">
                  <div>
                    <span className="font-extrabold text-[#082458] block">Goal #1: Close &gt; ₹1.5L in field contracts</span>
                    <span className="text-[9.5px] text-slate-400 font-bold block mt-0.5">Applies to: Sales & Growth • Weight: 40%</span>
                  </div>
                  <span className="bg-[#dceafb] text-[#0b74f0] font-bold px-2 py-0.5 rounded text-[9px] uppercase">Active</span>
                </div>

                <div className="p-3 bg-emerald-50/50 border border-emerald-100 rounded-xl flex items-center justify-between">
                  <div>
                    <span className="font-extrabold text-[#082458] block">Goal #2: Maintain customer diagnostics score &gt; 4.5/5</span>
                    <span className="text-[9.5px] text-slate-400 font-bold block mt-0.5">Applies to: Tech Engineers & Delivery • Weight: 30%</span>
                  </div>
                  <span className="bg-emerald-100 text-emerald-700 font-bold px-2 py-0.5 rounded text-[9px] uppercase">Completed</span>
                </div>

                <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl flex items-center justify-between">
                  <div>
                    <span className="font-extrabold text-[#082458] block">Goal #3: SLA diagnostic turnaround within &lt; 4 hours</span>
                    <span className="text-[9.5px] text-slate-400 font-bold block mt-0.5">Applies to: Operations Command • Weight: 30%</span>
                  </div>
                  <span className="bg-slate-200 text-slate-600 font-bold px-2 py-0.5 rounded text-[9px] uppercase">Deferred</span>
                </div>
              </div>
            </div>

          </div>

        </div>
      )}

      {/* ===================== MODAL 1: CREATE RECRUIT PERSONNEL ===================== */}
      {isNewEmpOpen && (
        <div className="fixed inset-0 bg-[#031338]/60 backdrop-blur-xs flex items-center justify-center z-50 p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl max-w-xl w-full p-6 border border-slate-100 shadow-2xl relative my-8 max-h-[92vh] overflow-y-auto">
            <h3 className="text-sm font-black text-[#082458] uppercase tracking-tight mb-1">Recruit New Employee</h3>
            <p className="text-xs text-slate-400 mb-4">Complete physical coordinates, department mapping, and grade salary structure to register personnel.</p>

            <form onSubmit={handleCreateEmployeeSubmit} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[10px] font-extrabold text-slate-500 uppercase tracking-wider mb-1">Personnel Full Name *</label>
                  <input 
                    type="text" required
                    className="w-full border border-slate-205 rounded-lg p-2 text-xs"
                    placeholder="e.g. Ketan Patel"
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-extrabold text-slate-500 uppercase tracking-wider mb-1">Role Designation *</label>
                  <input 
                    type="text" required
                    className="w-full border border-slate-205 rounded-lg p-2 text-xs"
                    placeholder="e.g. Lead Network Integrator"
                    value={newRole}
                    onChange={(e) => setNewRole(e.target.value)}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-[10px] font-extrabold text-slate-500 uppercase tracking-wider">Department Mapping</label>
                    <button
                      type="button"
                      onClick={() => {
                        setIsNewEmpOpen(false);
                        setActiveTab('departments_grades');
                      }}
                      className="text-[9.5px] font-bold text-[#0b74f0] hover:underline cursor-pointer"
                    >
                      + Manage Depts
                    </button>
                  </div>
                  <select 
                    className="w-full border border-slate-205 rounded-lg p-2 text-xs bg-white focus:outline-none"
                    value={newDept}
                    onChange={(e) => {
                      const nextDept = e.target.value;
                      setNewDept(nextDept);
                      const avail = getAvailableGradesForDept(nextDept);
                      if (newGradeId && !avail.some((g) => g.id === newGradeId)) {
                        setNewGradeId(avail[0]?.id || '');
                        if (avail[0]) {
                          setNewSalary(String(avail[0].defaultSalary));
                          setNewAllowance(String(avail[0].defaultAllowance));
                        }
                      }
                      const availRoles = getAvailableRolesForDept(nextDept);
                      if (newRoleId && !availRoles.some((r) => r.id === newRoleId)) {
                        setNewRoleId('');
                      }
                    }}
                  >
                    {activeDepartmentNames.map((deptName) => (
                      <option key={deptName} value={deptName}>{deptName}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-[10px] font-extrabold text-slate-500 uppercase tracking-wider">Department Role</label>
                    <button
                      type="button"
                      onClick={() => {
                        setIsNewEmpOpen(false);
                        setActiveTab('allocation_roles');
                      }}
                      className="text-[9.5px] font-bold text-[#0b74f0] hover:underline cursor-pointer"
                    >
                      Manage Roles
                    </button>
                  </div>
                  <select
                    className="w-full border border-slate-205 rounded-lg p-2 text-xs bg-white font-semibold text-[#082458]"
                    value={newRoleId}
                    onChange={(e) => {
                      const rid = e.target.value;
                      setNewRoleId(rid);
                      const pickedRole = departmentRoles.find((r) => r.id === rid);
                      if (pickedRole) {
                        setNewRole(pickedRole.name);
                        if (pickedRole.defaultGradeId) {
                          const g = salaryGrades.find((item) => item.id === pickedRole.defaultGradeId);
                          if (g) {
                            setNewGradeId(g.id);
                            setNewSalary(String(g.defaultSalary));
                            setNewAllowance(String(g.defaultAllowance));
                          }
                        }
                      }
                    }}
                  >
                    <option value="">Custom Designation</option>
                    {getAvailableRolesForDept(newDept).map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.name} ({Object.values(r.permissions).filter(Boolean).length}/9 perms)
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-[10px] font-extrabold text-slate-500 uppercase tracking-wider">Employee Grade / Scale</label>
                    <button
                      type="button"
                      onClick={() => {
                        setIsNewEmpOpen(false);
                        setActiveTab('departments_grades');
                      }}
                      className="text-[9.5px] font-bold text-[#0b74f0] hover:underline cursor-pointer"
                    >
                      Configure Grades
                    </button>
                  </div>
                  <select
                    className="w-full border border-[#0b74f0]/40 rounded-lg p-2 text-xs bg-[#eef4fb]/50 font-bold text-[#082458] focus:outline-none"
                    value={newGradeId}
                    onChange={(e) => {
                      const id = e.target.value;
                      setNewGradeId(id);
                      const picked = salaryGrades.find((g) => g.id === id);
                      if (picked) {
                        setNewSalary(String(picked.defaultSalary));
                        setNewAllowance(String(picked.defaultAllowance));
                      }
                    }}
                  >
                    <option value="">Custom (No Grade Assigned)</option>
                    {getAvailableGradesForDept(newDept).map((g) => (
                      <option key={g.id} value={g.id}>
                        {g.code} — {g.name} ({formatINR(g.minSalary)}–{formatINR(g.maxSalary)})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[10px] font-extrabold text-slate-500 uppercase tracking-wider mb-1">Monthly Cost/Salary (INR base)</label>
                  <input 
                    type="number" required min={0}
                    className="w-full border border-slate-205 rounded-lg p-2 text-xs font-mono"
                    placeholder="e.g. 85000"
                    value={newSalary}
                    onChange={(e) => setNewSalary(e.target.value)}
                  />
                  {newEmpSelectedGrade && (
                    <span className={`text-[9.5px] mt-1 block font-semibold ${newEmpPreview.isWithinScale ? 'text-slate-400' : 'text-amber-600'}`}>
                      {newEmpPreview.isWithinScale
                        ? `Pay scale: ${formatINR(newEmpSelectedGrade.minSalary)} – ${formatINR(newEmpSelectedGrade.maxSalary)}`
                        : `⚠ ${newEmpPreview.scaleMessage}`}
                    </span>
                  )}
                </div>
                <div>
                  <label className="block text-[10px] font-extrabold text-slate-500 uppercase tracking-wider mb-1">Initial Monthly Allowances (Travel, Food)</label>
                  <input 
                    type="number" min={0}
                    className="w-full border border-slate-205 rounded-lg p-2 text-xs font-mono"
                    placeholder="e.g. 5000"
                    value={newAllowance}
                    onChange={(e) => setNewAllowance(e.target.value)}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[10px] font-extrabold text-slate-500 uppercase tracking-wider mb-1">Individual Salary Adj. (+/- INR)</label>
                  <input
                    type="number"
                    className="w-full border border-slate-205 rounded-lg p-2 text-xs font-mono"
                    placeholder="e.g. 5000 or -2000"
                    value={newIndivAdj}
                    onChange={(e) => setNewIndivAdj(e.target.value)}
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-extrabold text-slate-500 uppercase tracking-wider mb-1">Adjustment Reason (Optional)</label>
                  <input
                    type="text"
                    className="w-full border border-slate-205 rounded-lg p-2 text-xs"
                    placeholder="e.g. Joining bonus, special stipend"
                    value={newIndivAdjReason}
                    onChange={(e) => setNewIndivAdjReason(e.target.value)}
                  />
                </div>
              </div>

              {/* Live Grade Salary Breakdown Preview */}
              <div className="bg-[#eef4fb] border border-[#0b74f0]/20 rounded-xl p-3 space-y-2 text-[11px]">
                <div className="flex items-center justify-between">
                  <span className="text-[9.5px] font-black uppercase tracking-wider text-[#082458]">
                    {newEmpSelectedGrade
                      ? `${newEmpSelectedGrade.code} Salary Structure Preview`
                      : 'Standard Salary Breakdown Preview'}
                  </span>
                  <span className="font-mono font-black text-emerald-700 text-xs">
                    Est. Net: {formatINR(newEmpPreview.netPay)}/mo
                  </span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center text-[10px]">
                  <div className="bg-white rounded-lg p-1.5 border border-slate-200/80">
                    <span className="text-slate-400 block font-bold">Basic ({newEmpSelectedGrade?.basicPercent ?? 50}%)</span>
                    <span className="font-mono font-extrabold text-[#082458]">{formatINR(newEmpPreview.basic)}</span>
                  </div>
                  <div className="bg-white rounded-lg p-1.5 border border-slate-200/80">
                    <span className="text-slate-400 block font-bold">HRA ({newEmpSelectedGrade?.hraPercent ?? 25}%)</span>
                    <span className="font-mono font-extrabold text-[#082458]">{formatINR(newEmpPreview.hra)}</span>
                  </div>
                  <div className="bg-white rounded-lg p-1.5 border border-slate-200/80">
                    <span className="text-slate-400 block font-bold">Allow. & Earn</span>
                    <span className="font-mono font-extrabold text-emerald-700">
                      +{formatINR(newEmpPreview.baseAllowance + newEmpPreview.customEarningsTotal + newEmpPreview.customAllowancesTotal)}
                    </span>
                  </div>
                  <div className="bg-white rounded-lg p-1.5 border border-slate-200/80">
                    <span className="text-slate-400 block font-bold">Total Ded.</span>
                    <span className="font-mono font-extrabold text-rose-600">-{formatINR(newEmpPreview.totalDeductions)}</span>
                  </div>
                </div>
                {newEmpPreview.customComponents.length > 0 && (
                  <p className="text-[9.5px] text-slate-500">
                    Includes grade components:{' '}
                    {newEmpPreview.customComponents
                      .map((c) => `${c.name} (${c.kind === 'deduction' ? '-' : '+'}${formatINR(c.amount)})`)
                      .join(', ')}
                  </p>
                )}
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <button 
                  type="button" 
                  onClick={() => setIsNewEmpOpen(false)}
                  className="px-4 py-2 border border-slate-205 text-slate-700 bg-white hover:bg-slate-50 rounded-lg text-xs font-bold transition cursor-pointer"
                >
                  Discard
                </button>
                <button 
                  type="submit"
                  className="px-5 py-2 bg-rose-600 text-white hover:bg-rose-700 rounded-lg text-xs font-bold transition shadow-sm cursor-pointer"
                >
                  Confirm Registration
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ===================== MODAL 2: EDIT PERSONNEL Baseline Parameters ===================== */}
      {isEditEmpOpen && selectedEmp && (
        <div className="fixed inset-0 bg-[#031338]/60 backdrop-blur-xs flex items-center justify-center z-50 p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl max-w-xl w-full p-6 border border-slate-105 shadow-2xl relative my-8 max-h-[92vh] overflow-y-auto">
            <h3 className="text-sm font-black text-[#082458] uppercase tracking-tight mb-1">Edit Employee Profile</h3>
            <p className="text-xs text-slate-400 mb-4">Modify department, salary grade structure, and compensation for {selectedEmp.name}.</p>

            <form onSubmit={handleEditEmployeeSubmit} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[10px] font-extrabold text-slate-500 uppercase tracking-wider mb-1">Employee Full Name *</label>
                  <input 
                    type="text" required
                    className="w-full border border-slate-205 rounded-lg p-2 text-xs"
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-extrabold text-slate-500 uppercase tracking-wider mb-1">Role Designation *</label>
                  <input 
                    type="text" required
                    className="w-full border border-slate-205 rounded-lg p-2 text-xs"
                    value={editRole}
                    onChange={(e) => setEditRole(e.target.value)}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[10px] font-extrabold text-slate-500 uppercase tracking-wider mb-1">Department Mapping</label>
                  <select 
                    className="w-full border border-slate-205 rounded-lg p-2 text-xs bg-white"
                    value={editDept}
                    onChange={(e) => {
                      const nextD = e.target.value;
                      setEditDept(nextD);
                      const availRoles = getAvailableRolesForDept(nextD);
                      if (editRoleId && !availRoles.some((r) => r.id === editRoleId)) {
                        setEditRoleId('');
                      }
                    }}
                  >
                    {activeDepartmentNames.map((deptName) => (
                      <option key={deptName} value={deptName}>{deptName}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[10px] font-extrabold text-slate-500 uppercase tracking-wider mb-1">Department Role</label>
                  <select
                    className="w-full border border-slate-205 rounded-lg p-2 text-xs bg-white font-semibold text-[#082458]"
                    value={editRoleId}
                    onChange={(e) => {
                      const rid = e.target.value;
                      setEditRoleId(rid);
                      const pickedRole = departmentRoles.find((r) => r.id === rid);
                      if (pickedRole) {
                        setEditRole(pickedRole.name);
                        if (pickedRole.defaultGradeId && !editGradeId) {
                          const g = salaryGrades.find((item) => item.id === pickedRole.defaultGradeId);
                          if (g) {
                            setEditGradeId(g.id);
                            setEditSalary(g.defaultSalary);
                            setEditAllowance(g.defaultAllowance);
                          }
                        }
                      }
                    }}
                  >
                    <option value="">Custom Designation</option>
                    {getAvailableRolesForDept(editDept).map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.name} ({Object.values(r.permissions).filter(Boolean).length}/9 perms)
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-[10px] font-extrabold text-slate-500 uppercase tracking-wider">Employee Grade / Scale</label>
                    {editEmpSelectedGrade && (
                      <button
                        type="button"
                        onClick={() => {
                          setEditSalary(editEmpSelectedGrade.defaultSalary);
                          setEditAllowance(editEmpSelectedGrade.defaultAllowance);
                          setEditIndivAdj(0);
                          setEditIndivAdjReason('');
                        }}
                        className="text-[9.5px] font-bold text-[#0b74f0] hover:underline cursor-pointer"
                      >
                        Apply Grade Defaults
                      </button>
                    )}
                  </div>
                  <select
                    className="w-full border border-[#0b74f0]/40 rounded-lg p-2 text-xs bg-[#eef4fb]/50 font-bold text-[#082458]"
                    value={editGradeId}
                    onChange={(e) => {
                      const id = e.target.value;
                      setEditGradeId(id);
                      const g = salaryGrades.find((item) => item.id === id);
                      if (g) {
                        setEditSalary(g.defaultSalary);
                        setEditAllowance(g.defaultAllowance);
                      }
                    }}
                  >
                    <option value="">Custom (No Grade Assigned)</option>
                    {getAvailableGradesForDept(editDept).map((g) => (
                      <option key={g.id} value={g.id}>
                        {g.code} — {g.name} ({formatINR(g.minSalary)}–{formatINR(g.maxSalary)})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[10px] font-extrabold text-slate-500 uppercase tracking-wider mb-1">Individual Adj. (+/- INR)</label>
                  <input
                    type="number"
                    className="w-full border border-slate-205 rounded-lg p-2 text-xs font-mono"
                    value={editIndivAdj}
                    onChange={(e) => setEditIndivAdj(Number(e.target.value))}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[10px] font-extrabold text-slate-500 uppercase tracking-wider mb-1">Gross Salary Base (INR)</label>
                  <input 
                    type="number" required min={0}
                    className="w-full border border-slate-205 rounded-lg p-2 text-xs font-mono"
                    value={editSalary}
                    onChange={(e) => setEditSalary(Number(e.target.value))}
                  />
                  {editEmpSelectedGrade && (
                    <span className={`text-[9.5px] mt-1 block font-semibold ${editEmpPreview.isWithinScale ? 'text-slate-400' : 'text-amber-600'}`}>
                      {editEmpPreview.isWithinScale
                        ? `Pay scale: ${formatINR(editEmpSelectedGrade.minSalary)} – ${formatINR(editEmpSelectedGrade.maxSalary)}`
                        : `⚠ ${editEmpPreview.scaleMessage}`}
                    </span>
                  )}
                </div>
                <div>
                  <label className="block text-[10px] font-extrabold text-slate-500 uppercase tracking-wider mb-1">Monthly Allowance (INR)</label>
                  <input 
                    type="number" required min={0}
                    className="w-full border border-slate-205 rounded-lg p-2 text-xs font-mono"
                    value={editAllowance}
                    onChange={(e) => setEditAllowance(Number(e.target.value))}
                  />
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-extrabold text-slate-500 uppercase tracking-wider mb-1">Adjustment Reason (Optional)</label>
                <input
                  type="text"
                  className="w-full border border-slate-205 rounded-lg p-2 text-xs"
                  placeholder="Reason for individual salary override or adjustment..."
                  value={editIndivAdjReason}
                  onChange={(e) => setEditIndivAdjReason(e.target.value)}
                />
              </div>

              <div className="bg-[#eef4fb] border border-[#0b74f0]/20 rounded-xl p-2.5 flex items-center justify-between text-xs">
                <span className="font-bold text-[#082458]">
                  Est. Monthly Net ({editEmpSelectedGrade ? `${editEmpSelectedGrade.code}` : 'Standard'})
                </span>
                <span className="font-mono font-black text-emerald-700">{formatINR(editEmpPreview.netPay)}</span>
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <button 
                  type="button" 
                  onClick={() => setIsEditEmpOpen(false)}
                  className="px-4 py-2 border border-slate-205 text-slate-700 bg-white hover:bg-slate-50 rounded-lg text-xs font-bold transition cursor-pointer"
                >
                  Discard
                </button>
                <button 
                  type="submit"
                  className="px-5 py-2 bg-[#041845] text-white hover:bg-[#082458] rounded-lg text-xs font-bold transition shadow-sm"
                >
                  Approve Configuration Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ===================== MODAL 3: PAYSILIP GENERATION MODAL ===================== */}
      {isPayslipOpen && selectedEmp && (
        <div className="fixed inset-0 bg-[#031338]/70 backdrop-blur-xs flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-3xl max-w-2xl w-full p-6 border border-slate-200 shadow-2xl relative max-h-[90vh] overflow-y-auto">
            
            {/* Stamp logo and close handler */}
            <div className="flex justify-between items-center pb-4 border-b border-slate-200">
              <div className="flex items-center gap-1.5">
                <div className="p-1 px-[7px] bg-rose-600 text-white text-[11px] font-black rounded font-mono">VS</div>
                <span className="text-[11px] font-black text-[#041845] uppercase tracking-widest">Vertex Telecom Systems & SLA Corp</span>
              </div>
              
              <button 
                onClick={() => setIsPayslipOpen(false)}
                className="p-1.5 hover:bg-slate-100 rounded-full text-slate-400 hover:text-slate-700 transition"
                id="close-payslip-viewer"
              >
                ✕ Close
              </button>
            </div>

            {/* Payslip selectors (Hidden during print) */}
            <div className="print:hidden flex flex-wrap items-center justify-between gap-3 bg-slate-50 p-3.5 rounded-2xl border border-slate-200 my-3 text-xs">
              <div className="flex items-center gap-2">
                <span className="font-extrabold text-slate-700 uppercase text-[9.5px]">Select Cycle:</span>
                <select
                  value={payslipMonth}
                  onChange={(e) => setPayslipMonth(e.target.value)}
                  className="bg-white border border-slate-200 rounded-lg p-1.5 font-bold text-[#082458] focus:outline-none"
                >
                  {['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'].map(m => (
                    <option key={m} value={m}>{m}</option>
                  ))}
                </select>
                <select
                  value={payslipYear}
                  onChange={(e) => setPayslipYear(e.target.value)}
                  className="bg-white border border-slate-200 rounded-lg p-1.5 font-bold text-[#082458] focus:outline-none"
                >
                  {['2025', '2026', '2027', '2028'].map(y => (
                    <option key={y} value={y}>{y}</option>
                  ))}
                </select>
              </div>
              <p className="text-[10px] text-slate-400 font-medium">Select month/year to dynamically regenerate details.</p>
            </div>

            {/* Print Slip markup */}
            <div id="print-slip-document" className="pt-2 space-y-4 font-sans text-xs text-[#082458]">
              
              <div className="text-center space-y-1 py-1 bg-slate-50 rounded-xl border border-slate-200">
                <h4 className="font-extrabold text-[#082458] uppercase text-xs">Salary Statement Circular</h4>
                <p className="text-[10px] text-slate-400 font-bold">Billing Cycle: {payslipMonth} {payslipYear} &bull; Issued securely via NACH API</p>
              </div>

              {/* Grid elements */}
              <div className="grid grid-cols-2 gap-4 pb-2 border-b border-slate-100">
                <div>
                  <span className="text-[9px] font-extrabold uppercase text-slate-400 block">Recipient Worker Detail:</span>
                  <span className="font-bold text-[#082458] text-sm block">{selectedEmp.name}</span>
                  <span className="text-[10.5px] text-slate-500 font-medium">{selectedEmp.role}</span>
                  <span className="text-[10.5px] text-slate-500 block">
                    Department: {selectedEmp.department}
                    {selectedReport?.gradeCode ? ` • Grade: ${selectedReport.gradeCode} (${selectedReport.gradeName})` : ''}
                  </span>
                </div>
                <div>
                  <span className="text-[9px] font-extrabold uppercase text-slate-400 block text-right">Payment Coordinates:</span>
                  <p className="text-right text-[#082458] font-mono font-bold block mt-0.5">Reference ID: {selectedEmp.id}-CY9</p>
                  <p className="text-right text-slate-500">Method: Instant IMPS NEFT Transfer</p>
                  <p className="text-right font-black text-emerald-600 uppercase text-[9px]">Status: {selectedEmp.paidStatus || 'Reconciled & Paid'}</p>
                </div>
              </div>

              {/* Biometric Attendance Summary Band */}
              {selectedReport && (
                <div className="bg-[#eef4fb] border border-[#0b74f0]/20 rounded-xl p-3">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-[9.5px] font-black uppercase tracking-wider text-[#082458] flex items-center gap-1">
                      <Fingerprint className="w-3.5 h-3.5 text-[#0b74f0]" /> Biometric Attendance Summary ({payslipMonth} {payslipYear})
                    </span>
                    <span className="text-[9.5px] font-mono text-slate-500">
                      PIN: {selectedReport.biometricUserId}
                    </span>
                  </div>
                  <div className="grid grid-cols-4 sm:grid-cols-8 gap-2 text-center">
                    {[
                      { label: 'Working', val: selectedReport.workingDays, cls: 'text-[#082458]' },
                      { label: 'Present', val: selectedReport.presentDays, cls: 'text-emerald-700' },
                      { label: 'Late', val: selectedReport.lateDays, cls: 'text-amber-700' },
                      { label: 'Half Day', val: selectedReport.halfDays, cls: 'text-orange-700' },
                      { label: 'Absent', val: selectedReport.absentDays, cls: 'text-rose-700' },
                      { label: 'Paid Lv', val: selectedReport.paidLeaveDays, cls: 'text-[#0b74f0]' },
                      { label: 'Unpaid Lv', val: selectedReport.unpaidLeaveDays, cls: 'text-rose-600' },
                      { label: 'OT Hrs', val: selectedReport.totalOvertimeHours.toFixed(1), cls: 'text-emerald-700' },
                    ].map((cell) => (
                      <div key={cell.label} className="bg-white rounded-lg p-1.5 border border-slate-200/80">
                        <span className="text-[8.5px] uppercase font-bold text-slate-400 block">{cell.label}</span>
                        <span className={`text-xs font-black font-mono ${cell.cls}`}>{cell.val}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Structured calculations breakdown table */}
              <div className="grid grid-cols-2 gap-5 pt-1">
                {/* Earnings */}
                <div className="space-y-2">
                  <span className="text-[9.5px] font-black text-slate-400 uppercase tracking-wider block border-b border-slate-100 pb-1">Component Earnings</span>
                  
                  <div className="flex justify-between font-medium">
                    <span>Basic Salary ({selectedEmpGrade?.basicPercent ?? 50}%)</span>
                    <span className="font-mono">{formatINR(selectBreakdown.basic)}</span>
                  </div>

                  <div className="flex justify-between font-medium">
                    <span>House Rent allowance (HRA) ({selectedEmpGrade?.hraPercent ?? 25}%)</span>
                    <span className="font-mono">{formatINR(selectBreakdown.hra)}</span>
                  </div>

                  <div className="flex justify-between font-medium">
                    <span>Special Allowance ({selectedEmpGrade?.specialPercent ?? 25}%)</span>
                    <span className="font-mono">{formatINR(selectBreakdown.specialAllowance)}</span>
                  </div>

                  <div className="flex justify-between font-medium text-emerald-600">
                    <span>Ground Expenses Allowances</span>
                    <span className="font-mono">+{formatINR(selectedEmp.allowance)}</span>
                  </div>

                  {(selectedReport?.customComponentsBreakdown || [])
                    .filter((c) => c.kind !== 'deduction')
                    .map((c, idx) => (
                      <div key={`${c.name}-${idx}`} className="flex justify-between font-medium text-emerald-700">
                        <span>{c.name}</span>
                        <span className="font-mono">+{formatINR(c.amount)}</span>
                      </div>
                    ))}

                  {(selectedReport?.overtimePay || 0) > 0 && (
                    <div className="flex justify-between font-medium text-emerald-700">
                      <span>Overtime Pay ({selectedReport?.totalOvertimeHours.toFixed(1)} hrs)</span>
                      <span className="font-mono">+{formatINR(selectedReport?.overtimePay || 0)}</span>
                    </div>
                  )}

                  {(selectedReport?.salaryAdjustment || 0) > 0 && (
                    <div className="flex justify-between font-medium text-[#0b74f0]">
                      <span>Adjustment / Bonus</span>
                      <span className="font-mono">+{formatINR(selectedReport?.salaryAdjustment || 0)}</span>
                    </div>
                  )}

                  <div className="border-t border-slate-200 pt-1.5 flex justify-between font-bold text-[#082458] bg-slate-50 px-2 py-1 rounded">
                    <span>Gross Earnings Sum</span>
                    <span className="font-mono">
                      {formatINR(
                        selectedReport
                          ? selectedReport.adjustedGross
                          : selectedEmp.salary + selectedEmp.allowance
                      )}
                    </span>
                  </div>
                </div>

                {/* Deductions */}
                <div className="space-y-2 border-l border-slate-100 pl-4">
                  <span className="text-[9.5px] font-black text-slate-400 uppercase tracking-wider block border-b border-slate-100 pb-1">Statutory & Attendance Deductions</span>
                  
                  <div className="flex justify-between text-slate-600">
                    <span>Employee Provident Fund ({selectedReport?.epfRateApplied ?? epfRate}%)</span>
                    <span className="font-mono">-{formatINR(selectBreakdown.epfDeduction)}</span>
                  </div>

                  <div className="flex justify-between text-slate-600">
                    <span>Employee State Insurance ({selectedReport?.esiRateApplied ?? esiRate}%)</span>
                    <span className="font-mono">-{formatINR(selectBreakdown.esiDeduction)}</span>
                  </div>

                  <div className="flex justify-between text-slate-600">
                    <span>Tax Withheld / TDS ({selectedReport?.tdsRateApplied ?? tdsRate}%)</span>
                    <span className="font-mono">-{formatINR(selectBreakdown.tdsDeduction)}</span>
                  </div>

                  <div className="flex justify-between text-slate-600">
                    <span>Professional Tax (PT Rate)</span>
                    <span className="font-mono">-{formatINR(selectBreakdown.profTax)}</span>
                  </div>

                  {(selectedReport?.customComponentsBreakdown || [])
                    .filter((c) => c.kind === 'deduction')
                    .map((c, idx) => (
                      <div key={`${c.name}-${idx}`} className="flex justify-between text-rose-600">
                        <span>{c.name}</span>
                        <span className="font-mono">-{formatINR(c.amount)}</span>
                      </div>
                    ))}

                  {(selectedReport?.absenceDeduction || 0) > 0 && (
                    <div className="flex justify-between text-rose-600">
                      <span>Absence Deduction ({selectedReport?.absentDays}d / {selectedReport?.halfDays}hd)</span>
                      <span className="font-mono">-{formatINR(selectedReport?.absenceDeduction || 0)}</span>
                    </div>
                  )}

                  {(selectedReport?.unpaidLeaveDeduction || 0) > 0 && (
                    <div className="flex justify-between text-rose-600">
                      <span>Unpaid Leave Deduction ({selectedReport?.unpaidLeaveDays}d)</span>
                      <span className="font-mono">-{formatINR(selectedReport?.unpaidLeaveDeduction || 0)}</span>
                    </div>
                  )}

                  {(selectedReport?.lateDeduction || 0) > 0 && (
                    <div className="flex justify-between text-amber-700">
                      <span>Late Arrival Deduction ({selectedReport?.lateDays}x)</span>
                      <span className="font-mono">-{formatINR(selectedReport?.lateDeduction || 0)}</span>
                    </div>
                  )}

                  {(selectedReport?.salaryAdjustment || 0) < 0 && (
                    <div className="flex justify-between text-rose-600">
                      <span>Adjustment / Recovery</span>
                      <span className="font-mono">{formatINR(selectedReport?.salaryAdjustment || 0)}</span>
                    </div>
                  )}

                  <div className="border-t border-slate-200 pt-1.5 flex justify-between font-bold text-rose-600 bg-rose-50 px-2 py-1 rounded">
                    <span>Gross Deductions</span>
                    <span className="font-mono">-{formatINR(selectBreakdown.totalDeductions)}</span>
                  </div>
                </div>
              </div>

              {/* Net settled payload */}
              <div className="bg-[#1e293b] text-white p-4 rounded-2xl flex justify-between items-center mt-6">
                <div>
                  <span className="text-[9.5px] text-slate-400 uppercase font-black tracking-widest block">Net Settled Salary</span>
                  <p className="text-[10px] text-slate-300 italic mt-0.5">
                    {selectedReport?.adjustmentReason
                      ? `Includes adjustment: ${selectedReport.adjustmentReason}`
                      : 'Certified secure bank wire transfer.'}
                  </p>
                </div>
                <span className="text-lg font-black font-mono tracking-tight text-emerald-400">
                  {formatINR(selectBreakdown.calculatedNet)}
                </span>
              </div>

              <div className="flex items-center gap-2 pt-4 justify-between border-t border-slate-100">
                <span className="text-[9px] text-slate-400 font-mono">Authorized Code: CRM-W3A-NACH-SECURE</span>
                
                <button
                  onClick={() => {
                    if ((window as any).__triggerGlobalPrint) {
                      (window as any).__triggerGlobalPrint(
                        `Salary Payslip - ${selectedEmp.name}`,
                        'payroll_slip',
                        {
                          employeeId: selectedEmp.id,
                          name: selectedEmp.name,
                          role: selectedEmp.role,
                          department: selectedEmp.department,
                          gradeCode: selectedReport?.gradeCode || selectedEmpGrade?.code,
                          gradeName: selectedReport?.gradeName || selectedEmpGrade?.name,
                          customComponentsBreakdown: selectedReport?.customComponentsBreakdown || [],
                          grossEarnings: selectedReport
                            ? selectedReport.adjustedGross
                            : selectedEmp.salary + selectedEmp.allowance,
                          totalDeductions: selectBreakdown.totalDeductions,
                          calculatedNet: selectBreakdown.calculatedNet,
                          basic: selectBreakdown.basic,
                          hra: selectBreakdown.hra,
                          specialAllowance: selectBreakdown.specialAllowance,
                          allowance: selectedEmp.allowance,
                          epf: selectBreakdown.epfDeduction,
                          esi: selectBreakdown.esiDeduction,
                          tds: selectBreakdown.tdsDeduction,
                          profTax: selectBreakdown.profTax,
                          epfRate: selectedReport?.epfRateApplied ?? epfRate,
                          esiRate: selectedReport?.esiRateApplied ?? esiRate,
                          tdsRate: selectedReport?.tdsRateApplied ?? tdsRate,
                          billingMonth: payslipMonth,
                          billingYear: payslipYear,
                          paidStatus: selectedEmp.paidStatus,
                          // Biometric attendance breakdown
                          biometricUserId: selectedReport?.biometricUserId,
                          workingDays: selectedReport?.workingDays,
                          presentDays: selectedReport?.presentDays,
                          lateDays: selectedReport?.lateDays,
                          halfDays: selectedReport?.halfDays,
                          absentDays: selectedReport?.absentDays,
                          paidLeaveDays: selectedReport?.paidLeaveDays,
                          unpaidLeaveDays: selectedReport?.unpaidLeaveDays,
                          totalWorkHours: selectedReport?.totalWorkHours,
                          totalOvertimeHours: selectedReport?.totalOvertimeHours,
                          overtimePay: selectedReport?.overtimePay || 0,
                          absenceDeduction: selectedReport?.absenceDeduction || 0,
                          unpaidLeaveDeduction: selectedReport?.unpaidLeaveDeduction || 0,
                          lateDeduction: selectedReport?.lateDeduction || 0,
                          salaryAdjustment: selectedReport?.salaryAdjustment || 0,
                          adjustmentReason: selectedReport?.adjustmentReason || '',
                        }
                      );
                    } else {
                      window.print();
                    }
                  }}
                  className="px-4 py-2 bg-[#0b74f0] hover:bg-[#005be0] text-white font-bold text-xs rounded-xl flex items-center gap-1.5 shadow-sm transition cursor-pointer"
                >
                  <Printer className="w-4 h-4" /> Print Statement
                </button>
              </div>

            </div>

          </div>
        </div>
      )}

      {/* ===================== MODAL 4: LOG LEAVE REQUEST FORM ===================== */}
      {isLeaveRequestOpen && (
        <div className="fixed inset-0 bg-[#031338]/60 backdrop-blur-xs flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 border border-slate-105 shadow-2xl relative">
            <h3 className="text-sm font-black text-[#082458] uppercase tracking-tight mb-2">Apply for Leave Allocation</h3>
            
            <form onSubmit={handleRequestLeave} className="space-y-4">
              <div>
                <label className="block text-[10px] font-extrabold text-slate-500 uppercase tracking-wider mb-1">Select Employee *</label>
                <select
                  className="w-full border border-slate-205 rounded-lg p-2 text-xs bg-white font-bold"
                  value={leaveApplicantId}
                  onChange={(e) => setLeaveApplicantId(e.target.value)}
                >
                  {employees.map(emp => (
                    <option key={emp.id} value={emp.id}>
                      {emp.name} ({emp.role} - {emp.department})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[10px] font-extrabold text-slate-500 uppercase tracking-wider mb-1">Leave Category Type</label>
                <select
                  className="w-full border border-slate-205 rounded-lg p-2 text-xs bg-white focus:outline-none"
                  value={leaveType}
                  onChange={(e) => setLeaveType(e.target.value as any)}
                >
                  <option value="Casual Leave">Casual Leave</option>
                  <option value="Sick Leave">Sick Leave</option>
                  <option value="Paid Leave">Paid/LOB Leave</option>
                  <option value="Unpaid Leave">Unpaid Leaves</option>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-[10px] font-extrabold text-slate-500 uppercase tracking-wider mb-1">Period From</label>
                  <input
                    type="date"
                    required
                    className="w-full border border-slate-205 rounded-lg p-2 text-xs"
                    value={leaveStart}
                    onChange={(e) => setLeaveStart(e.target.value)}
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-extrabold text-slate-500 uppercase tracking-wider mb-1">Period To</label>
                  <input
                    type="date"
                    required
                    className="w-full border border-slate-205 rounded-lg p-2 text-xs"
                    value={leaveEnd}
                    onChange={(e) => setLeaveEnd(e.target.value)}
                  />
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-extrabold text-slate-500 uppercase tracking-wider mb-1">Justification Reason</label>
                <textarea
                  rows={3}
                  required
                  placeholder="Provide brief justification under compliance guidelines..."
                  className="w-full border border-slate-205 rounded-lg p-2 text-xs"
                  value={leaveReason}
                  onChange={(e) => setLeaveReason(e.target.value)}
                ></textarea>
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsLeaveRequestOpen(false)}
                  className="px-4 py-2 border border-slate-205 text-slate-700 bg-white rounded-lg text-xs font-bold"
                >
                  Abort
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-rose-600 text-white rounded-lg text-xs font-bold shadow-sm"
                >
                  Submit Application
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ===================== MODAL 5: EXPENSE CLAIMS FORM ===================== */}
      {isExpenseClaimOpen && (
        <div className="fixed inset-0 bg-[#031338]/60 backdrop-blur-xs flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 border border-slate-105 shadow-2xl relative">
            <h3 className="text-sm font-black text-[#082458] uppercase tracking-tight mb-2">Claim Reimbursement Settlement</h3>
            
            <form onSubmit={handleSubmitExpenseClaim} className="space-y-4">
              <div>
                <label className="block text-[10px] font-extrabold text-slate-500 uppercase tracking-wider mb-1">Select Claiming Employee *</label>
                <select
                  className="w-full border border-slate-205 rounded-lg p-2 text-xs bg-white font-bold"
                  value={expenseApplicantId}
                  onChange={(e) => setExpenseApplicantId(e.target.value)}
                >
                  {employees.map(emp => (
                    <option key={emp.id} value={emp.id}>
                      {emp.name} ({emp.role} - {emp.department})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[10px] font-extrabold text-slate-500 uppercase tracking-wider mb-1">Claim Title Summary</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Travel tickets Mumbai Core Terminal yard"
                  className="w-full border border-slate-205 rounded-lg p-2 text-xs"
                  value={expenseTitle}
                  onChange={(e) => setExpenseTitle(e.target.value)}
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-[10px] font-extrabold text-slate-500 uppercase tracking-wider mb-1">Category Type</label>
                  <select
                    className="w-full border border-slate-205 rounded-lg p-2 text-xs bg-white"
                    value={expenseCategory}
                    onChange={(e) => setExpenseCategory(e.target.value as any)}
                  >
                    <option value="Travel">Travel</option>
                    <option value="Client Entertainment">Client Entertainment</option>
                    <option value="Hardware/Assets">Hardware/Assets</option>
                    <option value="Training/Certifications">Training/Certifications</option>
                    <option value="Other">Other</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[10px] font-extrabold text-slate-500 uppercase tracking-wider mb-1">Claim Value (INR)</label>
                  <input
                    type="number"
                    required
                    className="w-full border border-slate-205 rounded-lg p-2 text-xs"
                    value={expenseAmount}
                    onChange={(e) => setExpenseAmount(e.target.value)}
                  />
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-extrabold text-slate-500 uppercase tracking-wider mb-1">Additional Notes</label>
                <textarea
                  rows={2}
                  placeholder="Enter invoice receipt reference info, specific tasks, or notes..."
                  className="w-full border border-slate-205 rounded-lg p-2 text-xs"
                  value={expenseNotes}
                  onChange={(e) => setExpenseNotes(e.target.value)}
                ></textarea>
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsExpenseClaimOpen(false)}
                  className="px-4 py-2 border border-slate-205 text-slate-700 bg-white rounded-lg text-xs font-bold"
                >
                  Abort
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-rose-600 text-white rounded-lg text-xs font-bold shadow-sm"
                >
                  Submit Voucher claim
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
}
