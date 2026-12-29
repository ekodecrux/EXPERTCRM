import React, { useMemo, useState } from 'react';
import {
  Building2,
  Layers,
  Plus,
  Edit2,
  Trash2,
  Copy,
  Download,
  RotateCcw,
  CheckCircle2,
  AlertCircle,
  Users,
  Sliders,
  X,
  IndianRupee,
} from 'lucide-react';
import { Department, Employee, GradeSalaryComponent, SalaryGrade } from '../types';
import { StatutoryRates, formatINR } from '../utils/biometricPayroll';
import {
  DEFAULT_DEPARTMENTS,
  DEFAULT_SALARY_GRADES,
  calculateGradeSalaryBreakdown,
  exportSalaryStructureCsv,
} from '../utils/salaryStructure';

interface DepartmentGradeManagerProps {
  departments: Department[];
  grades: SalaryGrade[];
  employees: Employee[];
  globalStatutory: StatutoryRates;
  onUpdateDepartments: (departments: Department[]) => void;
  onRenameDepartmentAcrossEmployees?: (oldName: string, newName: string) => void;
  onUpdateGrades: (grades: SalaryGrade[]) => void;
  onApplyGradeToEmployees?: (grade: SalaryGrade) => void;
  onToast: (msg: string) => void;
}

type StructureSubTab = 'grades' | 'departments';

