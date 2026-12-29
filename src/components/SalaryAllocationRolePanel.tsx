import React, { useMemo, useState } from 'react';
import {
  Briefcase,
  Building2,
  CheckCircle2,
  Copy,
  Download,
  Edit2,
  Layers,
  Plus,
  RotateCcw,
  Search,
  Shield,
  Sliders,
  Trash2,
  UserCheck,
  Users,
  X,
  AlertCircle,
  ArrowRight,
  Sparkles,
} from 'lucide-react';
import {
  AccessControl,
  Department,
  DepartmentRole,
  Employee,
  SalaryGrade,
} from '../types';
import { StatutoryRates, formatINR } from '../utils/biometricPayroll';
import {
  DEFAULT_DEPARTMENT_ROLES,
  EMPTY_PERMISSIONS,
  PERMISSION_META,
  calculateGradeSalaryBreakdown,
  exportDepartmentRolesCsv,
  exportSalaryAllocationsCsv,
  resolveGradeForEmployee,
  resolveRoleForEmployee,
} from '../utils/salaryStructure';

interface SalaryAllocationRolePanelProps {
  employees: Employee[];
  departments: Department[];
  grades: SalaryGrade[];
  roles: DepartmentRole[];
  globalStatutory: StatutoryRates;
  isClientPortal?: boolean;
  onUpdateEmployee: (emp: Employee) => void;
  onUpdateRoles: (roles: DepartmentRole[]) => void;
  onOpenDeptGradeTab?: () => void;
  onToast: (msg: string) => void;
}

type PanelSubTab = 'allocations' | 'roles';

export default function SalaryAllocationRolePanel({
  employees,
  departments,
  grades,
  roles,
  globalStatutory,
  isClientPortal = false,
  onUpdateEmployee,
  onUpdateRoles,
  onOpenDeptGradeTab,
  onToast,
}: SalaryAllocationRolePanelProps) {
  const [subTab, setSubTab] = useState<PanelSubTab>('allocations');

  // --- Allocation Filters ---
  const [allocSearch, setAllocSearch] = useState('');
  const [allocDeptFilter, setAllocDeptFilter] = useState('ALL');
  const [allocGradeFilter, setAllocGradeFilter] = useState('ALL');
  const [allocStatusFilter, setAllocStatusFilter] = useState<'ALL' | 'standard' | 'adjusted' | 'unassigned'>('ALL');

  // --- Bulk Department Allocation ---
  const [bulkDeptName, setBulkDeptName] = useState<string>(() => departments[0]?.name || '');
  const [bulkGradeId, setBulkGradeId] = useState<string>(() => grades[0]?.id || '');
  const [bulkPreserveOverrides, setBulkPreserveOverrides] = useState<boolean>(true);

  // --- Individual Adjustment Modal ---
  const [adjustingEmpId, setAdjustingEmpId] = useState<string | null>(null);
  const [adjDept, setAdjDept] = useState('');
  const [adjRoleId, setAdjRoleId] = useState('');
  const [adjGradeId, setAdjGradeId] = useState('');
  const [adjBaseSalary, setAdjBaseSalary] = useState<number>(0);
  const [adjAllowance, setAdjAllowance] = useState<number>(0);
  const [adjAmount, setAdjAmount] = useState<number>(0);
  const [adjReason, setAdjReason] = useState('');

  // --- Roles Sub-Tab Filters ---
  const [roleDeptFilter, setRoleDeptFilter] = useState<string>('ALL');
  const [roleSearch, setRoleSearch] = useState('');

  // --- Create / Edit Role Modal ---
  const [isRoleModalOpen, setIsRoleModalOpen] = useState(false);
  const [editingRoleId, setEditingRoleId] = useState<string | null>(null);
  const [rName, setRName] = useState('');
  const [rCode, setRCode] = useState('');
  const [rDeptId, setRDeptId] = useState<string>('');
  const [rDefaultGradeId, setRDefaultGradeId] = useState<string>('');
  const [rDesc, setRDesc] = useState('');
  const [rStatus, setRStatus] = useState<'Active' | 'Inactive'>('Active');
  const [rResponsibilities, setRResponsibilities] = useState<string[]>([]);
  const [respDraft, setRespDraft] = useState('');
  const [rPermissions, setRPermissions] = useState<AccessControl['permissions']>({ ...EMPTY_PERMISSIONS });

  // --- Assign Staff to Role Modal ---
  const [assigningRole, setAssigningRole] = useState<DepartmentRole | null>(null);
  const [selectedEmpIds, setSelectedEmpIds] = useState<Set<string>>(new Set());
  const [showAllDeptStaff, setShowAllDeptStaff] = useState(false);
  const [applyRoleDefaultGrade, setApplyRoleDefaultGrade] = useState(true);

  const deptById = useMemo(() => new Map(departments.map((d) => [d.id, d])), [departments]);
  const deptByName = useMemo(() => new Map(departments.map((d) => [d.name, d])), [departments]);
  const gradeById = useMemo(() => new Map(grades.map((g) => [g.id, g])), [grades]);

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

  const getGradesForDept = (deptName: string) => {
    const dept = deptByName.get(deptName);
    return grades.filter(
      (g) => g.status === 'Active' && (!g.departmentId || (dept && g.departmentId === dept.id))
    );
  };

  const getRolesForDept = (deptName: string) => {
    const dept = deptByName.get(deptName);
    if (!dept) return roles.filter((r) => r.status === 'Active');
    return roles.filter((r) => r.status === 'Active' && r.departmentId === dept.id);
  };

  const getAllocationState = (emp: Employee) => {
    const grade = resolveGradeForEmployee(emp, grades);
    const adj = Number(emp.individualAdjustment) || 0;
    const bd = calculateGradeSalaryBreakdown(emp.salary, emp.allowance, grade, globalStatutory, adj);
    if (!grade) {
      return { grade, bd, status: 'unassigned' as const, deltaVsStandard: 0 };
    }
    const stdBd = calculateGradeSalaryBreakdown(
      grade.defaultSalary,
      grade.defaultAllowance,
      grade,
      globalStatutory,
      0
    );
    const isAdjusted = Boolean(
      emp.salaryOverride ||
      adj !== 0 ||
      emp.salary !== grade.defaultSalary ||
      emp.allowance !== grade.defaultAllowance
    );
    return {
      grade,
      bd,
      status: isAdjusted ? ('adjusted' as const) : ('standard' as const),
      deltaVsStandard: bd.netPay - stdBd.netPay,
    };
  };

  // --- Computed KPIs ---
  const allocationStats = useMemo(() => {
    let standardCount = 0;
    let adjustedCount = 0;
    let unassignedCount = 0;
    let totalBase = 0;
    let totalNet = 0;

    for (const emp of employees) {
      const state = getAllocationState(emp);
      totalBase += emp.salary;
      totalNet += state.bd.netPay;
      if (state.status === 'standard') standardCount++;
      else if (state.status === 'adjusted') adjustedCount++;
      else unassignedCount++;
    }

    return { standardCount, adjustedCount, unassignedCount, totalBase, totalNet };
  }, [employees, grades, globalStatutory]);

  const filteredAllocEmployees = useMemo(() => {
    const q = allocSearch.trim().toLowerCase();
    return employees.filter((emp) => {
      const state = getAllocationState(emp);
      const matchSearch =
        !q ||
        emp.name.toLowerCase().includes(q) ||
        emp.id.toLowerCase().includes(q) ||
        emp.role.toLowerCase().includes(q) ||
        emp.department.toLowerCase().includes(q);
      const matchDept = allocDeptFilter === 'ALL' || emp.department === allocDeptFilter;
      const matchGrade =
        allocGradeFilter === 'ALL' ||
        (allocGradeFilter === 'NONE' ? !state.grade : state.grade?.id === allocGradeFilter);
      const matchStatus = allocStatusFilter === 'ALL' || state.status === allocStatusFilter;
      return matchSearch && matchDept && matchGrade && matchStatus;
    });
  }, [employees, allocSearch, allocDeptFilter, allocGradeFilter, allocStatusFilter, grades, globalStatutory]);

  const filteredRoles = useMemo(() => {
    const q = roleSearch.trim().toLowerCase();
    return roles.filter((r) => {
      const dept = deptById.get(r.departmentId);
      const matchDept = roleDeptFilter === 'ALL' || r.departmentId === roleDeptFilter;
      const matchSearch =
        !q ||
        r.name.toLowerCase().includes(q) ||
        r.code.toLowerCase().includes(q) ||
        (dept?.name.toLowerCase().includes(q) ?? false) ||
        r.responsibilities.some((item) => item.toLowerCase().includes(q));
      return matchDept && matchSearch;
    });
  }, [roles, roleDeptFilter, roleSearch, deptById]);

  // --- Inline Allocation Actions ---
  const handleInlineDeptChange = (emp: Employee, nextDept: string) => {
    const validGrades = getGradesForDept(nextDept);
    const validRoles = getRolesForDept(nextDept);
    const keepGrade = emp.gradeId && validGrades.some((g) => g.id === emp.gradeId);
    const nextGrade = keepGrade ? gradeById.get(emp.gradeId!) : validGrades[0];
    const keepRole = emp.roleId && validRoles.some((r) => r.id === emp.roleId);
    const nextRole = keepRole ? roles.find((r) => r.id === emp.roleId) : undefined;

    if (nextGrade && !keepGrade) {
      const bd = calculateGradeSalaryBreakdown(
        nextGrade.defaultSalary,
        nextGrade.defaultAllowance,
        nextGrade,
        globalStatutory,
        0
      );
      onUpdateEmployee({
        ...emp,
        department: nextDept,
        roleId: nextRole?.id,
        gradeId: nextGrade.id,
        gradeName: nextGrade.name,
        salary: nextGrade.defaultSalary,
        allowance: nextGrade.defaultAllowance,
        deduction: bd.totalDeductions,
        netPay: bd.netPay,
        salaryOverride: false,
        individualAdjustment: 0,
        individualAdjustmentReason: undefined,
      });
      onToast(`Moved ${emp.name} to ${nextDept} & applied ${nextGrade.code} salary structure.`);
    } else {
      onUpdateEmployee({ ...emp, department: nextDept, roleId: nextRole?.id });
      onToast(`Updated ${emp.name}'s department to ${nextDept}.`);
    }
  };

  const handleInlineRoleChange = (emp: Employee, nextRoleId: string) => {
    if (!nextRoleId) {
      onUpdateEmployee({ ...emp, roleId: undefined });
      return;
    }
    const pickedRole = roles.find((r) => r.id === nextRoleId);
    if (!pickedRole) return;
    const roleDept = deptById.get(pickedRole.departmentId)?.name || emp.department;
    const suggestedGrade = pickedRole.defaultGradeId ? gradeById.get(pickedRole.defaultGradeId) : undefined;

    if (suggestedGrade && !emp.gradeId) {
      const bd = calculateGradeSalaryBreakdown(
        suggestedGrade.defaultSalary,
        suggestedGrade.defaultAllowance,
        suggestedGrade,
        globalStatutory,
        0
      );
      onUpdateEmployee({
        ...emp,
        department: roleDept,
        role: pickedRole.name,
        roleId: pickedRole.id,
        gradeId: suggestedGrade.id,
        gradeName: suggestedGrade.name,
        salary: suggestedGrade.defaultSalary,
        allowance: suggestedGrade.defaultAllowance,
        deduction: bd.totalDeductions,
        netPay: bd.netPay,
        salaryOverride: false,
      });
      onToast(`Assigned "${pickedRole.name}" to ${emp.name} and applied ${suggestedGrade.code} scale.`);
    } else {
      onUpdateEmployee({
        ...emp,
        department: roleDept,
        role: pickedRole.name,
        roleId: pickedRole.id,
      });
      onToast(`Assigned role "${pickedRole.name}" to ${emp.name}.`);
    }
  };

  const handleInlineGradeChange = (emp: Employee, nextGradeId: string) => {
    if (!nextGradeId) {
      const bd = calculateGradeSalaryBreakdown(
        emp.salary,
        emp.allowance,
        undefined,
        globalStatutory,
        Number(emp.individualAdjustment) || 0
      );
      onUpdateEmployee({
        ...emp,
        gradeId: undefined,
        gradeName: undefined,
        deduction: bd.totalDeductions,
        netPay: bd.netPay,
      });
      return;
    }
    const grade = gradeById.get(nextGradeId);
    if (!grade) return;
    const bd = calculateGradeSalaryBreakdown(
      grade.defaultSalary,
      grade.defaultAllowance,
      grade,
      globalStatutory,
      0
    );
    onUpdateEmployee({
      ...emp,
      gradeId: grade.id,
      gradeName: grade.name,
      salary: grade.defaultSalary,
      allowance: grade.defaultAllowance,
      deduction: bd.totalDeductions,
      netPay: bd.netPay,
      salaryOverride: false,
      individualAdjustment: 0,
      individualAdjustmentReason: undefined,
    });
    onToast(`Applied ${grade.code} (${grade.name}) salary structure to ${emp.name}.`);
  };

  const handleResetEmpToGrade = (emp: Employee) => {
    const grade = resolveGradeForEmployee(emp, grades);
    if (!grade) return;
    const bd = calculateGradeSalaryBreakdown(
      grade.defaultSalary,
      grade.defaultAllowance,
      grade,
      globalStatutory,
      0
    );
    onUpdateEmployee({
      ...emp,
      salary: grade.defaultSalary,
      allowance: grade.defaultAllowance,
      deduction: bd.totalDeductions,
      netPay: bd.netPay,
      salaryOverride: false,
      individualAdjustment: 0,
      individualAdjustmentReason: undefined,
    });
    onToast(`Reset ${emp.name}'s salary back to ${grade.code} defaults.`);
  };

  const handleBulkApplyDeptGrade = () => {
    const targetGrade = gradeById.get(bulkGradeId);
    if (!bulkDeptName || !targetGrade) {
      onToast('Select both a department and a salary grade first.');
      return;
    }
    const deptEmps = employees.filter((e) => e.department === bulkDeptName);
    if (!deptEmps.length) {
      onToast(`No employees found in "${bulkDeptName}".`);
      return;
    }
    let updatedCount = 0;
    let skippedCount = 0;
    for (const emp of deptEmps) {
      const hasOverride = Boolean(emp.salaryOverride || (Number(emp.individualAdjustment) || 0) !== 0);
      if (bulkPreserveOverrides && hasOverride) {
        skippedCount++;
        continue;
      }
      const bd = calculateGradeSalaryBreakdown(
        targetGrade.defaultSalary,
        targetGrade.defaultAllowance,
        targetGrade,
        globalStatutory,
        0
      );
      onUpdateEmployee({
        ...emp,
        gradeId: targetGrade.id,
        gradeName: targetGrade.name,
        salary: targetGrade.defaultSalary,
        allowance: targetGrade.defaultAllowance,
        deduction: bd.totalDeductions,
        netPay: bd.netPay,
        salaryOverride: false,
        individualAdjustment: 0,
        individualAdjustmentReason: undefined,
      });
      updatedCount++;
    }
    onToast(
      `Applied ${targetGrade.code} to ${updatedCount} staff in ${bulkDeptName}${
        skippedCount > 0 ? ` (${skippedCount} adjusted employee(s) preserved)` : ''
      }.`
    );
  };

  // --- Individual Adjustment Modal Handlers ---
  const openAdjustmentModal = (emp: Employee) => {
    const grade = resolveGradeForEmployee(emp, grades);
    const role = resolveRoleForEmployee(emp, roles, departments);
    setAdjustingEmpId(emp.id);
    setAdjDept(emp.department);
    setAdjRoleId(role?.id || emp.roleId || '');
    setAdjGradeId(grade?.id || emp.gradeId || '');
    setAdjBaseSalary(emp.salary);
    setAdjAllowance(emp.allowance);
    setAdjAmount(Number(emp.individualAdjustment) || 0);
    setAdjReason(emp.individualAdjustmentReason || '');
  };

  const adjustingEmp = adjustingEmpId ? employees.find((e) => e.id === adjustingEmpId) : undefined;
  const adjSelectedGrade = adjGradeId ? gradeById.get(adjGradeId) : undefined;
  const adjPreview = calculateGradeSalaryBreakdown(
    adjBaseSalary,
    adjAllowance,
    adjSelectedGrade,
    globalStatutory,
    adjAmount
  );
  const adjStandardPreview = adjSelectedGrade
    ? calculateGradeSalaryBreakdown(
        adjSelectedGrade.defaultSalary,
        adjSelectedGrade.defaultAllowance,
        adjSelectedGrade,
        globalStatutory,
        0
      )
    : undefined;

  const handleSaveAdjustment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!adjustingEmp) return;
    const base = Math.max(0, Math.round(Number(adjBaseSalary) || 0));
    const allow = Math.max(0, Math.round(Number(adjAllowance) || 0));
    const adj = Math.round(Number(adjAmount) || 0);
    const pickedRole = adjRoleId ? roles.find((r) => r.id === adjRoleId) : undefined;
    const pickedGrade = adjGradeId ? gradeById.get(adjGradeId) : undefined;
    const bd = calculateGradeSalaryBreakdown(base, allow, pickedGrade, globalStatutory, adj);
    const isOverride = Boolean(
      adj !== 0 ||
      (pickedGrade && (base !== pickedGrade.defaultSalary || allow !== pickedGrade.defaultAllowance))
    );

    onUpdateEmployee({
      ...adjustingEmp,
      department: adjDept,
      roleId: pickedRole?.id,
      role: pickedRole?.name || adjustingEmp.role,
      gradeId: pickedGrade?.id,
      gradeName: pickedGrade?.name,
      salary: base,
      allowance: allow,
      deduction: bd.totalDeductions,
      netPay: bd.netPay,
      salaryOverride: isOverride,
      individualAdjustment: adj,
      individualAdjustmentReason: adjReason.trim() || undefined,
    });
    setAdjustingEmpId(null);
    onToast(`Saved salary allocation for ${adjustingEmp.name}.`);
  };

  // --- Department Role CRUD Handlers ---
  const openNewRoleModal = () => {
    setEditingRoleId(null);
    setRName('');
    setRCode('');
    setRDeptId(departments[0]?.id || '');
    setRDefaultGradeId('');
    setRDesc('');
    setRStatus('Active');
    setRResponsibilities([]);
    setRespDraft('');
    setRPermissions({ ...EMPTY_PERMISSIONS });
    setIsRoleModalOpen(true);
  };

  const openEditRoleModal = (role: DepartmentRole) => {
    setEditingRoleId(role.id);
    setRName(role.name);
    setRCode(role.code);
    setRDeptId(role.departmentId);
    setRDefaultGradeId(role.defaultGradeId || '');
    setRDesc(role.description || '');
    setRStatus(role.status);
    setRResponsibilities([...role.responsibilities]);
    setRespDraft('');
    setRPermissions({ ...role.permissions });
    setIsRoleModalOpen(true);
  };

  const handleDuplicateRole = (role: DepartmentRole) => {
    const copy: DepartmentRole = {
      ...role,
      id: `ROLE-${Date.now().toString().slice(-5)}`,
      code: `${role.code}2`.slice(0, 10),
      name: `${role.name} (Copy)`,
      responsibilities: [...role.responsibilities],
      permissions: { ...role.permissions },
      createdAt: new Date().toISOString().split('T')[0],
    };
    onUpdateRoles([...roles, copy]);
    onToast(`Duplicated role "${role.name}".`);
  };

  const handleDeleteRole = (role: DepartmentRole) => {
    const linkedCount = employees.filter((e) => e.roleId === role.id).length;
    if (linkedCount > 0) {
      onToast(`Cannot delete "${role.name}" — ${linkedCount} employee(s) currently hold this role. Reassign them first.`);
      return;
    }
    if (confirm(`Delete department role "${role.name}"?`)) {
      onUpdateRoles(roles.filter((r) => r.id !== role.id));
      onToast(`Role "${role.name}" removed.`);
    }
  };

  const handleAddResponsibility = () => {
    const clean = respDraft.trim();
    if (!clean) return;
    setRResponsibilities((prev) => [...prev, clean]);
    setRespDraft('');
  };

  const applyPermissionPreset = (preset: 'lead' | 'staff' | 'readonly' | 'clear') => {
    if (preset === 'clear') {
      setRPermissions({ ...EMPTY_PERMISSIONS, viewDashboard: false });
      return;
    }
    if (preset === 'readonly') {
      setRPermissions({ ...EMPTY_PERMISSIONS, viewDashboard: true });
      return;
    }
    const deptName = (deptById.get(rDeptId)?.name || '').toLowerCase();
    const isSales = deptName.includes('sale') || deptName.includes('growth');
    const isTel = deptName.includes('tele') || deptName.includes('call');
    const isOps = deptName.includes('oper') || deptName.includes('field');
    const isSupport = deptName.includes('support') || deptName.includes('deliver');
    const isHR = deptName.includes('hr') || deptName.includes('human');
    const isFin = deptName.includes('fin') || deptName.includes('account');
    const isEng = deptName.includes('eng') || deptName.includes('it');

    setRPermissions({
      viewDashboard: true,
      manageLeads: isSales || isTel,
      manageCalls: isSales || isTel || isSupport || (preset === 'lead' && isOps),
      manageSupport: isSupport || (preset === 'lead' && (isOps || isEng)),
      manageStaff: isOps || (preset === 'lead' && isHR),
      manageTasks: true,
      manageHR: isHR || isFin,
      manageComms: isSales || isSupport || isTel || (preset === 'lead' && isHR),
      manageSecurity: preset === 'lead' && isEng && !isClientPortal,
    });
  };

  const handleSaveRole = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = rName.trim();
    if (!cleanName || !rDeptId) {
      onToast('Role name and linked department are required.');
      return;
    }
    if (isClientPortal && cleanName.toLowerCase().includes('super admin')) {
      onToast('This role name is reserved and not permitted in the client portal.');
      return;
    }
    const cleanCode = (rCode.trim() || cleanName.slice(0, 4)).toUpperCase().slice(0, 10);
    const finalResps = respDraft.trim() ? [...rResponsibilities, respDraft.trim()] : rResponsibilities;

    const roleObj: DepartmentRole = {
      id: editingRoleId || `ROLE-${Date.now().toString().slice(-5)}`,
      name: cleanName,
      code: cleanCode,
      departmentId: rDeptId,
      defaultGradeId: rDefaultGradeId || undefined,
      description: rDesc.trim() || undefined,
      responsibilities: finalResps,
      permissions: { ...rPermissions },
      status: rStatus,
      createdAt:
        roles.find((r) => r.id === editingRoleId)?.createdAt ||
        new Date().toISOString().split('T')[0],
    };

    if (editingRoleId) {
      onUpdateRoles(roles.map((r) => (r.id === editingRoleId ? roleObj : r)));
      // Keep employee display titles synced when role renamed
      employees.forEach((emp) => {
        if (emp.roleId === editingRoleId && emp.role !== roleObj.name) {
          onUpdateEmployee({ ...emp, role: roleObj.name });
        }
      });
      onToast(`Updated role "${roleObj.name}" and permissions.`);
    } else {
      onUpdateRoles([...roles, roleObj]);
      onToast(`Created role "${roleObj.name}" linked to ${deptById.get(rDeptId)?.name || 'department'}.`);
    }
    setIsRoleModalOpen(false);
  };

  const handleRestoreDefaultRoles = () => {
    const existingNames = new Set(roles.map((r) => r.name.toLowerCase()));
    const merged = [...roles];
    let added = 0;
    for (const dr of DEFAULT_DEPARTMENT_ROLES) {
      if (!existingNames.has(dr.name.toLowerCase()) && deptById.has(dr.departmentId)) {
        merged.push(dr);
        added++;
      }
    }
    onUpdateRoles(merged);
    onToast(
      added > 0
        ? `Restored ${added} standard department role(s).`
        : 'All standard department roles are already present.'
    );
  };

  // --- Assign Staff Modal Handlers ---
  const openAssignStaffModal = (role: DepartmentRole) => {
    setAssigningRole(role);
    setShowAllDeptStaff(false);
    setApplyRoleDefaultGrade(Boolean(role.defaultGradeId));
    const already = new Set(
      employees.filter((e) => e.roleId === role.id).map((e) => e.id)
    );
    setSelectedEmpIds(already);
  };

  const handleConfirmAssignStaff = () => {
    if (!assigningRole) return;
    const roleDeptName = deptById.get(assigningRole.departmentId)?.name;
    const defGrade = assigningRole.defaultGradeId ? gradeById.get(assigningRole.defaultGradeId) : undefined;
    let updatedCount = 0;

    for (const emp of employees) {
      const isSelected = selectedEmpIds.has(emp.id);
      if (isSelected) {
        const shouldApplyGrade = Boolean(applyRoleDefaultGrade && defGrade);
        if (shouldApplyGrade && defGrade) {
          const bd = calculateGradeSalaryBreakdown(
            defGrade.defaultSalary,
            defGrade.defaultAllowance,
            defGrade,
            globalStatutory,
            0
          );
          onUpdateEmployee({
            ...emp,
            department: roleDeptName || emp.department,
            role: assigningRole.name,
            roleId: assigningRole.id,
            gradeId: defGrade.id,
            gradeName: defGrade.name,
            salary: defGrade.defaultSalary,
            allowance: defGrade.defaultAllowance,
            deduction: bd.totalDeductions,
            netPay: bd.netPay,
            salaryOverride: false,
            individualAdjustment: 0,
            individualAdjustmentReason: undefined,
          });
        } else {
          onUpdateEmployee({
            ...emp,
            department: roleDeptName || emp.department,
            role: assigningRole.name,
            roleId: assigningRole.id,
          });
        }
        updatedCount++;
      } else if (emp.roleId === assigningRole.id) {
        onUpdateEmployee({ ...emp, roleId: undefined });
      }
    }

    onToast(`Assigned "${assigningRole.name}" to ${updatedCount} employee(s).`);
    setAssigningRole(null);
  };

  const bulkAvailableGrades = bulkDeptName ? getGradesForDept(bulkDeptName) : grades;

  return (
    <div className="space-y-5 font-sans">
      {/* Header Banner */}
      <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-xs flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4">
        <div className="flex items-start gap-3">
          <div className="p-2.5 bg-[#eef4fb] text-[#0b74f0] rounded-xl shrink-0">
            <Briefcase className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-sm font-black text-[#082458] uppercase tracking-tight">
              Employee Salary Allocation & Role Management
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Auto-apply predefined salary structures by department and grade, make individual adjustments when needed, and manage department-linked roles with permissions and responsibilities.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() =>
              subTab === 'allocations'
                ? exportSalaryAllocationsCsv(employees, departments, grades, roles, globalStatutory)
                : exportDepartmentRolesCsv(roles, departments, grades)
            }
            className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-[#082458] rounded-lg text-xs font-bold flex items-center gap-1.5 transition cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" /> Export CSV
          </button>
          {subTab === 'roles' && (
            <>
              <button
                type="button"
                onClick={handleRestoreDefaultRoles}
                className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-bold flex items-center gap-1.5 transition cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" /> Restore Defaults
              </button>
              <button
                type="button"
                onClick={openNewRoleModal}
                className="px-3.5 py-1.5 bg-[#0b74f0] hover:bg-[#005be0] text-white rounded-lg text-xs font-bold flex items-center gap-1.5 shadow-sm transition cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> New Department Role
              </button>
            </>
          )}
          {subTab === 'allocations' && onOpenDeptGradeTab && (
            <button
              type="button"
              onClick={onOpenDeptGradeTab}
              className="px-3.5 py-1.5 bg-[#041845] hover:bg-[#082458] text-white rounded-lg text-xs font-bold flex items-center gap-1.5 shadow-sm transition cursor-pointer"
            >
              <Layers className="w-3.5 h-3.5 text-[#16c2ff]" /> Manage Grades
            </button>
          )}
        </div>
      </div>

      {/* Sub-Tabs */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
        <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl">
          <button
            type="button"
            onClick={() => setSubTab('allocations')}
            className={`px-3.5 py-2 rounded-lg text-xs font-bold flex items-center gap-1.5 transition cursor-pointer ${
              subTab === 'allocations'
                ? 'bg-white text-[#082458] shadow-xs'
                : 'text-slate-500 hover:text-[#082458]'
            }`}
          >
            <Sliders className="w-3.5 h-3.5 text-[#0b74f0]" /> Salary Allocation ({employees.length})
          </button>
          <button
            type="button"
            onClick={() => setSubTab('roles')}
            className={`px-3.5 py-2 rounded-lg text-xs font-bold flex items-center gap-1.5 transition cursor-pointer ${
              subTab === 'roles'
                ? 'bg-white text-[#082458] shadow-xs'
                : 'text-slate-500 hover:text-[#082458]'
            }`}
          >
            <Shield className="w-3.5 h-3.5 text-[#0b74f0]" /> Department Roles ({roles.length})
          </button>
        </div>

        <div className="text-[11px] font-semibold text-slate-500">
          {subTab === 'allocations'
            ? `${allocationStats.standardCount} Grade Standard • ${allocationStats.adjustedCount} Adjusted • ${allocationStats.unassignedCount} Unassigned`
            : `${roles.filter((r) => r.status === 'Active').length} active role(s) linked across ${departments.length} department(s)`}
        </div>
      </div>

      {/* ===================== SUB-TAB 1: SALARY ALLOCATION ===================== */}
      {subTab === 'allocations' && (
        <div className="space-y-5">
          {/* KPI Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
            <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs">
              <span className="text-[10px] font-extrabold uppercase text-slate-400 block">Grade Standard</span>
              <span className="text-xl font-black text-emerald-700 font-mono mt-0.5 block">
                {allocationStats.standardCount}
              </span>
              <span className="text-[10px] text-slate-500">Matched to predefined scale</span>
            </div>
            <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs">
              <span className="text-[10px] font-extrabold uppercase text-slate-400 block">Individual Overrides</span>
              <span className="text-xl font-black text-amber-600 font-mono mt-0.5 block">
                {allocationStats.adjustedCount}
              </span>
              <span className="text-[10px] text-slate-500">Custom base or +/- adjustment</span>
            </div>
            <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs">
              <span className="text-[10px] font-extrabold uppercase text-slate-400 block">Allocated Base / Mo</span>
              <span className="text-xl font-black text-[#082458] font-mono mt-0.5 block">
                {formatINR(allocationStats.totalBase)}
              </span>
              <span className="text-[10px] text-slate-500">{employees.length} employee(s) total</span>
            </div>
            <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs">
              <span className="text-[10px] font-extrabold uppercase text-slate-400 block">Est. Net Allocation / Mo</span>
              <span className="text-xl font-black text-[#0b74f0] font-mono mt-0.5 block">
                {formatINR(allocationStats.totalNet)}
              </span>
              <span className="text-[10px] text-slate-500">After components & statutory</span>
            </div>
          </div>

          {/* Bulk Department Allocation Control Bar */}
          <div className="bg-gradient-to-r from-[#041845] to-[#082458] text-white rounded-2xl p-4 shadow-sm flex flex-col xl:flex-row items-start xl:items-center justify-between gap-4">
            <div className="space-y-0.5">
              <span className="text-[10px] font-black uppercase tracking-widest text-[#16c2ff] flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5" /> Bulk Department Salary Allocation
              </span>
              <p className="text-xs text-sky-100/85">
                Apply a grade's predefined salary structure to every employee in a department at once.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 w-full xl:w-auto">
              <select
                value={bulkDeptName}
                onChange={(e) => {
                  const nextD = e.target.value;
                  setBulkDeptName(nextD);
                  const avail = getGradesForDept(nextD);
                  if (!avail.some((g) => g.id === bulkGradeId)) {
                    setBulkGradeId(avail[0]?.id || '');
                  }
                }}
                className="bg-white/10 border border-white/20 text-white rounded-lg px-3 py-2 text-xs font-bold focus:outline-none"
              >
                {activeDepartmentNames.map((d) => (
                  <option key={d} value={d} className="text-[#082458]">
                    {d} ({employees.filter((e) => e.department === d).length})
                  </option>
                ))}
              </select>

              <ArrowRight className="w-4 h-4 text-[#16c2ff] hidden sm:block shrink-0" />

              <select
                value={bulkGradeId}
                onChange={(e) => setBulkGradeId(e.target.value)}
                className="bg-white/10 border border-white/20 text-white rounded-lg px-3 py-2 text-xs font-bold focus:outline-none"
              >
                {bulkAvailableGrades.map((g) => (
                  <option key={g.id} value={g.id} className="text-[#082458]">
                    {g.code} — {g.name} ({formatINR(g.defaultSalary)})
                  </option>
                ))}
              </select>

              <label className="flex items-center gap-1.5 text-[11px] text-sky-100 cursor-pointer select-none px-1">
                <input
                  type="checkbox"
                  checked={bulkPreserveOverrides}
                  onChange={(e) => setBulkPreserveOverrides(e.target.checked)}
                  className="rounded accent-[#16c2ff]"
                />
                Preserve overrides
              </label>

              <button
                type="button"
                onClick={handleBulkApplyDeptGrade}
                className="px-4 py-2 bg-[#0b74f0] hover:bg-[#16c2ff] hover:text-[#041845] text-white rounded-lg text-xs font-extrabold transition shadow-sm cursor-pointer shrink-0"
              >
                Apply to Department
              </button>
            </div>
          </div>

          {/* Allocation Filters */}
          <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="relative flex-1 min-w-[220px] max-w-sm">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="text"
                  value={allocSearch}
                  onChange={(e) => setAllocSearch(e.target.value)}
                  placeholder="Search employee, ID, role, or department..."
                  className="w-full pl-8.5 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:bg-white focus:outline-none focus:border-[#0b74f0]"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2 text-xs">
                <select
                  value={allocDeptFilter}
                  onChange={(e) => setAllocDeptFilter(e.target.value)}
                  className="bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs font-bold text-[#082458]"
                >
                  <option value="ALL">All Departments</option>
                  {activeDepartmentNames.map((d) => (
                    <option key={d} value={d}>{d}</option>
                  ))}
                </select>

                <select
                  value={allocGradeFilter}
                  onChange={(e) => setAllocGradeFilter(e.target.value)}
                  className="bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs font-bold text-[#082458]"
                >
                  <option value="ALL">All Grades</option>
                  <option value="NONE">Unassigned Only</option>
                  {grades.map((g) => (
                    <option key={g.id} value={g.id}>{g.code} — {g.name}</option>
                  ))}
                </select>

                <select
                  value={allocStatusFilter}
                  onChange={(e) => setAllocStatusFilter(e.target.value as any)}
                  className="bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs font-bold text-[#082458]"
                >
                  <option value="ALL">All Statuses</option>
                  <option value="standard">Grade Standard</option>
                  <option value="adjusted">Individual Adjusted</option>
                  <option value="unassigned">Unassigned</option>
                </select>
              </div>
            </div>

            {/* Allocation Table */}
            <div className="overflow-x-auto rounded-xl border border-slate-200">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-500 font-extrabold uppercase text-[9px] border-b border-slate-200">
                  <tr>
                    <th className="p-3">Employee</th>
                    <th className="p-3">Department</th>
                    <th className="p-3">Linked Role</th>
                    <th className="p-3">Assigned Grade</th>
                    <th className="p-3 text-right">Base + Allow.</th>
                    <th className="p-3 text-right">Indiv. Adj.</th>
                    <th className="p-3 text-right">Est. Net / Mo</th>
                    <th className="p-3 text-center">Status</th>
                    <th className="p-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredAllocEmployees.length === 0 ? (
                    <tr>
                      <td colSpan={9} className="text-center py-10 text-slate-400 italic">
                        No employees match the current filters.
                      </td>
                    </tr>
                  ) : (
                    filteredAllocEmployees.map((emp) => {
                      const state = getAllocationState(emp);
                      const deptGrades = getGradesForDept(emp.department);
                      const deptRoles = getRolesForDept(emp.department);
                      const matchedRole = resolveRoleForEmployee(emp, roles, departments);
                      const indivAdj = Number(emp.individualAdjustment) || 0;

                      return (
                        <tr key={emp.id} className="hover:bg-slate-50/70 transition">
                          <td className="p-3">
                            <span className="font-extrabold text-[#082458] block">{emp.name}</span>
                            <span className="text-[10px] font-mono text-slate-400">{emp.id}</span>
                          </td>

                          <td className="p-3">
                            <select
                              value={emp.department}
                              onChange={(e) => handleInlineDeptChange(emp, e.target.value)}
                              className="bg-white border border-slate-200 rounded-lg px-2 py-1 text-[11px] font-semibold text-[#082458] max-w-[155px]"
                            >
                              {activeDepartmentNames.map((d) => (
                                <option key={d} value={d}>{d}</option>
                              ))}
                            </select>
                          </td>

                          <td className="p-3">
                            <select
                              value={matchedRole?.id || ''}
                              onChange={(e) => handleInlineRoleChange(emp, e.target.value)}
                              className="bg-white border border-slate-200 rounded-lg px-2 py-1 text-[11px] font-semibold text-[#082458] max-w-[170px]"
                            >
                              <option value="">{emp.role || 'Select Role...'}</option>
                              {deptRoles.map((r) => (
                                <option key={r.id} value={r.id}>
                                  {r.name}
                                </option>
                              ))}
                            </select>
                            {matchedRole && (
                              <span className="block text-[9.5px] text-[#0b74f0] font-semibold mt-0.5">
                                {Object.values(matchedRole.permissions).filter(Boolean).length}/9 perms • {matchedRole.responsibilities.length} duties
                              </span>
                            )}
                          </td>

                          <td className="p-3">
                            <select
                              value={state.grade?.id || ''}
                              onChange={(e) => handleInlineGradeChange(emp, e.target.value)}
                              className={`border rounded-lg px-2 py-1 text-[11px] font-bold max-w-[165px] ${
                                state.grade
                                  ? 'bg-[#eef4fb] border-[#0b74f0]/30 text-[#082458]'
                                  : 'bg-amber-50 border-amber-200 text-amber-800'
                              }`}
                            >
                              <option value="">— No Grade —</option>
                              {deptGrades.map((g) => (
                                <option key={g.id} value={g.id}>
                                  {g.code} — {g.name}
                                </option>
                              ))}
                            </select>
                            {state.grade && !state.bd.isWithinScale && (
                              <span className="flex items-center gap-0.5 text-[9.5px] text-amber-600 font-semibold mt-0.5">
                                <AlertCircle className="w-3 h-3" /> {state.bd.scaleMessage}
                              </span>
                            )}
                          </td>

                          <td className="p-3 text-right font-mono">
                            <span className="font-bold text-[#082458] block">{formatINR(emp.salary)}</span>
                            <span className="text-[10px] text-emerald-700">+{formatINR(emp.allowance)}</span>
                          </td>

                          <td className="p-3 text-right font-mono">
                            {indivAdj !== 0 ? (
                              <div>
                                <span
                                  className={`font-bold ${indivAdj > 0 ? 'text-emerald-700' : 'text-rose-600'}`}
                                >
                                  {indivAdj > 0 ? '+' : ''}{formatINR(indivAdj)}
                                </span>
                                {emp.individualAdjustmentReason && (
                                  <span
                                    className="block text-[9.5px] text-slate-400 font-sans truncate max-w-[110px] ml-auto"
                                    title={emp.individualAdjustmentReason}
                                  >
                                    {emp.individualAdjustmentReason}
                                  </span>
                                )}
                              </div>
                            ) : (
                              <span className="text-slate-300">—</span>
                            )}
                          </td>

                          <td className="p-3 text-right font-mono">
                            <span className="font-black text-emerald-700 text-xs block">
                              {formatINR(state.bd.netPay)}
                            </span>
                            {state.grade && state.deltaVsStandard !== 0 && (
                              <span
                                className={`text-[9.5px] font-bold ${
                                  state.deltaVsStandard > 0 ? 'text-[#0b74f0]' : 'text-amber-600'
                                }`}
                              >
                                {state.deltaVsStandard > 0 ? '+' : ''}{formatINR(state.deltaVsStandard)} vs {state.grade.code}
                              </span>
                            )}
                          </td>

                          <td className="p-3 text-center">
                            {state.status === 'standard' && (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[9.5px] font-black uppercase">
                                <CheckCircle2 className="w-3 h-3" /> Standard
                              </span>
                            )}
                            {state.status === 'adjusted' && (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200 text-[9.5px] font-black uppercase">
                                Adjusted
                              </span>
                            )}
                            {state.status === 'unassigned' && (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-slate-100 text-slate-500 border border-slate-200 text-[9.5px] font-black uppercase">
                                No Grade
                              </span>
                            )}
                          </td>

                          <td className="p-3 text-right">
                            <div className="flex items-center justify-end gap-1">
                              <button
                                type="button"
                                onClick={() => openAdjustmentModal(emp)}
                                className="px-2.5 py-1 bg-[#eef4fb] hover:bg-[#dceafb] text-[#082458] border border-[#0b74f0]/25 rounded-lg text-[10.5px] font-bold flex items-center gap-1 transition cursor-pointer"
                                title="Adjust base, allowance, or add individual salary adjustment"
                              >
                                <Sliders className="w-3 h-3 text-[#0b74f0]" /> Adjust
                              </button>
                              {state.status === 'adjusted' && state.grade && (
                                <button
                                  type="button"
                                  onClick={() => handleResetEmpToGrade(emp)}
                                  className="p-1.5 bg-slate-50 hover:bg-slate-100 text-slate-600 border border-slate-200 rounded-lg transition cursor-pointer"
                                  title={`Reset to ${state.grade.code} defaults`}
                                >
                                  <RotateCcw className="w-3 h-3" />
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ===================== SUB-TAB 2: DEPARTMENT ROLES ===================== */}
      {subTab === 'roles' && (
        <div className="space-y-4">
          {/* Filter Bar */}
          <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs flex flex-col md:flex-row justify-between items-stretch md:items-center gap-3">
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
              <button
                type="button"
                onClick={() => setRoleDeptFilter('ALL')}
                className={`px-3 py-1.5 rounded-lg text-[11px] font-bold whitespace-nowrap transition cursor-pointer ${
                  roleDeptFilter === 'ALL'
                    ? 'bg-[#041845] text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                All Departments ({roles.length})
              </button>
              {departments.map((d) => {
                const count = roles.filter((r) => r.departmentId === d.id).length;
                return (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => setRoleDeptFilter(d.id)}
                    className={`px-3 py-1.5 rounded-lg text-[11px] font-bold whitespace-nowrap transition cursor-pointer ${
                      roleDeptFilter === d.id
                        ? 'bg-[#0b74f0] text-white'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    {d.name} ({count})
                  </button>
                );
              })}
            </div>

            <div className="relative w-full md:w-64 shrink-0">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                value={roleSearch}
                onChange={(e) => setRoleSearch(e.target.value)}
                placeholder="Search roles or duties..."
                className="w-full pl-8.5 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:bg-white focus:outline-none focus:border-[#0b74f0]"
              />
            </div>
          </div>

          {/* Roles Cards Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {filteredRoles.map((role) => {
              const dept = deptById.get(role.departmentId);
              const defGrade = role.defaultGradeId ? gradeById.get(role.defaultGradeId) : undefined;
              const enabledPerms = PERMISSION_META.filter((p) => role.permissions[p.key]);
              const assignedCount = employees.filter(
                (e) =>
                  e.roleId === role.id ||
                  (!e.roleId && e.role.toLowerCase() === role.name.toLowerCase())
              ).length;

              return (
                <div
                  key={role.id}
                  className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs flex flex-col justify-between gap-3 hover:border-[#0b74f0]/40 transition"
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="px-2 py-0.5 rounded-md bg-[#041845] text-[#16c2ff] text-[10px] font-black font-mono">
                            {role.code}
                          </span>
                          <h4 className="text-sm font-black text-[#082458]">{role.name}</h4>
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-100 text-slate-700 text-[10px] font-bold">
                            <Building2 className="w-3 h-3 text-[#0b74f0]" /> {dept?.name || 'Unlinked'}
                          </span>
                          {defGrade && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#eef4fb] text-[#0b74f0] text-[10px] font-mono font-bold">
                              {defGrade.code} • {formatINR(defGrade.defaultSalary)}
                            </span>
                          )}
                        </div>
                      </div>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[9px] font-black uppercase shrink-0 ${
                          role.status === 'Active'
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'bg-slate-100 text-slate-500'
                        }`}
                      >
                        {role.status}
                      </span>
                    </div>

                    {role.description && (
                      <p className="text-[11px] text-slate-500 leading-relaxed">{role.description}</p>
                    )}

                    {/* Responsibilities */}
                    <div className="bg-slate-50 border border-slate-200/70 rounded-xl p-3 space-y-1.5">
                      <span className="text-[9.5px] font-black uppercase tracking-wider text-slate-400 block">
                        Key Responsibilities ({role.responsibilities.length})
                      </span>
                      {role.responsibilities.length === 0 ? (
                        <span className="text-[10.5px] text-slate-400 italic">No responsibilities added yet.</span>
                      ) : (
                        <ul className="space-y-1 text-[11px] text-slate-700">
                          {role.responsibilities.slice(0, 3).map((resp, idx) => (
                            <li key={idx} className="flex items-start gap-1.5">
                              <span className="w-1.5 h-1.5 rounded-full bg-[#0b74f0] mt-1.5 shrink-0" />
                              <span className="leading-snug">{resp}</span>
                            </li>
                          ))}
                          {role.responsibilities.length > 3 && (
                            <li className="text-[10px] text-slate-400 italic pl-3">
                              +{role.responsibilities.length - 3} more responsibility item(s)
                            </li>
                          )}
                        </ul>
                      )}
                    </div>

                    {/* Permissions */}
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between">
                        <span className="text-[9.5px] font-black uppercase tracking-wider text-slate-400">
                          Access Permissions
                        </span>
                        <span className="text-[10px] font-mono font-bold text-[#0b74f0]">
                          {enabledPerms.length} / 9 Modules
                        </span>
                      </div>
                      <div className="flex flex-wrap gap-1">
                        {enabledPerms.length === 0 ? (
                          <span className="text-[10px] text-slate-400 italic">No modules granted</span>
                        ) : (
                          enabledPerms.map((p) => (
                            <span
                              key={p.key}
                              className="px-2 py-0.5 rounded bg-[#eef4fb] border border-[#0b74f0]/20 text-[#082458] text-[9.5px] font-bold"
                            >
                              {p.shortLabel}
                            </span>
                          ))
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Card Footer */}
                  <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                    <span className="text-[10.5px] font-semibold text-slate-500 flex items-center gap-1">
                      <Users className="w-3.5 h-3.5 text-slate-400" /> {assignedCount} staff
                    </span>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => openAssignStaffModal(role)}
                        className="px-2.5 py-1.5 bg-[#041845] hover:bg-[#082458] text-white rounded-lg text-[10.5px] font-bold flex items-center gap-1 transition cursor-pointer"
                      >
                        <UserCheck className="w-3 h-3 text-[#16c2ff]" /> Assign
                      </button>
                      <button
                        type="button"
                        onClick={() => openEditRoleModal(role)}
                        className="p-1.5 bg-[#eef4fb] hover:bg-[#dceafb] text-[#082458] rounded-lg transition cursor-pointer"
                        title="Edit Role"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDuplicateRole(role)}
                        className="p-1.5 bg-slate-50 hover:bg-slate-100 text-slate-600 border border-slate-200 rounded-lg transition cursor-pointer"
                        title="Duplicate Role"
                      >
                        <Copy className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteRole(role)}
                        className="p-1.5 bg-rose-50 hover:bg-rose-100 text-rose-600 border border-rose-100 rounded-lg transition cursor-pointer"
                        title="Delete Role"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}

            {filteredRoles.length === 0 && (
              <div className="col-span-full bg-white rounded-2xl border border-dashed border-slate-300 p-10 text-center space-y-2">
                <Shield className="w-7 h-7 text-slate-300 mx-auto" />
                <p className="text-xs font-bold text-slate-600">No roles match this department filter.</p>
                <button
                  type="button"
                  onClick={openNewRoleModal}
                  className="px-3.5 py-1.5 bg-[#0b74f0] text-white rounded-lg text-xs font-bold cursor-pointer"
                >
                  + Create Department Role
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ===================== MODAL: INDIVIDUAL SALARY ADJUSTMENT ===================== */}
      {adjustingEmp && (
        <div className="fixed inset-0 bg-[#031338]/60 backdrop-blur-xs flex items-center justify-center z-50 p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl max-w-2xl w-full p-6 border border-slate-100 shadow-2xl my-8 max-h-[92vh] overflow-y-auto space-y-4">
            <div className="flex items-start justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-sm font-black text-[#082458] uppercase tracking-tight">
                  Allocate Salary — {adjustingEmp.name}
                </h3>
                <p className="text-xs text-slate-400">
                  Apply predefined department & grade salary structure or enter individual adjustments ({adjustingEmp.id}).
                </p>
              </div>
              <button
                type="button"
                onClick={() => setAdjustingEmpId(null)}
                className="p-1 text-slate-400 hover:text-[#082458] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveAdjustment} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[10px] font-extrabold text-slate-500 uppercase mb-1">Department</label>
                  <select
                    value={adjDept}
                    onChange={(e) => {
                      const nextD = e.target.value;
                      setAdjDept(nextD);
                      const availG = getGradesForDept(nextD);
                      if (adjGradeId && !availG.some((g) => g.id === adjGradeId)) {
                        setAdjGradeId(availG[0]?.id || '');
                        if (availG[0]) {
                          setAdjBaseSalary(availG[0].defaultSalary);
                          setAdjAllowance(availG[0].defaultAllowance);
                        }
                      }
                      const availR = getRolesForDept(nextD);
                      if (adjRoleId && !availR.some((r) => r.id === adjRoleId)) {
                        setAdjRoleId('');
                      }
                    }}
                    className="w-full border border-slate-200 rounded-lg p-2 text-xs bg-white font-semibold"
                  >
                    {activeDepartmentNames.map((d) => (
                      <option key={d} value={d}>{d}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[10px] font-extrabold text-slate-500 uppercase mb-1">Department Role</label>
                  <select
                    value={adjRoleId}
                    onChange={(e) => setAdjRoleId(e.target.value)}
                    className="w-full border border-slate-200 rounded-lg p-2 text-xs bg-white font-semibold"
                  >
                    <option value="">Keep Custom ({adjustingEmp.role})</option>
                    {getRolesForDept(adjDept).map((r) => (
                      <option key={r.id} value={r.id}>{r.name}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-[10px] font-extrabold text-slate-500 uppercase">Salary Grade</label>
                    {adjSelectedGrade && (
                      <button
                        type="button"
                        onClick={() => {
                          setAdjBaseSalary(adjSelectedGrade.defaultSalary);
                          setAdjAllowance(adjSelectedGrade.defaultAllowance);
                          setAdjAmount(0);
                          setAdjReason('');
                        }}
                        className="text-[9.5px] font-bold text-[#0b74f0] hover:underline cursor-pointer"
                      >
                        Reset to Grade
                      </button>
                    )}
                  </div>
                  <select
                    value={adjGradeId}
                    onChange={(e) => {
                      const id = e.target.value;
                      setAdjGradeId(id);
                      const picked = gradeById.get(id);
                      if (picked) {
                        setAdjBaseSalary(picked.defaultSalary);
                        setAdjAllowance(picked.defaultAllowance);
                      }
                    }}
                    className="w-full border border-[#0b74f0]/40 rounded-lg p-2 text-xs bg-[#eef4fb] font-bold text-[#082458]"
                  >
                    <option value="">Custom (No Grade)</option>
                    {getGradesForDept(adjDept).map((g) => (
                      <option key={g.id} value={g.id}>{g.code} — {g.name}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[10px] font-extrabold text-slate-500 uppercase mb-1">Base Salary (INR)</label>
                  <input
                    type="number"
                    min={0}
                    required
                    value={adjBaseSalary}
                    onChange={(e) => setAdjBaseSalary(Number(e.target.value))}
                    className="w-full border border-slate-200 rounded-lg p-2 text-xs font-mono font-bold"
                  />
                  {adjSelectedGrade && (
                    <span className={`text-[9.5px] mt-1 block font-semibold ${adjPreview.isWithinScale ? 'text-slate-400' : 'text-amber-600'}`}>
                      {adjPreview.isWithinScale
                        ? `Scale: ${formatINR(adjSelectedGrade.minSalary)}–${formatINR(adjSelectedGrade.maxSalary)}`
                        : `⚠ ${adjPreview.scaleMessage}`}
                    </span>
                  )}
                </div>

                <div>
                  <label className="block text-[10px] font-extrabold text-slate-500 uppercase mb-1">Monthly Allowance (INR)</label>
                  <input
                    type="number"
                    min={0}
                    value={adjAllowance}
                    onChange={(e) => setAdjAllowance(Number(e.target.value))}
                    className="w-full border border-slate-200 rounded-lg p-2 text-xs font-mono font-bold"
                  />
                  {adjSelectedGrade && (
                    <span className="text-[9.5px] mt-1 block text-slate-400">
                      Grade default: {formatINR(adjSelectedGrade.defaultAllowance)}
                    </span>
                  )}
                </div>

                <div>
                  <label className="block text-[10px] font-extrabold text-slate-500 uppercase mb-1">
                    Individual Adj. (+/- INR)
                  </label>
                  <input
                    type="number"
                    value={adjAmount}
                    onChange={(e) => setAdjAmount(Number(e.target.value))}
                    placeholder="e.g. 5000 or -2000"
                    className="w-full border border-slate-200 rounded-lg p-2 text-xs font-mono font-bold"
                  />
                  <span className="text-[9.5px] mt-1 block text-slate-400">
                    Positive = bonus/add • Negative = deduct
                  </span>
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-extrabold text-slate-500 uppercase mb-1">
                  Adjustment Reason / Notes
                </label>
                <input
                  type="text"
                  value={adjReason}
                  onChange={(e) => setAdjReason(e.target.value)}
                  placeholder="e.g. Retention bonus, special project lead stipend, advance recovery..."
                  className="w-full border border-slate-200 rounded-lg p-2 text-xs"
                />
              </div>

              {/* Live Allocation Breakdown */}
              <div className="bg-[#eef4fb] border border-[#0b74f0]/20 rounded-xl p-4 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[10px] font-black uppercase tracking-wider text-[#082458]">
                    Live Allocation Breakdown {adjSelectedGrade ? `(${adjSelectedGrade.code})` : '(Standard)'}
                  </span>
                  <div className="flex items-center gap-3 font-mono">
                    {adjStandardPreview && adjPreview.netPay !== adjStandardPreview.netPay && (
                      <span className="text-[10.5px] font-bold text-[#0b74f0]">
                        {adjPreview.netPay > adjStandardPreview.netPay ? '+' : ''}
                        {formatINR(adjPreview.netPay - adjStandardPreview.netPay)} vs Grade Std
                      </span>
                    )}
                    <span className="text-sm font-black text-emerald-700">
                      Net: {formatINR(adjPreview.netPay)}/mo
                    </span>
                  </div>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-center text-[10px]">
                  <div className="bg-white rounded-lg p-2 border border-slate-200/80">
                    <span className="text-slate-400 block font-bold">Basic</span>
                    <span className="font-mono font-extrabold text-[#082458]">{formatINR(adjPreview.basic)}</span>
                  </div>
                  <div className="bg-white rounded-lg p-2 border border-slate-200/80">
                    <span className="text-slate-400 block font-bold">HRA</span>
                    <span className="font-mono font-extrabold text-[#082458]">{formatINR(adjPreview.hra)}</span>
                  </div>
                  <div className="bg-white rounded-lg p-2 border border-slate-200/80">
                    <span className="text-slate-400 block font-bold">Allow. & Earn</span>
                    <span className="font-mono font-extrabold text-emerald-700">
                      +{formatINR(adjPreview.baseAllowance + adjPreview.customEarningsTotal + adjPreview.customAllowancesTotal)}
                    </span>
                  </div>
                  <div className="bg-white rounded-lg p-2 border border-slate-200/80">
                    <span className="text-slate-400 block font-bold">Indiv. Adj.</span>
                    <span className={`font-mono font-extrabold ${adjPreview.individualAdjustment >= 0 ? 'text-[#0b74f0]' : 'text-rose-600'}`}>
                      {adjPreview.individualAdjustment >= 0 ? '+' : ''}{formatINR(adjPreview.individualAdjustment)}
                    </span>
                  </div>
                  <div className="bg-white rounded-lg p-2 border border-slate-200/80">
                    <span className="text-slate-400 block font-bold">Total Ded.</span>
                    <span className="font-mono font-extrabold text-rose-600">-{formatINR(adjPreview.totalDeductions)}</span>
                  </div>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setAdjustingEmpId(null)}
                  className="px-4 py-2 border border-slate-200 text-slate-700 rounded-lg text-xs font-bold hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-[#0b74f0] hover:bg-[#005be0] text-white rounded-lg text-xs font-bold shadow-sm cursor-pointer"
                >
                  Save Allocation
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ===================== MODAL: CREATE / EDIT DEPARTMENT ROLE ===================== */}
      {isRoleModalOpen && (
        <div className="fixed inset-0 bg-[#031338]/60 backdrop-blur-xs flex items-center justify-center z-50 p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl max-w-3xl w-full p-6 border border-slate-100 shadow-2xl my-8 max-h-[92vh] overflow-y-auto">
            <div className="flex items-start justify-between pb-3 border-b border-slate-100">
              <div>
                <h3 className="text-sm font-black text-[#082458] uppercase tracking-tight">
                  {editingRoleId ? `Edit Department Role — ${rName}` : 'Create Department-Linked Role'}
                </h3>
                <p className="text-xs text-slate-400">
                  Link the role to a department, assign a default grade scale, and define its responsibilities and CRM access permissions.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsRoleModalOpen(false)}
                className="p-1 text-slate-400 hover:text-[#082458] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveRole} className="space-y-4 pt-4">
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-[10px] font-extrabold text-slate-500 uppercase mb-1">Role Name *</label>
                  <input
                    type="text"
                    required
                    value={rName}
                    onChange={(e) => setRName(e.target.value)}
                    placeholder="e.g. Regional Sales Lead"
                    className="w-full border border-slate-200 rounded-lg p-2 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-extrabold text-slate-500 uppercase mb-1">Code *</label>
                  <input
                    type="text"
                    required
                    maxLength={10}
                    value={rCode}
                    onChange={(e) => setRCode(e.target.value.toUpperCase())}
                    placeholder="SLS-RL"
                    className="w-full border border-slate-200 rounded-lg p-2 text-xs font-mono uppercase"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-extrabold text-slate-500 uppercase mb-1">Status</label>
                  <select
                    value={rStatus}
                    onChange={(e) => setRStatus(e.target.value as 'Active' | 'Inactive')}
                    className="w-full border border-slate-200 rounded-lg p-2 text-xs bg-white font-bold"
                  >
                    <option value="Active">Active</option>
                    <option value="Inactive">Inactive</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[10px] font-extrabold text-slate-500 uppercase mb-1">
                    Linked Department *
                  </label>
                  <select
                    required
                    value={rDeptId}
                    onChange={(e) => {
                      const nextId = e.target.value;
                      setRDeptId(nextId);
                      const pickedGrade = rDefaultGradeId ? gradeById.get(rDefaultGradeId) : undefined;
                      if (pickedGrade?.departmentId && pickedGrade.departmentId !== nextId) {
                        setRDefaultGradeId('');
                      }
                    }}
                    className="w-full border border-slate-200 rounded-lg p-2 text-xs bg-white font-semibold"
                  >
                    <option value="">Select department...</option>
                    {departments.map((d) => (
                      <option key={d.id} value={d.id}>{d.name} ({d.code})</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[10px] font-extrabold text-slate-500 uppercase mb-1">
                    Default Salary Grade (Optional)
                  </label>
                  <select
                    value={rDefaultGradeId}
                    onChange={(e) => setRDefaultGradeId(e.target.value)}
                    className="w-full border border-[#0b74f0]/40 rounded-lg p-2 text-xs bg-[#eef4fb]/60 font-bold text-[#082458]"
                  >
                    <option value="">No default grade</option>
                    {grades
                      .filter((g) => g.status === 'Active' && (!g.departmentId || g.departmentId === rDeptId))
                      .map((g) => (
                        <option key={g.id} value={g.id}>
                          {g.code} — {g.name} ({formatINR(g.defaultSalary)})
                        </option>
                      ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-extrabold text-slate-500 uppercase mb-1">Role Description</label>
                <input
                  type="text"
                  value={rDesc}
                  onChange={(e) => setRDesc(e.target.value)}
                  placeholder="Summary of role mandate and reporting expectations..."
                  className="w-full border border-slate-200 rounded-lg p-2 text-xs"
                />
              </div>

              {/* Responsibilities Builder */}
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 space-y-2.5">
                <label className="text-[10px] font-black uppercase tracking-wider text-[#082458] block">
                  Responsibilities & Key Duties ({rResponsibilities.length})
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={respDraft}
                    onChange={(e) => setRespDraft(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddResponsibility();
                      }
                    }}
                    placeholder="Add a responsibility (e.g. Review daily pipeline and approve discounts)..."
                    className="flex-1 bg-white border border-slate-200 rounded-lg px-3 py-1.5 text-xs"
                  />
                  <button
                    type="button"
                    onClick={handleAddResponsibility}
                    className="px-3 py-1.5 bg-[#041845] hover:bg-[#082458] text-white rounded-lg text-xs font-bold cursor-pointer"
                  >
                    + Add
                  </button>
                </div>
                {rResponsibilities.length > 0 && (
                  <ul className="space-y-1.5 max-h-36 overflow-y-auto pr-1">
                    {rResponsibilities.map((item, idx) => (
                      <li
                        key={idx}
                        className="flex items-center justify-between gap-2 bg-white border border-slate-200 rounded-lg px-3 py-1.5 text-xs text-slate-700"
                      >
                        <span>{item}</span>
                        <button
                          type="button"
                          onClick={() => setRResponsibilities((prev) => prev.filter((_, i) => i !== idx))}
                          className="text-slate-400 hover:text-rose-600 cursor-pointer shrink-0"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              {/* Access Permissions Matrix */}
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="text-[10px] font-black uppercase tracking-wider text-[#082458]">
                    Access Permissions ({Object.values(rPermissions).filter(Boolean).length} / 9 Enabled)
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() => applyPermissionPreset('lead')}
                      className="px-2 py-1 rounded bg-[#eef4fb] text-[#0b74f0] text-[10px] font-bold hover:bg-[#dceafb] cursor-pointer"
                    >
                      Dept Lead Preset
                    </button>
                    <button
                      type="button"
                      onClick={() => applyPermissionPreset('staff')}
                      className="px-2 py-1 rounded bg-slate-100 text-slate-700 text-[10px] font-bold hover:bg-slate-200 cursor-pointer"
                    >
                      Staff Preset
                    </button>
                    <button
                      type="button"
                      onClick={() => applyPermissionPreset('readonly')}
                      className="px-2 py-1 rounded bg-slate-100 text-slate-700 text-[10px] font-bold hover:bg-slate-200 cursor-pointer"
                    >
                      Read Only
                    </button>
                    <button
                      type="button"
                      onClick={() => applyPermissionPreset('clear')}
                      className="px-2 py-1 rounded bg-rose-50 text-rose-600 text-[10px] font-bold hover:bg-rose-100 cursor-pointer"
                    >
                      Clear
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {PERMISSION_META.map((perm) => {
                    const checked = rPermissions[perm.key];
                    return (
                      <label
                        key={perm.key}
                        className={`flex items-start gap-2.5 p-2.5 rounded-xl border cursor-pointer transition select-none ${
                          checked
                            ? 'bg-[#eef4fb] border-[#0b74f0]/40 text-[#082458]'
                            : 'bg-white border-slate-200 text-slate-500 hover:bg-slate-50'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() =>
                            setRPermissions((prev) => ({
                              ...prev,
                              [perm.key]: !prev[perm.key],
                            }))
                          }
                          className="mt-0.5 rounded accent-[#0b74f0]"
                        />
                        <div className="min-w-0">
                          <span className="text-[11px] font-bold block leading-tight">{perm.shortLabel}</span>
                          <span className="text-[9.5px] text-slate-400 block leading-tight mt-0.5">
                            {perm.description}
                          </span>
                        </div>
                      </label>
                    );
                  })}
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsRoleModalOpen(false)}
                  className="px-4 py-2 border border-slate-200 text-slate-700 rounded-lg text-xs font-bold hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-[#0b74f0] hover:bg-[#005be0] text-white rounded-lg text-xs font-bold shadow-sm cursor-pointer"
                >
                  {editingRoleId ? 'Save Role Changes' : 'Create Department Role'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ===================== MODAL: ASSIGN STAFF TO ROLE ===================== */}
      {assigningRole && (
        <div className="fixed inset-0 bg-[#031338]/60 backdrop-blur-xs flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 border border-slate-100 shadow-2xl space-y-4">
            <div className="flex items-start justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-sm font-black text-[#082458] uppercase tracking-tight">
                  Assign Staff — {assigningRole.name}
                </h3>
                <p className="text-xs text-slate-400">
                  Linked Department: <strong>{deptById.get(assigningRole.departmentId)?.name || 'Department'}</strong>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setAssigningRole(null)}
                className="p-1 text-slate-400 hover:text-[#082458] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex items-center justify-between gap-2 text-xs">
              <label className="flex items-center gap-1.5 text-slate-600 font-semibold cursor-pointer">
                <input
                  type="checkbox"
                  checked={showAllDeptStaff}
                  onChange={(e) => setShowAllDeptStaff(e.target.checked)}
                  className="rounded accent-[#0b74f0]"
                />
                Show employees from all departments
              </label>
              <span className="text-[10.5px] font-bold text-[#0b74f0]">
                {selectedEmpIds.size} selected
              </span>
            </div>

            {assigningRole.defaultGradeId && (
              <label className="flex items-center gap-2 bg-[#eef4fb] border border-[#0b74f0]/20 rounded-xl p-2.5 text-xs text-[#082458] font-semibold cursor-pointer">
                <input
                  type="checkbox"
                  checked={applyRoleDefaultGrade}
                  onChange={(e) => setApplyRoleDefaultGrade(e.target.checked)}
                  className="rounded accent-[#0b74f0]"
                />
                <span>
                  Also apply default grade{' '}
                  <strong>{gradeById.get(assigningRole.defaultGradeId)?.code}</strong> salary structure
                </span>
              </label>
            )}

            <div className="max-h-64 overflow-y-auto border border-slate-200 rounded-xl divide-y divide-slate-100">
              {employees
                .filter((emp) => {
                  if (showAllDeptStaff) return true;
                  const deptName = deptById.get(assigningRole.departmentId)?.name;
                  return emp.department === deptName || selectedEmpIds.has(emp.id);
                })
                .map((emp) => {
                  const checked = selectedEmpIds.has(emp.id);
                  return (
                    <label
                      key={emp.id}
                      className={`flex items-center justify-between gap-3 p-3 cursor-pointer transition ${
                        checked ? 'bg-[#eef4fb]/70' : 'hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-center gap-2.5">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => {
                            setSelectedEmpIds((prev) => {
                              const next = new Set(prev);
                              if (next.has(emp.id)) next.delete(emp.id);
                              else next.add(emp.id);
                              return next;
                            });
                          }}
                          className="rounded accent-[#0b74f0]"
                        />
                        <div>
                          <span className="text-xs font-bold text-[#082458] block">{emp.name}</span>
                          <span className="text-[10px] text-slate-400">
                            {emp.department} • Current: {emp.role}
                          </span>
                        </div>
                      </div>
                      <span className="text-[10px] font-mono text-slate-400">{emp.id}</span>
                    </label>
                  );
                })}
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setAssigningRole(null)}
                className="px-4 py-2 border border-slate-200 text-slate-700 rounded-lg text-xs font-bold hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmAssignStaff}
                className="px-5 py-2 bg-[#041845] hover:bg-[#082458] text-white rounded-lg text-xs font-bold shadow-sm cursor-pointer"
              >
                Save Assignments
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