export default function DepartmentGradeManager({
  departments,
  grades,
  employees,
  globalStatutory,
  onUpdateDepartments,
  onRenameDepartmentAcrossEmployees,
  onUpdateGrades,
  onApplyGradeToEmployees,
  onToast,
}: DepartmentGradeManagerProps) {
  const [subTab, setSubTab] = useState<StructureSubTab>('grades');
  const [deptFilterId, setDeptFilterId] = useState<string>('ALL');

  // Department Modal state
  const [isDeptModalOpen, setIsDeptModalOpen] = useState(false);
  const [editingDeptId, setEditingDeptId] = useState<string | null>(null);
  const [deptName, setDeptName] = useState('');
  const [deptCode, setDeptCode] = useState('');
  const [deptHead, setDeptHead] = useState('');
  const [deptCostCenter, setDeptCostCenter] = useState('');
  const [deptDesc, setDeptDesc] = useState('');
  const [deptStatus, setDeptStatus] = useState<'Active' | 'Inactive'>('Active');

  // Grade Modal state
  const [isGradeModalOpen, setIsGradeModalOpen] = useState(false);
  const [editingGradeId, setEditingGradeId] = useState<string | null>(null);
  const [gCode, setGCode] = useState('');
  const [gName, setGName] = useState('');
  const [gDeptId, setGDeptId] = useState<string>('');
  const [gDesc, setGDesc] = useState('');
  const [gMinSalary, setGMinSalary] = useState<number>(30000);
  const [gDefaultSalary, setGDefaultSalary] = useState<number>(45000);
  const [gMaxSalary, setGMaxSalary] = useState<number>(60000);
  const [gBasicPct, setGBasicPct] = useState<number>(50);
  const [gHraPct, setGHraPct] = useState<number>(25);
  const [gSpecialPct, setGSpecialPct] = useState<number>(25);
  const [gDefaultAllowance, setGDefaultAllowance] = useState<number>(3000);
  const [gUseCustomEpf, setGUseCustomEpf] = useState(false);
  const [gEpfOverride, setGEpfOverride] = useState<number>(globalStatutory.epfRate);
  const [gUseCustomEsi, setGUseCustomEsi] = useState(false);
  const [gEsiOverride, setGEsiOverride] = useState<number>(globalStatutory.esiRate);
  const [gUseCustomTds, setGUseCustomTds] = useState(false);
  const [gTdsOverride, setGTdsOverride] = useState<number>(globalStatutory.tdsRate);
  const [gUseCustomPt, setGUseCustomPt] = useState(false);
  const [gPtOverride, setGPtOverride] = useState<number>(globalStatutory.profTax);
  const [gCustomComponents, setGCustomComponents] = useState<GradeSalaryComponent[]>([]);
  const [gStatus, setGStatus] = useState<'Active' | 'Inactive'>('Active');

  // Inline custom component draft
  const [compName, setCompName] = useState('');
  const [compKind, setCompKind] = useState<GradeSalaryComponent['kind']>('allowance');
  const [compCalcType, setCompCalcType] = useState<GradeSalaryComponent['calcType']>('fixed');
  const [compValue, setCompValue] = useState<string>('1500');

  const deptById = useMemo(() => new Map(departments.map((d) => [d.id, d])), [departments]);

  const filteredGrades = useMemo(() => {
    if (deptFilterId === 'ALL') return grades;
    if (deptFilterId === 'GLOBAL') return grades.filter((g) => !g.departmentId);
    return grades.filter((g) => !g.departmentId || g.departmentId === deptFilterId);
  }, [grades, deptFilterId]);

  const openNewDeptModal = () => {
    setEditingDeptId(null);
    setDeptName('');
    setDeptCode('');
    setDeptHead('');
    setDeptCostCenter('');
    setDeptDesc('');
    setDeptStatus('Active');
    setIsDeptModalOpen(true);
  };

  const openEditDeptModal = (dept: Department) => {
    setEditingDeptId(dept.id);
    setDeptName(dept.name);
    setDeptCode(dept.code);
    setDeptHead(dept.headName || '');
    setDeptCostCenter(dept.costCenter || '');
    setDeptDesc(dept.description || '');
    setDeptStatus(dept.status);
    setIsDeptModalOpen(true);
  };

  const handleSaveDepartment = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = deptName.trim();
    const cleanCode = (deptCode.trim() || cleanName.slice(0, 3)).toUpperCase().slice(0, 8);
    if (!cleanName) return;

    const duplicate = departments.find(
      (d) => d.name.toLowerCase() === cleanName.toLowerCase() && d.id !== editingDeptId
    );
    if (duplicate) {
      onToast(`Department "${cleanName}" already exists.`);
      return;
    }

    if (editingDeptId) {
      const prev = departments.find((d) => d.id === editingDeptId);
      const updated = departments.map((d) =>
        d.id === editingDeptId
          ? {
              ...d,
              name: cleanName,
              code: cleanCode,
              headName: deptHead.trim() || undefined,
              costCenter: deptCostCenter.trim() || undefined,
              description: deptDesc.trim() || undefined,
              status: deptStatus,
            }
          : d
      );
      onUpdateDepartments(updated);
      if (prev && prev.name !== cleanName && onRenameDepartmentAcrossEmployees) {
        onRenameDepartmentAcrossEmployees(prev.name, cleanName);
      }
      onToast(`Updated department "${cleanName}".`);
    } else {
      const newDept: Department = {
        id: `DEPT-${Date.now().toString().slice(-5)}`,
        name: cleanName,
        code: cleanCode,
        headName: deptHead.trim() || undefined,
        costCenter: deptCostCenter.trim() || undefined,
        description: deptDesc.trim() || undefined,
        status: deptStatus,
        createdAt: new Date().toISOString().split('T')[0],
      };
      onUpdateDepartments([...departments, newDept]);
      onToast(`Created department "${cleanName}".`);
    }
    setIsDeptModalOpen(false);
  };

  const handleDeleteDepartment = (dept: Department) => {
    const linkedEmps = employees.filter((e) => e.department === dept.name).length;
    if (linkedEmps > 0) {
      onToast(
        `Cannot delete "${dept.name}" — ${linkedEmps} active employee(s) are assigned to it. Reassign them first.`
      );
      return;
    }
    if (confirm(`Remove department "${dept.name}"?`)) {
      onUpdateDepartments(departments.filter((d) => d.id !== dept.id));
      // Detach any grades specifically scoped to this department so they become global
      if (grades.some((g) => g.departmentId === dept.id)) {
        onUpdateGrades(
          grades.map((g) => (g.departmentId === dept.id ? { ...g, departmentId: undefined } : g))
        );
      }
      onToast(`Department "${dept.name}" deleted.`);
    }
  };

  const openNewGradeModal = () => {
    setEditingGradeId(null);
    const nextNum = grades.length + 1;
    setGCode(`G${nextNum}`);
    setGName('');
    setGDeptId('');
    setGDesc('');
    setGMinSalary(30000);
    setGDefaultSalary(45000);
    setGMaxSalary(65000);
    setGBasicPct(50);
    setGHraPct(25);
    setGSpecialPct(25);
    setGDefaultAllowance(3500);
    setGUseCustomEpf(false);
    setGEpfOverride(globalStatutory.epfRate);
    setGUseCustomEsi(false);
    setGEsiOverride(globalStatutory.esiRate);
    setGUseCustomTds(false);
    setGTdsOverride(globalStatutory.tdsRate);
    setGUseCustomPt(false);
    setGPtOverride(globalStatutory.profTax);
    setGCustomComponents([]);
    setGStatus('Active');
    setCompName('');
    setCompValue('1500');
    setIsGradeModalOpen(true);
  };

  const openEditGradeModal = (grade: SalaryGrade) => {
    setEditingGradeId(grade.id);
    setGCode(grade.code);
    setGName(grade.name);
    setGDeptId(grade.departmentId || '');
    setGDesc(grade.description || '');
    setGMinSalary(grade.minSalary);
    setGDefaultSalary(grade.defaultSalary);
    setGMaxSalary(grade.maxSalary);
    setGBasicPct(grade.basicPercent);
    setGHraPct(grade.hraPercent);
    setGSpecialPct(grade.specialPercent);
    setGDefaultAllowance(grade.defaultAllowance);
    setGUseCustomEpf(grade.epfRateOverride !== undefined);
    setGEpfOverride(grade.epfRateOverride ?? globalStatutory.epfRate);
    setGUseCustomEsi(grade.esiRateOverride !== undefined);
    setGEsiOverride(grade.esiRateOverride ?? globalStatutory.esiRate);
    setGUseCustomTds(grade.tdsRateOverride !== undefined);
    setGTdsOverride(grade.tdsRateOverride ?? globalStatutory.tdsRate);
    setGUseCustomPt(grade.profTaxOverride !== undefined);
    setGPtOverride(grade.profTaxOverride ?? globalStatutory.profTax);
    setGCustomComponents([...grade.customComponents]);
    setGStatus(grade.status);
    setCompName('');
    setCompValue('1500');
    setIsGradeModalOpen(true);
  };

  const handleDuplicateGrade = (grade: SalaryGrade) => {
    const copy: SalaryGrade = {
      ...grade,
      id: `GRD-${Date.now().toString().slice(-5)}`,
      code: `${grade.code}B`,
      name: `${grade.name} (Copy)`,
      customComponents: grade.customComponents.map((c, idx) => ({
        ...c,
        id: `CMP-${Date.now().toString().slice(-4)}-${idx}`,
      })),
      createdAt: new Date().toISOString().split('T')[0],
    };
    onUpdateGrades([...grades, copy]);
    onToast(`Duplicated salary grade "${grade.code}" as "${copy.code}".`);
  };

  const handleDeleteGrade = (grade: SalaryGrade) => {
    const assignedCount = employees.filter((e) => e.gradeId === grade.id).length;
    if (assignedCount > 0) {
      onToast(
        `Cannot delete grade "${grade.code}" — ${assignedCount} employee(s) currently use it. Reassign them first.`
      );
      return;
    }
    if (confirm(`Delete salary grade "${grade.code} — ${grade.name}"?`)) {
      onUpdateGrades(grades.filter((g) => g.id !== grade.id));
      onToast(`Salary grade "${grade.code}" deleted.`);
    }
  };

  const handleAddCustomComponent = () => {
    const name = compName.trim();
    const val = Number(compValue);
    if (!name || !Number.isFinite(val) || val < 0) return;
    setGCustomComponents((prev) => [
      ...prev,
      {
        id: `CMP-${Date.now().toString().slice(-5)}-${prev.length}`,
        name,
        kind: compKind,
        calcType: compCalcType,
        value: val,
      },
    ]);
    setCompName('');
    setCompValue(compCalcType === 'percent_of_base' ? '5' : '1500');
  };

  const handleSaveGrade = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanCode = gCode.trim().toUpperCase().slice(0, 12);
    const cleanName = gName.trim();
    if (!cleanCode || !cleanName) return;

    const minS = Math.max(0, Math.round(Number(gMinSalary) || 0));
    const maxS = Math.max(minS, Math.round(Number(gMaxSalary) || minS));
    const defS = Math.max(minS, Math.min(maxS, Math.round(Number(gDefaultSalary) || minS)));
    const pctSum = (Number(gBasicPct) || 0) + (Number(gHraPct) || 0) + (Number(gSpecialPct) || 0);
    if (pctSum !== 100) {
      onToast(`Base salary split must total 100% (currently ${pctSum}%).`);
      return;
    }

    const gradeObj: SalaryGrade = {
      id: editingGradeId || `GRD-${Date.now().toString().slice(-5)}`,
      code: cleanCode,
      name: cleanName,
      departmentId: gDeptId || undefined,
      description: gDesc.trim() || undefined,
      minSalary: minS,
      defaultSalary: defS,
      maxSalary: maxS,
      basicPercent: Math.max(0, Math.min(100, Number(gBasicPct) || 0)),
      hraPercent: Math.max(0, Math.min(100, Number(gHraPct) || 0)),
      specialPercent: Math.max(0, Math.min(100, Number(gSpecialPct) || 0)),
      defaultAllowance: Math.max(0, Math.round(Number(gDefaultAllowance) || 0)),
      epfRateOverride: gUseCustomEpf ? Math.max(0, Math.min(30, Number(gEpfOverride) || 0)) : undefined,
      esiRateOverride: gUseCustomEsi ? Math.max(0, Math.min(15, Number(gEsiOverride) || 0)) : undefined,
      tdsRateOverride: gUseCustomTds ? Math.max(0, Math.min(45, Number(gTdsOverride) || 0)) : undefined,
      profTaxOverride: gUseCustomPt ? Math.max(0, Math.round(Number(gPtOverride) || 0)) : undefined,
      customComponents: gCustomComponents,
      status: gStatus,
      createdAt:
        grades.find((g) => g.id === editingGradeId)?.createdAt ||
        new Date().toISOString().split('T')[0],
    };

    if (editingGradeId) {
      onUpdateGrades(grades.map((g) => (g.id === editingGradeId ? gradeObj : g)));
      onToast(`Updated salary grade "${gradeObj.code} — ${gradeObj.name}".`);
    } else {
      onUpdateGrades([...grades, gradeObj]);
      onToast(`Created salary grade "${gradeObj.code} — ${gradeObj.name}".`);
    }
    setIsGradeModalOpen(false);
  };

  const handleRestoreDefaults = () => {
    const existingDeptNames = new Set(departments.map((d) => d.name.toLowerCase()));
    const mergedDepts = [...departments];
    for (const d of DEFAULT_DEPARTMENTS) {
      if (!existingDeptNames.has(d.name.toLowerCase())) mergedDepts.push(d);
    }

    const existingGradeCodes = new Set(grades.map((g) => g.code.toLowerCase()));
    const mergedGrades = [...grades];
    for (const g of DEFAULT_SALARY_GRADES) {
      if (!existingGradeCodes.has(g.code.toLowerCase())) mergedGrades.push(g);
    }

    onUpdateDepartments(mergedDepts);
    onUpdateGrades(mergedGrades);
    onToast('Restored missing standard departments and G1–G5 salary grades.');
  };

  // Live preview inside the Grade Modal
  const draftSplitSum = (Number(gBasicPct) || 0) + (Number(gHraPct) || 0) + (Number(gSpecialPct) || 0);
  const modalPreview = useMemo(() => {
    const draftGrade: SalaryGrade = {
      id: 'preview',
      code: gCode || 'GRD',
      name: gName || 'Preview',
      minSalary: Number(gMinSalary) || 0,
      defaultSalary: Number(gDefaultSalary) || 0,
      maxSalary: Number(gMaxSalary) || 0,
      basicPercent: Number(gBasicPct) || 0,
      hraPercent: Number(gHraPct) || 0,
      specialPercent: Number(gSpecialPct) || 0,
      defaultAllowance: Number(gDefaultAllowance) || 0,
      epfRateOverride: gUseCustomEpf ? Number(gEpfOverride) || 0 : undefined,
      esiRateOverride: gUseCustomEsi ? Number(gEsiOverride) || 0 : undefined,
      tdsRateOverride: gUseCustomTds ? Number(gTdsOverride) || 0 : undefined,
      profTaxOverride: gUseCustomPt ? Number(gPtOverride) || 0 : undefined,
      customComponents: gCustomComponents,
      status: gStatus,
      createdAt: '',
    };
    return calculateGradeSalaryBreakdown(
      draftGrade.defaultSalary,
      draftGrade.defaultAllowance,
      draftGrade,
      globalStatutory
    );
  }, [
    gCode,
    gName,
    gMinSalary,
    gDefaultSalary,
    gMaxSalary,
    gBasicPct,
    gHraPct,
    gSpecialPct,
    gDefaultAllowance,
    gUseCustomEpf,
    gEpfOverride,
    gUseCustomEsi,
    gEsiOverride,
    gUseCustomTds,
    gTdsOverride,
    gUseCustomPt,
    gPtOverride,
    gCustomComponents,
    gStatus,
    globalStatutory,
  ]);

  return (
    <div className="space-y-5 font-sans">
      {/* Header Banner */}
      <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-xs flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4">
        <div className="flex items-start gap-3">
          <div className="p-2.5 bg-[#eef4fb] text-[#0b74f0] rounded-xl shrink-0">
            <Layers className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-sm font-black text-[#082458] uppercase tracking-tight">
              Departments & Grade-Based Salary Structure
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Create multiple departments, define employee grade pay scales, and configure earnings components, allowances, and statutory or custom deductions for each grade.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => exportSalaryStructureCsv(departments, grades, globalStatutory)}
            className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-[#082458] rounded-lg text-xs font-bold flex items-center gap-1.5 transition cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" /> Export CSV
          </button>
          <button
            type="button"
            onClick={handleRestoreDefaults}
            className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-bold flex items-center gap-1.5 transition cursor-pointer"
            title="Restore missing standard departments and grades without deleting custom ones"
          >
            <RotateCcw className="w-3.5 h-3.5" /> Restore Defaults
          </button>
          <button
            type="button"
            onClick={subTab === 'departments' ? openNewDeptModal : openNewGradeModal}
            className="px-3.5 py-1.5 bg-[#0b74f0] hover:bg-[#005be0] text-white rounded-lg text-xs font-bold flex items-center gap-1.5 shadow-sm transition cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            {subTab === 'departments' ? 'New Department' : 'New Salary Grade'}
          </button>
        </div>
      </div>

      {/* Sub-Tabs & Summary KPI Row */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-3">
        <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl">
          <button
            type="button"
            onClick={() => setSubTab('grades')}
            className={`px-3.5 py-2 rounded-lg text-xs font-bold flex items-center gap-1.5 transition cursor-pointer ${
              subTab === 'grades' ? 'bg-white text-[#082458] shadow-xs' : 'text-slate-500 hover:text-[#082458]'
            }`}
          >
            <Layers className="w-3.5 h-3.5 text-[#0b74f0]" /> Salary Grades ({grades.length})
          </button>
          <button
            type="button"
            onClick={() => setSubTab('departments')}
            className={`px-3.5 py-2 rounded-lg text-xs font-bold flex items-center gap-1.5 transition cursor-pointer ${
              subTab === 'departments' ? 'bg-white text-[#082458] shadow-xs' : 'text-slate-500 hover:text-[#082458]'
            }`}
          >
            <Building2 className="w-3.5 h-3.5 text-[#0b74f0]" /> Departments ({departments.length})
          </button>
        </div>

        {subTab === 'grades' && (
          <div className="flex items-center gap-2 text-xs">
            <span className="text-[10px] font-extrabold uppercase text-slate-400">Filter by Department:</span>
            <select
              value={deptFilterId}
              onChange={(e) => setDeptFilterId(e.target.value)}
              className="bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs font-bold text-[#082458]"
            >
              <option value="ALL">All Departments & Global</option>
              <option value="GLOBAL">Global Grades Only</option>
              {departments.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name} ({d.code})
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* ===================== SUB-TAB: SALARY GRADES ===================== */}
      {subTab === 'grades' && (
        <div className="space-y-5">
          {/* Grade Cards Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {filteredGrades.map((grade) => {
              const bd = calculateGradeSalaryBreakdown(
                grade.defaultSalary,
                grade.defaultAllowance,
                grade,
                globalStatutory
              );
              const assignedCount = employees.filter((e) => e.gradeId === grade.id).length;
              const scopedDept = grade.departmentId ? deptById.get(grade.departmentId) : undefined;

              return (
                <div
                  key={grade.id}
                  className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs flex flex-col justify-between gap-3 hover:border-[#0b74f0]/40 transition"
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="px-2 py-0.5 rounded-md bg-[#041845] text-[#16c2ff] text-[10px] font-black font-mono">
                            {grade.code}
                          </span>
                          <h4 className="text-sm font-black text-[#082458]">{grade.name}</h4>
                        </div>
                        <p className="text-[10.5px] text-slate-500 mt-1">
                          {scopedDept ? `Department: ${scopedDept.name}` : 'Applies to: All Departments'}
                        </p>
                      </div>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[9px] font-black uppercase ${
                          grade.status === 'Active'
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'bg-slate-100 text-slate-500'
                        }`}
                      >
                        {grade.status}
                      </span>
                    </div>

                    {grade.description && (
                      <p className="text-[11px] text-slate-500 leading-relaxed">{grade.description}</p>
                    )}

                    {/* Pay Scale Bar */}
                    <div className="bg-[#eef4fb] border border-[#0b74f0]/15 rounded-xl p-3 space-y-1.5">
                      <div className="flex justify-between text-[9.5px] font-black uppercase text-slate-500">
                        <span>Monthly Pay Scale</span>
                        <span className="text-[#0b74f0]">Default: {formatINR(grade.defaultSalary)}</span>
                      </div>
                      <div className="flex items-center justify-between font-mono text-xs font-extrabold text-[#082458]">
                        <span>{formatINR(grade.minSalary)}</span>
                        <span className="h-1 flex-1 mx-2 rounded-full bg-white overflow-hidden">
                          <span className="block h-full bg-[#0b74f0] w-full" />
                        </span>
                        <span>{formatINR(grade.maxSalary)}</span>
                      </div>
                      <div className="flex items-center justify-between text-[10px] text-slate-500 pt-1">
                        <span>Basic {grade.basicPercent}%</span>
                        <span>HRA {grade.hraPercent}%</span>
                        <span>Special {grade.specialPercent}%</span>
                      </div>
                    </div>

                    {/* Allowances, Custom Components & Statutory Summary */}
                    <div className="space-y-1.5 text-[11px]">
                      <div className="flex justify-between text-slate-600">
                        <span>Base Monthly Allowance</span>
                        <span className="font-mono font-bold text-emerald-700">
                          +{formatINR(grade.defaultAllowance)}
                        </span>
                      </div>
                      {grade.customComponents.slice(0, 3).map((c) => (
                        <div key={c.id} className="flex justify-between text-slate-600">
                          <span className="truncate pr-2">{c.name}</span>
                          <span
                            className={`font-mono font-semibold shrink-0 ${
                              c.kind === 'deduction' ? 'text-rose-600' : 'text-emerald-600'
                            }`}
                          >
                            {c.kind === 'deduction' ? '-' : '+'}
                            {c.calcType === 'percent_of_base' ? `${c.value}%` : formatINR(c.value)}
                          </span>
                        </div>
                      ))}
                      {grade.customComponents.length > 3 && (
                        <span className="text-[10px] text-slate-400 italic block">
                          +{grade.customComponents.length - 3} more custom component(s)
                        </span>
                      )}
                      <div className="flex flex-wrap gap-1 pt-1">
                        <span className="px-1.5 py-0.5 rounded bg-slate-100 text-[9.5px] font-mono text-slate-600">
                          EPF {bd.epfRate}%
                        </span>
                        <span className="px-1.5 py-0.5 rounded bg-slate-100 text-[9.5px] font-mono text-slate-600">
                          ESI {bd.esiRate}%
                        </span>
                        <span className="px-1.5 py-0.5 rounded bg-slate-100 text-[9.5px] font-mono text-slate-600">
                          TDS {bd.tdsRate}%
                        </span>
                        <span className="px-1.5 py-0.5 rounded bg-slate-100 text-[9.5px] font-mono text-slate-600">
                          PT ₹{bd.profTax}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Card Footer */}
                  <div className="pt-3 border-t border-slate-100 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] text-slate-500 font-semibold flex items-center gap-1">
                        <Users className="w-3 h-3 text-slate-400" /> {assignedCount} staff assigned
                      </span>
                      <div className="text-right">
                        <span className="text-[9px] uppercase font-bold text-slate-400 block">
                          Est. Net @ Default
                        </span>
                        <span className="text-sm font-black font-mono text-emerald-700">
                          {formatINR(bd.netPay)}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-1.5">
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => openEditGradeModal(grade)}
                          className="px-2.5 py-1.5 bg-[#eef4fb] hover:bg-[#dceafb] text-[#082458] rounded-lg text-[10.5px] font-bold flex items-center gap-1 transition cursor-pointer"
                        >
                          <Edit2 className="w-3 h-3" /> Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDuplicateGrade(grade)}
                          className="p-1.5 bg-slate-50 hover:bg-slate-100 text-slate-600 border border-slate-200 rounded-lg transition cursor-pointer"
                          title="Duplicate Grade"
                        >
                          <Copy className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteGrade(grade)}
                          className="p-1.5 bg-rose-50 hover:bg-rose-100 text-rose-600 border border-rose-100 rounded-lg transition cursor-pointer"
                          title="Delete Grade"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      {onApplyGradeToEmployees && assignedCount > 0 && (
                        <button
                          type="button"
                          onClick={() => onApplyGradeToEmployees(grade)}
                          className="px-2 py-1.5 bg-[#041845] hover:bg-[#082458] text-white rounded-lg text-[10px] font-bold transition cursor-pointer"
                          title="Recalculate assigned employees' baseline salary deductions using this grade"
                        >
                          Sync Staff ({assignedCount})
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}

            {filteredGrades.length === 0 && (
              <div className="col-span-full bg-white rounded-2xl border border-dashed border-slate-300 p-10 text-center space-y-2">
                <Layers className="w-7 h-7 text-slate-300 mx-auto" />
                <p className="text-xs font-bold text-slate-600">No salary grades match this filter.</p>
                <button
                  type="button"
                  onClick={openNewGradeModal}
                  className="px-3.5 py-1.5 bg-[#0b74f0] text-white rounded-lg text-xs font-bold cursor-pointer"
                >
                  + Create Salary Grade
                </button>
              </div>
            )}
          </div>

          {/* Comparison Matrix Table */}
          {grades.length > 0 && (
            <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs space-y-3">
              <h4 className="text-xs font-black uppercase text-[#082458] tracking-wider">
                Pay Scale & Grade Structure Matrix
              </h4>
              <div className="overflow-x-auto rounded-xl border border-slate-200">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-slate-500 font-extrabold uppercase text-[8.5px] border-b border-slate-200">
                    <tr>
                      <th className="p-2.5">Grade</th>
                      <th className="p-2.5">Department Scope</th>
                      <th className="p-2.5">Pay Scale (Min – Max)</th>
                      <th className="p-2.5">Default Base</th>
                      <th className="p-2.5">Split (B/H/S)</th>
                      <th className="p-2.5">Allowance + Custom Earn</th>
                      <th className="p-2.5">Statutory + Custom Ded.</th>
                      <th className="p-2.5 text-right">Est. Net</th>
                      <th className="p-2.5 text-center">Staff</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-medium">
                    {grades.map((g) => {
                      const bd = calculateGradeSalaryBreakdown(
                        g.defaultSalary,
                        g.defaultAllowance,
                        g,
                        globalStatutory
                      );
                      const staffCount = employees.filter((e) => e.gradeId === g.id).length;
                      return (
                        <tr key={g.id} className="hover:bg-slate-50/70">
                          <td className="p-2.5">
                            <span className="font-mono font-black text-[#0b74f0] mr-1.5">{g.code}</span>
                            <span className="font-bold text-[#082458]">{g.name}</span>
                          </td>
                          <td className="p-2.5 text-slate-500">
                            {g.departmentId ? deptById.get(g.departmentId)?.name || 'Custom' : 'All Departments'}
                          </td>
                          <td className="p-2.5 font-mono text-slate-600">
                            {formatINR(g.minSalary)} – {formatINR(g.maxSalary)}
                          </td>
                          <td className="p-2.5 font-mono font-bold text-[#082458]">
                            {formatINR(g.defaultSalary)}
                          </td>
                          <td className="p-2.5 font-mono text-slate-500">
                            {g.basicPercent}% / {g.hraPercent}% / {g.specialPercent}%
                          </td>
                          <td className="p-2.5 font-mono text-emerald-700">
                            +{formatINR(g.defaultAllowance + bd.customEarningsTotal + bd.customAllowancesTotal)}
                          </td>
                          <td className="p-2.5 font-mono text-rose-600">
                            -{formatINR(bd.totalDeductions)}
                          </td>
                          <td className="p-2.5 font-mono font-black text-emerald-700 text-right">
                            {formatINR(bd.netPay)}
                          </td>
                          <td className="p-2.5 text-center font-mono font-bold text-slate-600">
                            {staffCount}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ===================== SUB-TAB: DEPARTMENTS ===================== */}
      {subTab === 'departments' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs space-y-4">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2">
            <div>
              <h4 className="text-xs font-black uppercase text-[#082458] tracking-wider">
                Organization Departments Directory
              </h4>
              <p className="text-[11px] text-slate-400">
                Manage department records used across employee onboarding, directory filtering, and grade-scoped salary rules.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {departments.map((dept) => {
              const deptEmployees = employees.filter((e) => e.department === dept.name);
              const monthlyBaseSum = deptEmployees.reduce((sum, e) => sum + e.salary, 0);
              const scopedGrades = grades.filter((g) => g.departmentId === dept.id).length;

              return (
                <div
                  key={dept.id}
                  className="p-4 rounded-2xl border border-slate-200 bg-slate-50/40 hover:bg-white hover:border-[#0b74f0]/40 transition flex flex-col justify-between gap-3"
                >
                  <div className="space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="px-2 py-0.5 rounded bg-[#041845] text-[#16c2ff] text-[10px] font-black font-mono">
                            {dept.code}
                          </span>
                          <h5 className="text-sm font-black text-[#082458]">{dept.name}</h5>
                        </div>
                        <p className="text-[10.5px] text-slate-500 mt-1">
                          {dept.headName ? `Head: ${dept.headName}` : 'No head assigned'}
                          {dept.costCenter ? ` • ${dept.costCenter}` : ''}
                        </p>
                      </div>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[9px] font-black uppercase ${
                          dept.status === 'Active'
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'bg-slate-200 text-slate-500'
                        }`}
                      >
                        {dept.status}
                      </span>
                    </div>

                    {dept.description && (
                      <p className="text-[11px] text-slate-500 leading-relaxed">{dept.description}</p>
                    )}

                    <div className="grid grid-cols-3 gap-2 pt-1 text-center">
                      <div className="bg-white border border-slate-200/80 rounded-lg p-2">
                        <span className="text-[9px] uppercase font-bold text-slate-400 block">Staff</span>
                        <span className="text-xs font-black font-mono text-[#082458]">
                          {deptEmployees.length}
                        </span>
                      </div>
                      <div className="bg-white border border-slate-200/80 rounded-lg p-2">
                        <span className="text-[9px] uppercase font-bold text-slate-400 block">Grades</span>
                        <span className="text-xs font-black font-mono text-[#0b74f0]">
                          {scopedGrades > 0 ? `${scopedGrades} Scoped` : 'Global'}
                        </span>
                      </div>
                      <div className="bg-white border border-slate-200/80 rounded-lg p-2">
                        <span className="text-[9px] uppercase font-bold text-slate-400 block">Base / Mo</span>
                        <span className="text-[10.5px] font-black font-mono text-emerald-700">
                          {formatINR(monthlyBaseSum)}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-end gap-1.5 pt-2 border-t border-slate-200/70">
                    <button
                      type="button"
                      onClick={() => openEditDeptModal(dept)}
                      className="px-2.5 py-1.5 bg-[#eef4fb] hover:bg-[#dceafb] text-[#082458] rounded-lg text-[10.5px] font-bold flex items-center gap-1 transition cursor-pointer"
                    >
                      <Edit2 className="w-3 h-3" /> Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteDepartment(dept)}
                      className="p-1.5 bg-rose-50 hover:bg-rose-100 text-rose-600 border border-rose-100 rounded-lg transition cursor-pointer"
                      title="Delete Department"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ===================== MODAL: CREATE / EDIT DEPARTMENT ===================== */}
      {isDeptModalOpen && (
        <div className="fixed inset-0 bg-[#031338]/60 backdrop-blur-xs flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 border border-slate-100 shadow-2xl space-y-4">
            <div className="flex items-start justify-between">
              <div>
                <h3 className="text-sm font-black text-[#082458] uppercase tracking-tight">
                  {editingDeptId ? 'Edit Department' : 'Create New Department'}
                </h3>
                <p className="text-xs text-slate-400">
                  Departments appear in employee recruitment, filters, and grade rules.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsDeptModalOpen(false)}
                className="p-1 text-slate-400 hover:text-[#082458] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveDepartment} className="space-y-3.5">
              <div className="grid grid-cols-3 gap-3">
                <div className="col-span-2">
                  <label className="block text-[10px] font-extrabold text-slate-500 uppercase tracking-wider mb-1">
                    Department Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={deptName}
                    onChange={(e) => setDeptName(e.target.value)}
                    placeholder="e.g. Digital Marketing"
                    className="w-full border border-slate-200 rounded-lg p-2 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-extrabold text-slate-500 uppercase tracking-wider mb-1">
                    Code *
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={8}
                    value={deptCode}
                    onChange={(e) => setDeptCode(e.target.value.toUpperCase())}
                    placeholder="MKT"
                    className="w-full border border-slate-200 rounded-lg p-2 text-xs font-mono uppercase"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[10px] font-extrabold text-slate-500 uppercase tracking-wider mb-1">
                    Department Head
                  </label>
                  <input
                    type="text"
                    value={deptHead}
                    onChange={(e) => setDeptHead(e.target.value)}
                    placeholder="e.g. Priya Sharma"
                    className="w-full border border-slate-200 rounded-lg p-2 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-extrabold text-slate-500 uppercase tracking-wider mb-1">
                    Cost Center
                  </label>
                  <input
                    type="text"
                    value={deptCostCenter}
                    onChange={(e) => setDeptCostCenter(e.target.value)}
                    placeholder="e.g. CC-108"
                    className="w-full border border-slate-200 rounded-lg p-2 text-xs font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-extrabold text-slate-500 uppercase tracking-wider mb-1">
                  Description
                </label>
                <textarea
                  rows={2}
                  value={deptDesc}
                  onChange={(e) => setDeptDesc(e.target.value)}
                  placeholder="Scope of responsibilities and operational unit..."
                  className="w-full border border-slate-200 rounded-lg p-2 text-xs"
                />
              </div>

              <div>
                <label className="block text-[10px] font-extrabold text-slate-500 uppercase tracking-wider mb-1">
                  Status
                </label>
                <select
                  value={deptStatus}
                  onChange={(e) => setDeptStatus(e.target.value as 'Active' | 'Inactive')}
                  className="w-full border border-slate-200 rounded-lg p-2 text-xs bg-white font-bold"
                >
                  <option value="Active">Active</option>
                  <option value="Inactive">Inactive</option>
                </select>
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsDeptModalOpen(false)}
                  className="px-4 py-2 border border-slate-200 text-slate-700 rounded-lg text-xs font-bold hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-[#0b74f0] hover:bg-[#005be0] text-white rounded-lg text-xs font-bold shadow-sm cursor-pointer"
                >
                  {editingDeptId ? 'Save Changes' : 'Create Department'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ===================== MODAL: CREATE / EDIT SALARY GRADE ===================== */}
      {isGradeModalOpen && (
        <div className="fixed inset-0 bg-[#031338]/60 backdrop-blur-xs flex items-center justify-center z-50 p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl max-w-4xl w-full p-6 border border-slate-100 shadow-2xl my-8 max-h-[92vh] overflow-y-auto">
            <div className="flex items-start justify-between pb-3 border-b border-slate-100">
              <div>
                <h3 className="text-sm font-black text-[#082458] uppercase tracking-tight">
                  {editingGradeId ? `Edit Salary Grade — ${gCode}` : 'Define New Salary Grade'}
                </h3>
                <p className="text-xs text-slate-400">
                  Configure pay scales, base salary splits, allowances, custom components, and statutory overrides.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsGradeModalOpen(false)}
                className="p-1 text-slate-400 hover:text-[#082458] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveGrade} className="grid grid-cols-1 lg:grid-cols-12 gap-5 pt-4">
              {/* Left 7 cols: Configuration inputs */}
              <div className="lg:col-span-7 space-y-4">
                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[10px] font-extrabold text-slate-500 uppercase mb-1">
                      Grade Code *
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={12}
                      value={gCode}
                      onChange={(e) => setGCode(e.target.value.toUpperCase())}
                      placeholder="G3"
                      className="w-full border border-slate-200 rounded-lg p-2 text-xs font-mono font-bold uppercase"
                    />
                  </div>
                  <div className="col-span-2">
                    <label className="block text-[10px] font-extrabold text-slate-500 uppercase mb-1">
                      Grade Name *
                    </label>
                    <input
                      type="text"
                      required
                      value={gName}
                      onChange={(e) => setGName(e.target.value)}
                      placeholder="e.g. Senior Specialist"
                      className="w-full border border-slate-200 rounded-lg p-2 text-xs font-bold"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[10px] font-extrabold text-slate-500 uppercase mb-1">
                      Department Scope
                    </label>
                    <select
                      value={gDeptId}
                      onChange={(e) => setGDeptId(e.target.value)}
                      className="w-full border border-slate-200 rounded-lg p-2 text-xs bg-white font-semibold"
                    >
                      <option value="">All Departments (Global)</option>
                      {departments.map((d) => (
                        <option key={d.id} value={d.id}>
                          {d.name} ({d.code})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[10px] font-extrabold text-slate-500 uppercase mb-1">
                      Status
                    </label>
                    <select
                      value={gStatus}
                      onChange={(e) => setGStatus(e.target.value as 'Active' | 'Inactive')}
                      className="w-full border border-slate-200 rounded-lg p-2 text-xs bg-white font-semibold"
                    >
                      <option value="Active">Active</option>
                      <option value="Inactive">Inactive</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-[10px] font-extrabold text-slate-500 uppercase mb-1">
                    Description
                  </label>
                  <input
                    type="text"
                    value={gDesc}
                    onChange={(e) => setGDesc(e.target.value)}
                    placeholder="Roles or seniority covered by this pay grade..."
                    className="w-full border border-slate-200 rounded-lg p-2 text-xs"
                  />
                </div>

                {/* Pay Scale */}
                <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200 space-y-2.5">
                  <span className="text-[10px] font-black uppercase text-[#082458] flex items-center gap-1.5">
                    <IndianRupee className="w-3.5 h-3.5 text-[#0b74f0]" /> Monthly Pay Scale & Allowance
                  </span>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    <div>
                      <label className="block text-[9.5px] font-bold text-slate-500 mb-1">Min Base</label>
                      <input
                        type="number"
                        min={0}
                        value={gMinSalary}
                        onChange={(e) => setGMinSalary(Number(e.target.value))}
                        className="w-full bg-white border border-slate-200 rounded-lg p-1.5 text-xs font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-[9.5px] font-bold text-[#0b74f0] mb-1">Default Base</label>
                      <input
                        type="number"
                        min={0}
                        value={gDefaultSalary}
                        onChange={(e) => setGDefaultSalary(Number(e.target.value))}
                        className="w-full bg-white border border-[#0b74f0]/40 rounded-lg p-1.5 text-xs font-mono font-bold"
                      />
                    </div>
                    <div>
                      <label className="block text-[9.5px] font-bold text-slate-500 mb-1">Max Base</label>
                      <input
                        type="number"
                        min={0}
                        value={gMaxSalary}
                        onChange={(e) => setGMaxSalary(Number(e.target.value))}
                        className="w-full bg-white border border-slate-200 rounded-lg p-1.5 text-xs font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-[9.5px] font-bold text-emerald-700 mb-1">Allowance</label>
                      <input
                        type="number"
                        min={0}
                        value={gDefaultAllowance}
                        onChange={(e) => setGDefaultAllowance(Number(e.target.value))}
                        className="w-full bg-white border border-slate-200 rounded-lg p-1.5 text-xs font-mono"
                      />
                    </div>
                  </div>
                </div>

                {/* Base Component Split */}
                <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-black uppercase text-[#082458]">
                      Base Salary Component Split (%)
                    </span>
                    <span
                      className={`text-[10px] font-black font-mono flex items-center gap-1 ${
                        draftSplitSum === 100 ? 'text-emerald-700' : 'text-rose-600'
                      }`}
                    >
                      {draftSplitSum === 100 ? (
                        <CheckCircle2 className="w-3 h-3" />
                      ) : (
                        <AlertCircle className="w-3 h-3" />
                      )}
                      Total: {draftSplitSum}%
                    </span>
                  </div>
                  <div className="grid grid-cols-3 gap-2.5">
                    <div>
                      <label className="block text-[9.5px] font-bold text-slate-500 mb-1">Basic %</label>
                      <input
                        type="number"
                        min={0}
                        max={100}
                        value={gBasicPct}
                        onChange={(e) => setGBasicPct(Number(e.target.value))}
                        className="w-full bg-white border border-slate-200 rounded-lg p-1.5 text-xs font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-[9.5px] font-bold text-slate-500 mb-1">HRA %</label>
                      <input
                        type="number"
                        min={0}
                        max={100}
                        value={gHraPct}
                        onChange={(e) => setGHraPct(Number(e.target.value))}
                        className="w-full bg-white border border-slate-200 rounded-lg p-1.5 text-xs font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-[9.5px] font-bold text-slate-500 mb-1">Special Allow. %</label>
                      <input
                        type="number"
                        min={0}
                        max={100}
                        value={gSpecialPct}
                        onChange={(e) => setGSpecialPct(Number(e.target.value))}
                        className="w-full bg-white border border-slate-200 rounded-lg p-1.5 text-xs font-mono"
                      />
                    </div>
                  </div>
                </div>

                {/* Custom Allowances, Earnings & Deductions */}
                <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200 space-y-2.5">
                  <span className="text-[10px] font-black uppercase text-[#082458]">
                    Custom Components (Allowances, Earnings & Deductions)
                  </span>

                  <div className="grid grid-cols-12 gap-2">
                    <input
                      type="text"
                      value={compName}
                      onChange={(e) => setCompName(e.target.value)}
                      placeholder="Component name (e.g. Conveyance)"
                      className="col-span-4 bg-white border border-slate-200 rounded-lg p-1.5 text-xs"
                    />
                    <select
                      value={compKind}
                      onChange={(e) => setCompKind(e.target.value as GradeSalaryComponent['kind'])}
                      className="col-span-3 bg-white border border-slate-200 rounded-lg p-1.5 text-xs font-semibold"
                    >
                      <option value="allowance">Allowance (+)</option>
                      <option value="earning">Earning (+)</option>
                      <option value="deduction">Deduction (-)</option>
                    </select>
                    <select
                      value={compCalcType}
                      onChange={(e) =>
                        setCompCalcType(e.target.value as GradeSalaryComponent['calcType'])
                      }
                      className="col-span-2 bg-white border border-slate-200 rounded-lg p-1.5 text-xs"
                    >
                      <option value="fixed">₹ Fixed</option>
                      <option value="percent_of_base">% Base</option>
                    </select>
                    <input
                      type="number"
                      min={0}
                      value={compValue}
                      onChange={(e) => setCompValue(e.target.value)}
                      className="col-span-2 bg-white border border-slate-200 rounded-lg p-1.5 text-xs font-mono"
                    />
                    <button
                      type="button"
                      onClick={handleAddCustomComponent}
                      className="col-span-1 bg-[#041845] hover:bg-[#082458] text-white rounded-lg text-xs font-bold flex items-center justify-center cursor-pointer"
                      title="Add component"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {gCustomComponents.length > 0 && (
                    <div className="space-y-1.5 pt-1">
                      {gCustomComponents.map((c) => (
                        <div
                          key={c.id}
                          className="flex items-center justify-between bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs"
                        >
                          <div className="flex items-center gap-2">
                            <span
                              className={`px-1.5 py-0.5 rounded text-[9px] font-black uppercase ${
                                c.kind === 'deduction'
                                  ? 'bg-rose-50 text-rose-700'
                                  : c.kind === 'allowance'
                                  ? 'bg-emerald-50 text-emerald-700'
                                  : 'bg-[#eef4fb] text-[#0b74f0]'
                              }`}
                            >
                              {c.kind}
                            </span>
                            <span className="font-bold text-[#082458]">{c.name}</span>
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="font-mono font-bold text-slate-700">
                              {c.kind === 'deduction' ? '-' : '+'}
                              {c.calcType === 'percent_of_base' ? `${c.value}% base` : formatINR(c.value)}
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                setGCustomComponents((prev) => prev.filter((item) => item.id !== c.id))
                              }
                              className="text-rose-500 hover:text-rose-700 cursor-pointer"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Statutory Overrides */}
                <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200 space-y-2.5">
                  <span className="text-[10px] font-black uppercase text-[#082458] flex items-center gap-1.5">
                    <Sliders className="w-3.5 h-3.5 text-[#0b74f0]" /> Statutory Deduction Overrides (Optional)
                  </span>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
                    {[
                      {
                        label: `EPF % (Def ${globalStatutory.epfRate}%)`,
                        checked: gUseCustomEpf,
                        onCheck: setGUseCustomEpf,
                        val: gEpfOverride,
                        onVal: setGEpfOverride,
                        step: 0.5,
                      },
                      {
                        label: `ESI % (Def ${globalStatutory.esiRate}%)`,
                        checked: gUseCustomEsi,
                        onCheck: setGUseCustomEsi,
                        val: gEsiOverride,
                        onVal: setGEsiOverride,
                        step: 0.05,
                      },
                      {
                        label: `TDS % (Def ${globalStatutory.tdsRate}%)`,
                        checked: gUseCustomTds,
                        onCheck: setGUseCustomTds,
                        val: gTdsOverride,
                        onVal: setGTdsOverride,
                        step: 1,
                      },
                      {
                        label: `PT ₹ (Def ₹${globalStatutory.profTax})`,
                        checked: gUseCustomPt,
                        onCheck: setGUseCustomPt,
                        val: gPtOverride,
                        onVal: setGPtOverride,
                        step: 50,
                      },
                    ].map((opt) => (
                      <div key={opt.label} className="bg-white border border-slate-200 rounded-lg p-2 space-y-1.5">
                        <label className="flex items-center gap-1.5 text-[9.5px] font-bold text-[#082458] cursor-pointer">
                          <input
                            type="checkbox"
                            checked={opt.checked}
                            onChange={(e) => opt.onCheck(e.target.checked)}
                            className="accent-[#0b74f0]"
                          />
                          <span>{opt.label}</span>
                        </label>
                        {opt.checked && (
                          <input
                            type="number"
                            min={0}
                            step={opt.step}
                            value={opt.val}
                            onChange={(e) => opt.onVal(Number(e.target.value))}
                            className="w-full border border-slate-200 rounded p-1 text-xs font-mono"
                          />
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Right 5 cols: Live Calculated Paycheck Preview */}
              <div className="lg:col-span-5 flex flex-col justify-between gap-4">
                <div className="bg-[#eef4fb] border border-[#0b74f0]/20 rounded-2xl p-4 space-y-3 text-xs">
                  <div className="flex items-center justify-between border-b border-[#0b74f0]/15 pb-2">
                    <span className="text-[10px] font-black uppercase tracking-wider text-[#082458]">
                      Live Paycheck Preview @ Default
                    </span>
                    <span className="font-mono font-black text-[#0b74f0]">
                      {formatINR(Number(gDefaultSalary) || 0)}
                    </span>
                  </div>

                  <div className="space-y-1.5">
                    <span className="text-[9.5px] font-black uppercase text-slate-500 block">
                      Earnings & Allowances
                    </span>
                    <div className="flex justify-between">
                      <span>Basic ({gBasicPct}%)</span>
                      <span className="font-mono">{formatINR(modalPreview.basic)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>HRA ({gHraPct}%)</span>
                      <span className="font-mono">{formatINR(modalPreview.hra)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Special Allowance ({gSpecialPct}%)</span>
                      <span className="font-mono">{formatINR(modalPreview.specialAllowance)}</span>
                    </div>
                    <div className="flex justify-between text-emerald-700">
                      <span>Default Monthly Allowance</span>
                      <span className="font-mono">+{formatINR(modalPreview.baseAllowance)}</span>
                    </div>
                    {modalPreview.customComponents
                      .filter((c) => c.kind !== 'deduction')
                      .map((c, idx) => (
                        <div key={`${c.name}-${idx}`} className="flex justify-between text-emerald-700">
                          <span>{c.name}</span>
                          <span className="font-mono">+{formatINR(c.amount)}</span>
                        </div>
                      ))}
                    <div className="flex justify-between font-bold text-[#082458] border-t border-slate-200 pt-1">
                      <span>Gross Earnings</span>
                      <span className="font-mono">{formatINR(modalPreview.grossEarnings)}</span>
                    </div>
                  </div>

                  <div className="space-y-1.5 pt-2 border-t border-[#0b74f0]/15">
                    <span className="text-[9.5px] font-black uppercase text-slate-500 block">
                      Deductions
                    </span>
                    <div className="flex justify-between text-slate-600">
                      <span>EPF ({modalPreview.epfRate}%)</span>
                      <span className="font-mono">-{formatINR(modalPreview.epfDeduction)}</span>
                    </div>
                    <div className="flex justify-between text-slate-600">
                      <span>ESI ({modalPreview.esiRate}%)</span>
                      <span className="font-mono">-{formatINR(modalPreview.esiDeduction)}</span>
                    </div>
                    <div className="flex justify-between text-slate-600">
                      <span>TDS ({modalPreview.tdsRate}%)</span>
                      <span className="font-mono">-{formatINR(modalPreview.tdsDeduction)}</span>
                    </div>
                    <div className="flex justify-between text-slate-600">
                      <span>Professional Tax</span>
                      <span className="font-mono">-{formatINR(modalPreview.profTax)}</span>
                    </div>
                    {modalPreview.customComponents
                      .filter((c) => c.kind === 'deduction')
                      .map((c, idx) => (
                        <div key={`${c.name}-${idx}`} className="flex justify-between text-rose-600">
                          <span>{c.name}</span>
                          <span className="font-mono">-{formatINR(c.amount)}</span>
                        </div>
                      ))}
                    <div className="flex justify-between font-bold text-rose-700 border-t border-slate-200 pt-1">
                      <span>Total Deductions</span>
                      <span className="font-mono">-{formatINR(modalPreview.totalDeductions)}</span>
                    </div>
                  </div>

                  <div className="bg-[#041845] text-white rounded-xl p-3 flex items-center justify-between">
                    <div>
                      <span className="text-[9px] uppercase font-black text-[#16c2ff] block">
                        Est. Net Take-Home
                      </span>
                      <span className="text-[10px] text-slate-300">Monthly payout at default base</span>
                    </div>
                    <span className="text-lg font-black font-mono text-emerald-400">
                      {formatINR(modalPreview.netPay)}
                    </span>
                  </div>
                </div>

                <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => setIsGradeModalOpen(false)}
                    className="px-4 py-2 border border-slate-200 text-slate-700 rounded-lg text-xs font-bold hover:bg-slate-50 cursor-pointer"
                  >
                    Discard
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2 bg-[#0b74f0] hover:bg-[#005be0] text-white rounded-lg text-xs font-bold shadow-sm cursor-pointer"
                  >
                    {editingGradeId ? 'Save Salary Grade' : 'Create Salary Grade'}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
