import React, { useMemo, useRef, useState } from 'react';
import {
  Fingerprint,
  Plus,
  RefreshCw,
  Upload,
  Copy,
  Check,
  Trash2,
  Download,
  Clock,
  Sliders,
  Link2,
  Server,
  Calendar,
  Search,
  AlertCircle,
  CheckCircle2,
  X,
  UserCheck,
  ToggleLeft,
  ToggleRight,
  Cpu,
} from 'lucide-react';
import {
  BiometricAttendanceRules,
  BiometricPunchLog,
  DailyAttendanceSummary,
  Employee,
  EmployeeBiometricMapping,
  EmployeeSalaryAdjustment,
  ZKTecoDevice,
  ZKTecoProtocol,
  ZKTecoPunchType,
  ZKTecoVerifyMode,
} from '../types';
import {
  MONTHS_LIST,
  ZKTECO_SUPPORTED_MODELS,
  exportAttendanceCsv,
  formatINR,
  generateSampleMonthPunches,
  getDefaultBioPin,
  parseZKTecoAttLog,
  toMonthKey,
} from '../utils/biometricPayroll';

interface BiometricAttendancePanelProps {
  tenantScope: string;
  employees: Employee[];
  devices: ZKTecoDevice[];
  punches: BiometricPunchLog[];
  mappings: EmployeeBiometricMapping[];
  rules: BiometricAttendanceRules;
  adjustments: EmployeeSalaryAdjustment[];
  dailyRecords: DailyAttendanceSummary[];
  selectedYear: number;
  selectedMonthIdx: number;
  onChangePeriod: (year: number, monthIdx: number) => void;
  onUpdateDevices: (devices: ZKTecoDevice[]) => void;
  onAddPunches: (punches: BiometricPunchLog[]) => { added: number; duplicates: number };
  onClearMonthPunches: (monthKey: string) => void;
  onUpdateMappings: (mappings: EmployeeBiometricMapping[]) => void;
  onUpdateRules: (rules: BiometricAttendanceRules) => void;
  onUpdateAdjustments: (adjustments: EmployeeSalaryAdjustment[]) => void;
  onSyncFromServer: () => Promise<void>;
  isSyncing: boolean;
  onToast: (msg: string) => void;
}

type BioSubTab = 'devices' | 'logs' | 'mapping' | 'rules';

const DAYS_OF_WEEK = [
  { id: 0, label: 'Sun' },
  { id: 1, label: 'Mon' },
  { id: 2, label: 'Tue' },
  { id: 3, label: 'Wed' },
  { id: 4, label: 'Thu' },
  { id: 5, label: 'Fri' },
  { id: 6, label: 'Sat' },
];

export default function BiometricAttendancePanel({
  tenantScope,
  employees,
  devices,
  punches,
  mappings,
  rules,
  adjustments,
  dailyRecords,
  selectedYear,
  selectedMonthIdx,
  onChangePeriod,
  onUpdateDevices,
  onAddPunches,
  onClearMonthPunches,
  onUpdateMappings,
  onUpdateRules,
  onUpdateAdjustments,
  onSyncFromServer,
  isSyncing,
  onToast,
}: BiometricAttendancePanelProps) {
  const [subTab, setSubTab] = useState<BioSubTab>('devices');
  const [logViewMode, setLogViewMode] = useState<'daily' | 'raw'>('daily');
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('All');
  const [copiedUrl, setCopiedUrl] = useState(false);

  // Add Device modal
  const [isAddDeviceOpen, setIsAddDeviceOpen] = useState(false);
  const [devName, setDevName] = useState('');
  const [devSerial, setDevSerial] = useState('');
  const [devModel, setDevModel] = useState(ZKTECO_SUPPORTED_MODELS[0]);
  const [devBranch, setDevBranch] = useState('Head Office');
  const [devIp, setDevIp] = useState('');
  const [devPort, setDevPort] = useState('4370');
  const [devProtocol, setDevProtocol] = useState<ZKTecoProtocol>('ADMS Push');
  const [devTimezone, setDevTimezone] = useState('Asia/Kolkata');

  // Manual Punch modal
  const [isManualPunchOpen, setIsManualPunchOpen] = useState(false);
  const [punchEmpId, setPunchEmpId] = useState(employees[0]?.id || '');
  const [punchDate, setPunchDate] = useState(() => {
    const t = new Date();
    return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`;
  });
  const [punchTime, setPunchTime] = useState('09:30');
  const [punchType, setPunchType] = useState<ZKTecoPunchType>('Check-In');
  const [punchVerify, setPunchVerify] = useState<ZKTecoVerifyMode>('Fingerprint');
  const [punchDeviceId, setPunchDeviceId] = useState(devices[0]?.id || '');

  // Salary Adjustment form
  const [adjEmpId, setAdjEmpId] = useState(employees[0]?.id || '');
  const [adjType, setAdjType] = useState<'addition' | 'deduction'>('addition');
  const [adjAmount, setAdjAmount] = useState('');
  const [adjReason, setAdjReason] = useState('');

  // File upload ref
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [importDeviceId, setImportDeviceId] = useState<string>(devices[0]?.id || '');

  const monthKey = toMonthKey(selectedYear, selectedMonthIdx);
  const monthLabel = MONTHS_LIST[selectedMonthIdx];

  const admsServerHost = typeof window !== 'undefined' ? window.location.host : 'your-crm-domain';
  const admsPushUrl = typeof window !== 'undefined' ? `${window.location.origin}/iclock/cdata` : '/iclock/cdata';

  const monthPunches = useMemo(
    () => punches.filter((p) => p.date.startsWith(monthKey)),
    [punches, monthKey]
  );

  const monthAdjustments = useMemo(
    () => adjustments.filter((a) => a.monthKey === monthKey),
    [adjustments, monthKey]
  );

  const stats = useMemo(() => {
    const present = dailyRecords.filter((r) => r.status === 'Present').length;
    const late = dailyRecords.filter((r) => r.status === 'Late').length;
    const halfDay = dailyRecords.filter((r) => r.status === 'Half Day').length;
    const absent = monthPunches.length > 0 ? dailyRecords.filter((r) => r.status === 'Absent').length : 0;
    const otHours = (dailyRecords.reduce((s, r) => s + r.overtimeMinutes, 0) / 60).toFixed(1);
    return { present, late, halfDay, absent, otHours };
  }, [dailyRecords, monthPunches.length]);

  const handleCopyAdmsUrl = async () => {
    try {
      await navigator.clipboard.writeText(admsPushUrl);
      setCopiedUrl(true);
      onToast('ZKTeco ADMS push URL copied to clipboard.');
      setTimeout(() => setCopiedUrl(false), 2000);
    } catch {
      onToast(`ADMS Endpoint: ${admsPushUrl}`);
    }
  };

  const handleRegisterDevice = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = devName.trim();
    const cleanSerial = devSerial.trim().toUpperCase();
    if (!cleanName || !cleanSerial) {
      onToast('Please enter both device name and serial number.');
      return;
    }

    if (devices.some((d) => d.serialNumber.toUpperCase() === cleanSerial)) {
      onToast(`Serial number "${cleanSerial}" is already registered in this workspace.`);
      return;
    }

    const newDevice: ZKTecoDevice = {
      id: `ZKD-${Date.now().toString().slice(-6)}`,
      tenantScope,
      name: cleanName,
      serialNumber: cleanSerial,
      model: devModel,
      branchName: devBranch.trim() || 'Head Office',
      ipAddress: devIp.trim() || undefined,
      port: Number(devPort) || 4370,
      protocol: devProtocol,
      timezone: devTimezone,
      status: 'Standby',
      enabled: true,
      totalLogsSynced: 0,
      registeredUsers: employees.length,
      createdAt: new Date().toISOString().split('T')[0],
    };

    try {
      const res = await fetch('/api/zkteco/devices', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newDevice),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        onToast(err.error || 'Saved locally; server registration returned an error.');
      }
    } catch {
      // Keep local registration functional even offline
    }

    onUpdateDevices([newDevice, ...devices]);
    setDevName('');
    setDevSerial('');
    setDevIp('');
    setIsAddDeviceOpen(false);
    onToast(`Registered ${newDevice.model} (${newDevice.serialNumber}).`);
  };

  const handleToggleDeviceEnabled = async (deviceId: string) => {
    const next = devices.map((d) =>
      d.id === deviceId ? { ...d, enabled: !d.enabled, status: !d.enabled ? 'Standby' as const : 'Offline' as const } : d
    );
    onUpdateDevices(next);
    const updated = next.find((d) => d.id === deviceId);
    if (updated) {
      fetch('/api/zkteco/devices', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updated),
      }).catch(() => {});
      onToast(`${updated.name} ${updated.enabled ? 'enabled' : 'paused'} for ADMS sync.`);
    }
  };

  const handleDeleteDevice = async (device: ZKTecoDevice) => {
    onUpdateDevices(devices.filter((d) => d.id !== device.id));
    fetch(`/api/zkteco/devices/${encodeURIComponent(device.id)}?tenantScope=${encodeURIComponent(tenantScope)}`, {
      method: 'DELETE',
    }).catch(() => {});
    onToast(`Removed biometric device ${device.name}.`);
  };

  const handleFileImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 4 * 1024 * 1024) {
      onToast('File is too large. Please upload a log file under 4 MB.');
      e.target.value = '';
      return;
    }

    try {
      const text = await file.text();
      const targetDevice = devices.find((d) => d.id === importDeviceId) || devices[0];
      const { punches: parsed, skippedLines } = parseZKTecoAttLog(text, {
        tenantScope,
        deviceId: targetDevice?.id,
        deviceSerial: targetDevice?.serialNumber || 'USB-IMPORT',
        deviceName: targetDevice?.name || `Import (${file.name.slice(0, 24)})`,
        employees,
        mappings,
      });

      if (parsed.length === 0) {
        onToast('No valid ZKTeco check-in/out lines found. Expected attlog.dat (tab-separated) or CSV.');
        e.target.value = '';
        return;
      }

      const { added, duplicates } = onAddPunches(parsed);

      // Forward to server store for unified sync
      fetch('/api/zkteco/punches/import', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ tenantScope, punches: parsed }),
      }).catch(() => {});

      // Update device stats if matched
      if (targetDevice && added > 0) {
        onUpdateDevices(
          devices.map((d) =>
            d.id === targetDevice.id
              ? {
                  ...d,
                  status: 'Online',
                  lastSyncAt: new Date().toISOString(),
                  totalLogsSynced: (d.totalLogsSynced || 0) + added,
                }
              : d
          )
        );
      }

      onToast(
        `Imported ${added} punch record(s)` +
          (duplicates > 0 ? `, ${duplicates} duplicate(s) skipped` : '') +
          (skippedLines > 0 ? `, ${skippedLines} unreadable line(s)` : '') +
          '. Payroll recalculated!'
      );
    } catch {
      onToast('Failed to read attendance file. Please try again.');
    }
    e.target.value = '';
  };

  const handleLoadDemoMonth = () => {
    if (employees.length === 0) {
      onToast('Add at least one employee in Employee Management first.');
      return;
    }

    let activeDevice = devices[0];
    let updatedDevices = devices;
    if (!activeDevice) {
      activeDevice = {
        id: `ZKD-DEMO-${Date.now().toString().slice(-4)}`,
        tenantScope,
        name: 'Main Entrance (Sample)',
        serialNumber: 'CKPG220160001',
        model: 'ZKTeco SpeedFace V5L',
        branchName: 'Head Office',
        protocol: 'ADMS Push',
        timezone: 'Asia/Kolkata',
        status: 'Standby',
        enabled: true,
        totalLogsSynced: 0,
        registeredUsers: employees.length,
        createdAt: new Date().toISOString().split('T')[0],
      };
      updatedDevices = [activeDevice, ...devices];
    }

    const demoPunches = generateSampleMonthPunches(
      employees,
      mappings,
      activeDevice,
      tenantScope,
      selectedYear,
      selectedMonthIdx,
      rules
    );
    const { added, duplicates } = onAddPunches(demoPunches);

    onUpdateDevices(
      updatedDevices.map((d) =>
        d.id === activeDevice!.id
          ? {
              ...d,
              lastSyncAt: new Date().toISOString(),
              totalLogsSynced: (d.totalLogsSynced || 0) + added,
            }
          : d
      )
    );

    // Jump straight to logs or confirm
    onToast(
      `Loaded ${added} sample test punches for ${monthLabel} ${selectedYear}` +
        (duplicates > 0 ? ` (${duplicates} already present)` : '') +
        '. Payroll updated automatically!'
    );
  };

  const handleAddManualPunch = (e: React.FormEvent) => {
    e.preventDefault();
    const emp = employees.find((item) => item.id === punchEmpId) || employees[0];
    if (!emp) return;
    const empIdx = employees.findIndex((item) => item.id === emp.id);
    const customMap = mappings.find((m) => m.employeeId === emp.id);
    const bioPin = customMap?.biometricUserId || getDefaultBioPin(emp.id, empIdx >= 0 ? empIdx : 0);
    const dev = devices.find((d) => d.id === punchDeviceId) || devices[0];

    const record: BiometricPunchLog = {
      id: `ZK-MAN-${Date.now().toString().slice(-6)}`,
      tenantScope,
      deviceId: dev?.id,
      deviceSerial: dev?.serialNumber || 'MANUAL',
      deviceName: dev?.name || 'Manual Regularization',
      biometricUserId: bioPin,
      employeeId: emp.id,
      employeeName: emp.name,
      timestamp: `${punchDate} ${punchTime}:00`,
      date: punchDate,
      time: punchTime,
      punchType,
      verifyMode: punchVerify,
      source: 'Manual Entry',
    };

    onAddPunches([record]);
    fetch('/api/zkteco/punches/import', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ tenantScope, punches: [record] }),
    }).catch(() => {});

    setIsManualPunchOpen(false);
    onToast(`Added ${punchType} punch for ${emp.name} on ${punchDate} at ${punchTime}.`);
  };

  const handleUpdateEmployeePin = (empId: string, field: keyof EmployeeBiometricMapping, value: string | number) => {
    const existing = mappings.find((m) => m.employeeId === empId);
    const empIdx = employees.findIndex((e) => e.id === empId);
    if (existing) {
      onUpdateMappings(
        mappings.map((m) => (m.employeeId === empId ? { ...m, [field]: value } : m))
      );
    } else {
      onUpdateMappings([
        ...mappings,
        {
          employeeId: empId,
          biometricUserId: getDefaultBioPin(empId, empIdx >= 0 ? empIdx : 0),
          [field]: value,
        },
      ]);
    }
  };

  const handleAddAdjustment = (e: React.FormEvent) => {
    e.preventDefault();
    const numeric = Number(adjAmount);
    if (!adjEmpId || !Number.isFinite(numeric) || numeric <= 0) {
      onToast('Enter a valid positive adjustment amount.');
      return;
    }
    const signedAmount = adjType === 'deduction' ? -Math.abs(Math.round(numeric)) : Math.abs(Math.round(numeric));
    const entry: EmployeeSalaryAdjustment = {
      id: `ADJ-${Date.now().toString().slice(-6)}`,
      employeeId: adjEmpId,
      monthKey,
      amount: signedAmount,
      reason: adjReason.trim() || (adjType === 'addition' ? 'Bonus / Incentive' : 'Advance / Recovery'),
      updatedAt: new Date().toISOString().split('T')[0],
    };
    onUpdateAdjustments([entry, ...adjustments]);
    setAdjAmount('');
    setAdjReason('');
    onToast(`Salary adjustment (${formatINR(signedAmount)}) applied for ${monthLabel} ${selectedYear}.`);
  };

  const handleToggleWeeklyOff = (dayId: number) => {
    const exists = rules.weeklyOffDays.includes(dayId);
    const next = exists
      ? rules.weeklyOffDays.filter((d) => d !== dayId)
      : [...rules.weeklyOffDays, dayId].sort();
    onUpdateRules({ ...rules, weeklyOffDays: next });
  };

  const filteredDaily = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return dailyRecords
      .filter((r) => {
        if (statusFilter !== 'All' && r.status !== statusFilter) return false;
        if (!q) return true;
        return (
          r.employeeName.toLowerCase().includes(q) ||
          r.employeeId.toLowerCase().includes(q) ||
          r.biometricUserId.toLowerCase().includes(q) ||
          r.date.includes(q) ||
          r.department.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => (b.date + b.employeeName).localeCompare(a.date + a.employeeName));
  }, [dailyRecords, searchTerm, statusFilter]);

  const filteredRawPunches = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return monthPunches
      .filter((p) => {
        if (!q) return true;
        return (
          (p.employeeName || '').toLowerCase().includes(q) ||
          p.biometricUserId.toLowerCase().includes(q) ||
          p.deviceName.toLowerCase().includes(q) ||
          p.deviceSerial.toLowerCase().includes(q) ||
          p.date.includes(q)
        );
      })
      .sort((a, b) => b.timestamp.localeCompare(a.timestamp));
  }, [monthPunches, searchTerm]);

  const statusBadgeClass = (status: DailyAttendanceSummary['status']) => {
    switch (status) {
      case 'Present':
        return 'bg-emerald-50 text-emerald-700 border-emerald-200';
      case 'Late':
        return 'bg-amber-50 text-amber-700 border-amber-200';
      case 'Half Day':
        return 'bg-orange-50 text-orange-700 border-orange-200';
      case 'Absent':
        return 'bg-rose-50 text-rose-700 border-rose-200';
      case 'On Leave':
        return 'bg-sky-50 text-[#0b74f0] border-sky-200';
      default:
        return 'bg-slate-100 text-slate-600 border-slate-200';
    }
  };

  return (
    <div className="space-y-5">
      {/* Top Banner: ZKTeco Biometric Control Center */}
      <div className="bg-gradient-to-r from-[#041845] via-[#082458] to-[#031338] text-white rounded-2xl p-5 border border-[#0b2b6b] shadow-sm flex flex-col xl:flex-row justify-between items-start xl:items-center gap-4">
        <div className="flex items-start gap-3.5">
          <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-[#0b78f4] to-[#005be0] flex items-center justify-center shadow-sm shrink-0">
            <Fingerprint className="w-6 h-6 text-white" />
          </div>
          <div>
            <h2 className="text-sm font-black tracking-tight flex items-center gap-2 flex-wrap">
              ZKTeco Biometric Attendance Integration
              <span className="px-2 py-0.5 rounded-md bg-[#16c2ff]/20 border border-[#16c2ff]/40 text-[#16c2ff] text-[10px] font-bold">
                ADMS / iClock Ready
              </span>
            </h2>
            <p className="text-[11px] text-sky-100/80 mt-1 max-w-2xl">
              Connect all ZKTeco fingerprint, face, palm, and RFID machines (F18, K40, uFace, SpeedFace, SenseFace, MB, iClock &amp; more) via HTTP ADMS push or USB <span className="font-mono text-[#16c2ff]">attlog.dat</span> / CSV import to auto-calculate monthly payroll.
            </p>
          </div>
        </div>

        {/* Period Selector + Global Sync Actions */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1.5 bg-white/10 border border-white/15 rounded-xl px-2.5 py-1.5 text-xs">
            <Calendar className="w-3.5 h-3.5 text-[#16c2ff]" />
            <select
              aria-label="Attendance Month"
              value={selectedMonthIdx}
              onChange={(e) => onChangePeriod(selectedYear, Number(e.target.value))}
              className="bg-transparent text-white font-bold focus:outline-none cursor-pointer"
            >
              {MONTHS_LIST.map((m, i) => (
                <option key={m} value={i} className="text-[#082458]">
                  {m}
                </option>
              ))}
            </select>
            <select
              aria-label="Attendance Year"
              value={selectedYear}
              onChange={(e) => onChangePeriod(Number(e.target.value), selectedMonthIdx)}
              className="bg-transparent text-white font-bold focus:outline-none cursor-pointer"
            >
              {[2024, 2025, 2026, 2027, 2028].map((y) => (
                <option key={y} value={y} className="text-[#082458]">
                  {y}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={onSyncFromServer}
            disabled={isSyncing}
            className="px-3.5 py-2 rounded-xl bg-gradient-to-r from-[#0b78f4] to-[#005be0] hover:from-[#0768d8] hover:to-[#004ec4] text-white text-xs font-bold flex items-center gap-1.5 shadow-sm transition cursor-pointer disabled:opacity-60"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
            {isSyncing ? 'Syncing...' : 'Sync All Devices'}
          </button>

          <button
            type="button"
            onClick={() => setIsAddDeviceOpen(true)}
            className="px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 text-white text-xs font-bold flex items-center gap-1.5 transition cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" /> Add ZKTeco Machine
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-3">
        <div className="bg-white rounded-xl border border-slate-200/80 p-3.5">
          <span className="text-[10px] font-bold uppercase text-slate-400">Devices Registered</span>
          <p className="text-xl font-black text-[#082458] tabular-nums mt-0.5">{devices.length}</p>
          <span className="text-[10px] text-emerald-600 font-semibold">
            {devices.filter((d) => d.enabled).length} active for sync
          </span>
        </div>
        <div className="bg-white rounded-xl border border-slate-200/80 p-3.5">
          <span className="text-[10px] font-bold uppercase text-slate-400">Synced Punches</span>
          <p className="text-xl font-black text-[#0b74f0] tabular-nums mt-0.5">{monthPunches.length}</p>
          <span className="text-[10px] text-slate-500 font-medium">{monthLabel} {selectedYear}</span>
        </div>
        <div className="bg-white rounded-xl border border-slate-200/80 p-3.5">
          <span className="text-[10px] font-bold uppercase text-slate-400">On-Time Days</span>
          <p className="text-xl font-black text-emerald-600 tabular-nums mt-0.5">{stats.present}</p>
          <span className="text-[10px] text-slate-500 font-medium">Employee-days</span>
        </div>
        <div className="bg-white rounded-xl border border-slate-200/80 p-3.5">
          <span className="text-[10px] font-bold uppercase text-slate-400">Late Arrivals</span>
          <p className="text-xl font-black text-amber-600 tabular-nums mt-0.5">{stats.late}</p>
          <span className="text-[10px] text-slate-500 font-medium">Past {rules.graceMinutes}m grace</span>
        </div>
        <div className="bg-white rounded-xl border border-slate-200/80 p-3.5">
          <span className="text-[10px] font-bold uppercase text-slate-400">Absences / Half</span>
          <p className="text-xl font-black text-rose-600 tabular-nums mt-0.5">
            {stats.absent} <span className="text-xs font-bold text-orange-500">/ {stats.halfDay}</span>
          </p>
          <span className="text-[10px] text-slate-500 font-medium">Auto-deducted</span>
        </div>
        <div className="bg-white rounded-xl border border-slate-200/80 p-3.5">
          <span className="text-[10px] font-bold uppercase text-slate-400">Overtime Logged</span>
          <p className="text-xl font-black text-[#082458] tabular-nums mt-0.5">{stats.otHours}h</p>
          <span className="text-[10px] text-[#0b74f0] font-semibold">{rules.otRateMultiplier}× OT rate</span>
        </div>
      </div>

      {/* Inner Sub-Tab Bar */}
      <div className="flex flex-wrap items-center gap-1.5 bg-white p-1.5 rounded-xl border border-slate-200/80">
        {[
          { id: 'devices' as BioSubTab, label: `ZKTeco Devices (${devices.length})`, icon: Cpu },
          { id: 'logs' as BioSubTab, label: `Attendance Logs (${monthPunches.length})`, icon: Clock },
          { id: 'mapping' as BioSubTab, label: 'Employee PIN Mapping', icon: Link2 },
          { id: 'rules' as BioSubTab, label: 'Rules & Adjustments', icon: Sliders },
        ].map((t) => {
          const Icon = t.icon;
          const active = subTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setSubTab(t.id)}
              className={`px-3.5 py-2 rounded-lg text-xs font-bold flex items-center gap-1.5 transition cursor-pointer ${
                active
                  ? 'bg-gradient-to-r from-[#0b78f4] to-[#005be0] text-white shadow-xs'
                  : 'text-slate-600 hover:bg-[#eef4fb] hover:text-[#082458]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {t.label}
            </button>
          );
        })}
      </div>

      {/* ================= SUB-TAB 1: DEVICES & ADMS SYNC ================= */}
      {subTab === 'devices' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
          {/* Device Cards */}
          <div className="xl:col-span-8 space-y-4">
            <div className="bg-white rounded-2xl border border-slate-200/80 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-slate-100">
                <div>
                  <h3 className="text-xs font-black uppercase tracking-wider text-[#082458]">
                    Connected ZKTeco Biometric Terminals
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    Manage all registered ZKTeco devices in this workspace. Enabled terminals push check-in/out records directly to payroll.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleLoadDemoMonth}
                    className="px-3 py-1.5 rounded-lg bg-[#eef4fb] hover:bg-[#dceafb] text-[#0b74f0] border border-[#0b74f0]/20 text-[11px] font-bold transition cursor-pointer"
                    title="Generate sample biometric punches for testing payroll math"
                  >
                    Load Sample Month Logs
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsAddDeviceOpen(true)}
                    className="px-3 py-1.5 rounded-lg bg-[#041845] hover:bg-[#082458] text-white text-[11px] font-bold flex items-center gap-1 transition cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" /> Register Machine
                  </button>
                </div>
              </div>

              {devices.length === 0 ? (
                <div className="py-10 px-4 text-center rounded-xl border border-dashed border-slate-200 bg-slate-50/60 space-y-2">
                  <Fingerprint className="w-9 h-9 text-slate-300 mx-auto" />
                  <p className="text-xs font-bold text-[#082458]">No ZKTeco machines registered yet</p>
                  <p className="text-[11px] text-slate-500 max-w-md mx-auto">
                    Add your ZKTeco device serial number to enable automatic ADMS push synchronization, or import an <span className="font-mono">attlog.dat</span> / CSV file directly.
                  </p>
                  <div className="flex items-center justify-center gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() => setIsAddDeviceOpen(true)}
                      className="px-4 py-2 rounded-lg bg-gradient-to-r from-[#0b78f4] to-[#005be0] text-white text-xs font-bold cursor-pointer"
                    >
                      Add First ZKTeco Machine
                    </button>
                    <button
                      type="button"
                      onClick={handleLoadDemoMonth}
                      className="px-4 py-2 rounded-lg bg-white border border-slate-200 text-[#082458] text-xs font-bold hover:bg-slate-50 cursor-pointer"
                    >
                      Try With Sample Logs
                    </button>
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {devices.map((dev) => (
                    <div
                      key={dev.id}
                      className="rounded-xl border border-slate-200 p-4 bg-white hover:border-[#0b74f0]/40 transition space-y-3"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span
                              className={`w-2 h-2 rounded-full shrink-0 ${
                                !dev.enabled
                                  ? 'bg-slate-300'
                                  : dev.status === 'Online'
                                  ? 'bg-emerald-500'
                                  : 'bg-amber-400'
                              }`}
                            />
                            <h4 className="text-xs font-extrabold text-[#082458] truncate">{dev.name}</h4>
                          </div>
                          <p className="text-[11px] font-semibold text-[#0b74f0] mt-0.5">{dev.model}</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleToggleDeviceEnabled(dev.id)}
                          className={`inline-flex items-center gap-1 text-[10px] font-bold px-2 py-1 rounded-lg border cursor-pointer shrink-0 ${
                            dev.enabled
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              : 'bg-slate-100 text-slate-500 border-slate-200'
                          }`}
                          title="Enable or disable sync for this machine"
                        >
                          {dev.enabled ? (
                            <ToggleRight className="w-3.5 h-3.5" />
                          ) : (
                            <ToggleLeft className="w-3.5 h-3.5" />
                          )}
                          {dev.enabled ? 'Enabled' : 'Paused'}
                        </button>
                      </div>

                      <div className="grid grid-cols-2 gap-2 text-[10.5px] bg-[#eef4fb]/60 rounded-lg p-2.5 border border-slate-100">
                        <div>
                          <span className="text-slate-400 block">Serial No. (SN)</span>
                          <span className="font-mono font-bold text-[#082458]">{dev.serialNumber}</span>
                        </div>
                        <div>
                          <span className="text-slate-400 block">Branch / Location</span>
                          <span className="font-semibold text-[#082458] truncate block">{dev.branchName}</span>
                        </div>
                        <div>
                          <span className="text-slate-400 block">Protocol</span>
                          <span className="font-semibold text-slate-700">{dev.protocol}</span>
                        </div>
                        <div>
                          <span className="text-slate-400 block">Synced Logs</span>
                          <span className="font-mono font-bold text-[#082458] tabular-nums">
                            {(dev.totalLogsSynced || 0).toLocaleString('en-IN')}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center justify-between text-[10px] text-slate-500 pt-1">
                        <span>
                          {dev.lastSyncAt
                            ? `Last sync: ${new Date(dev.lastSyncAt).toLocaleString()}`
                            : 'Awaiting first ADMS push or import'}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleDeleteDevice(dev)}
                          className="p-1 text-slate-400 hover:text-rose-600 rounded transition cursor-pointer"
                          title="Remove device"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Bulk USB / File Import Card */}
            <div className="bg-white rounded-2xl border border-slate-200/80 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-xs font-black uppercase tracking-wider text-[#082458] flex items-center gap-1.5">
                    <Upload className="w-3.5 h-3.5 text-[#0b74f0]" />
                    Import Attendance Log File (USB `attlog.dat` / `.txt` / `.csv`)
                  </h3>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    Export attendance directly from any ZKTeco machine via USB flash drive or ZKTime / BioTime CSV and upload here to sync &amp; compute payroll instantly.
                  </p>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                <select
                  aria-label="Source ZKTeco Device"
                  value={importDeviceId || devices[0]?.id || ''}
                  onChange={(e) => setImportDeviceId(e.target.value)}
                  className="text-xs border border-slate-200 rounded-xl px-3 py-2 bg-slate-50 font-semibold text-[#082458]"
                >
                  {devices.length === 0 ? (
                    <option value="">Default Import Device</option>
                  ) : (
                    devices.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name} ({d.serialNumber})
                      </option>
                    ))
                  )}
                </select>

                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".dat,.txt,.csv"
                  onChange={handleFileImport}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="px-4 py-2 rounded-xl bg-gradient-to-r from-[#0b78f4] to-[#005be0] hover:from-[#0768d8] hover:to-[#004ec4] text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5" /> Choose ZKTeco File (.dat / .csv)
                </button>
              </div>
              <p className="text-[10px] font-mono text-slate-400 bg-slate-50 rounded-lg px-3 py-2 border border-slate-100">
                Format example: 101&nbsp;&nbsp;2026-12-01 09:28:12&nbsp;&nbsp;0&nbsp;&nbsp;1 (PIN, Timestamp, 0=In/1=Out, 1=Finger/15=Face/2=Card)
              </p>
            </div>
          </div>

          {/* ADMS Cloud Push Setup Guide */}
          <div className="xl:col-span-4 bg-[#041845] text-white rounded-2xl p-5 border border-[#0b2b6b] space-y-4">
            <div className="flex items-center gap-2">
              <Server className="w-4 h-4 text-[#16c2ff]" />
              <h4 className="text-xs font-black uppercase tracking-wider">ADMS / iClock Cloud Setup</h4>
            </div>

            <p className="text-[11px] text-sky-100/80 leading-relaxed">
              Configure your physical ZKTeco device to push punches automatically over HTTPS/HTTP into this CRM — no static office IP or port forwarding needed.
            </p>

            <div className="bg-white/10 rounded-xl p-3 border border-white/15 space-y-1.5">
              <span className="text-[9.5px] uppercase font-bold text-[#16c2ff] tracking-wider block">
                Server Push Endpoint (ADMS)
              </span>
              <div className="flex items-center gap-2">
                <code className="text-[10.5px] font-mono text-white break-all flex-1">{admsPushUrl}</code>
                <button
                  type="button"
                  onClick={handleCopyAdmsUrl}
                  className="p-1.5 rounded-lg bg-[#0b74f0] hover:bg-[#005be0] text-white cursor-pointer shrink-0"
                  title="Copy push URL"
                >
                  {copiedUrl ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                </button>
              </div>
              <p className="text-[10px] text-sky-100/70 font-mono pt-1">
                Host: {admsServerHost}
              </p>
            </div>

            <ol className="text-[11px] text-sky-100/90 space-y-2 list-decimal list-inside">
              <li>
                Open <strong>Menu &rarr; Comm. &rarr; Cloud Server Setting</strong> on the ZKTeco machine.
              </li>
              <li>
                Enable <strong>Domain Name</strong>, enter <span className="font-mono text-[#16c2ff]">{admsServerHost}</span>, and set Port to <strong>443</strong> (HTTPS) or your deployment port.
              </li>
              <li>
                Register the exact device <strong>Serial Number (SN)</strong> from <em>System Info</em> on the left panel.
              </li>
              <li>
                Click <strong>Sync All Devices</strong> here anytime to pull newly pushed punches into Payroll.
              </li>
            </ol>

            <div className="rounded-xl bg-[#082458] border border-[#16c2ff]/25 p-3 text-[10px] text-sky-100/80 space-y-1">
              <span className="font-bold text-[#16c2ff] block">Optional Security Key</span>
              Set <code className="font-mono text-white">ZKTECO_ADMS_KEY</code> in server environment variables to require a shared header/query token on device push requests.
            </div>
          </div>
        </div>
      )}

      {/* ================= SUB-TAB 2: DAILY ATTENDANCE & RAW PUNCHES ================= */}
      {subTab === 'logs' && (
        <div className="bg-white rounded-2xl border border-slate-200/80 p-4 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100">
            <div className="flex items-center gap-1.5 bg-slate-100 p-1 rounded-lg">
              <button
                type="button"
                onClick={() => setLogViewMode('daily')}
                className={`px-3 py-1.5 rounded-md text-xs font-bold cursor-pointer ${
                  logViewMode === 'daily' ? 'bg-white text-[#082458] shadow-xs' : 'text-slate-500'
                }`}
              >
                Daily Summary ({dailyRecords.length})
              </button>
              <button
                type="button"
                onClick={() => setLogViewMode('raw')}
                className={`px-3 py-1.5 rounded-md text-xs font-bold cursor-pointer ${
                  logViewMode === 'raw' ? 'bg-white text-[#082458] shadow-xs' : 'text-slate-500'
                }`}
              >
                Raw Biometric Punches ({monthPunches.length})
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2" />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Search employee, PIN, date..."
                  className="text-xs pl-8 pr-3 py-1.5 border border-slate-200 rounded-lg bg-slate-50 focus:bg-white focus:outline-none focus:border-[#0b74f0]"
                />
              </div>

              {logViewMode === 'daily' && (
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="text-xs border border-slate-200 rounded-lg px-2.5 py-1.5 bg-slate-50 font-semibold text-[#082458]"
                >
                  {['All', 'Present', 'Late', 'Half Day', 'Absent', 'On Leave', 'Weekly Off'].map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              )}

              <button
                type="button"
                onClick={() => {
                  setPunchEmpId(employees[0]?.id || '');
                  setPunchDeviceId(devices[0]?.id || '');
                  setIsManualPunchOpen(true);
                }}
                className="px-3 py-1.5 rounded-lg bg-[#041845] hover:bg-[#082458] text-white text-xs font-bold flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> Add Punch
              </button>

              <button
                type="button"
                onClick={() => exportAttendanceCsv(filteredDaily, monthLabel, selectedYear)}
                className="px-3 py-1.5 rounded-lg bg-[#eef4fb] hover:bg-[#dceafb] text-[#0b74f0] border border-[#0b74f0]/20 text-xs font-bold flex items-center gap-1 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" /> Export CSV
              </button>

              {monthPunches.length > 0 && (
                <button
                  type="button"
                  onClick={() => onClearMonthPunches(monthKey)}
                  className="px-2.5 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-600 border border-rose-200 text-xs font-bold cursor-pointer"
                  title="Clear punches for selected month"
                >
                  Clear Month
                </button>
              )}
            </div>
          </div>

          {logViewMode === 'daily' ? (
            <div className="overflow-x-auto rounded-xl border border-slate-200">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-500 font-extrabold uppercase text-[9px] border-b border-slate-200">
                  <tr>
                    <th className="p-3">Date</th>
                    <th className="p-3">Employee</th>
                    <th className="p-3">PIN</th>
                    <th className="p-3">Check-In</th>
                    <th className="p-3">Check-Out</th>
                    <th className="p-3 text-right">Work Hrs</th>
                    <th className="p-3 text-right">Late</th>
                    <th className="p-3 text-right">Overtime</th>
                    <th className="p-3">Status</th>
                    <th className="p-3">Device</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredDaily.length === 0 ? (
                    <tr>
                      <td colSpan={10} className="py-10 text-center text-slate-400 italic">
                        No attendance records match the selected filters. Sync a ZKTeco device, import an attlog file, or load sample month logs.
                      </td>
                    </tr>
                  ) : (
                    filteredDaily.slice(0, 200).map((row) => (
                      <tr key={`${row.employeeId}-${row.date}`} className="hover:bg-[#eef4fb]/40">
                        <td className="p-3 font-mono font-semibold text-[#082458] whitespace-nowrap">{row.date}</td>
                        <td className="p-3">
                          <span className="font-bold text-[#082458] block">{row.employeeName}</span>
                          <span className="text-[10px] text-slate-400">{row.department}</span>
                        </td>
                        <td className="p-3 font-mono text-slate-600">{row.biometricUserId}</td>
                        <td className="p-3 font-mono text-emerald-700 font-semibold">{row.checkIn || '—'}</td>
                        <td className="p-3 font-mono text-[#082458] font-semibold">{row.checkOut || '—'}</td>
                        <td className="p-3 font-mono text-right tabular-nums">
                          {row.workHours > 0 ? `${row.workHours.toFixed(2)}h` : '—'}
                        </td>
                        <td className="p-3 font-mono text-right tabular-nums text-amber-600">
                          {row.lateMinutes > 0 ? `${row.lateMinutes}m` : '—'}
                        </td>
                        <td className="p-3 font-mono text-right tabular-nums text-[#0b74f0]">
                          {row.overtimeMinutes > 0 ? `${(row.overtimeMinutes / 60).toFixed(2)}h` : '—'}
                        </td>
                        <td className="p-3">
                          <span className={`inline-block px-2 py-0.5 rounded-md border text-[10px] font-bold ${statusBadgeClass(row.status)}`}>
                            {row.leaveType || row.status}
                          </span>
                        </td>
                        <td className="p-3 text-[11px] text-slate-500 truncate max-w-[140px]">
                          {row.deviceName || '—'}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
              {filteredDaily.length > 200 && (
                <p className="text-[10.5px] text-slate-500 bg-slate-50 px-3 py-2 border-t border-slate-100">
                  Showing first 200 of {filteredDaily.length} rows. Export CSV to view the full monthly attendance ledger.
                </p>
              )}
            </div>
          ) : (
            <div className="overflow-x-auto rounded-xl border border-slate-200">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-500 font-extrabold uppercase text-[9px] border-b border-slate-200">
                  <tr>
                    <th className="p-3">Timestamp</th>
                    <th className="p-3">Biometric PIN</th>
                    <th className="p-3">Mapped Employee</th>
                    <th className="p-3">Punch Type</th>
                    <th className="p-3">Verify Mode</th>
                    <th className="p-3">Device / SN</th>
                    <th className="p-3">Source</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredRawPunches.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-10 text-center text-slate-400 italic">
                        No raw biometric punches synchronized for {monthLabel} {selectedYear}.
                      </td>
                    </tr>
                  ) : (
                    filteredRawPunches.slice(0, 250).map((p) => (
                      <tr key={p.id} className="hover:bg-[#eef4fb]/40">
                        <td className="p-3 font-mono font-semibold text-[#082458] whitespace-nowrap">{p.timestamp}</td>
                        <td className="p-3 font-mono text-[#0b74f0] font-bold">{p.biometricUserId}</td>
                        <td className="p-3 font-semibold text-[#082458]">
                          {p.employeeName || (
                            <span className="text-amber-600 text-[10.5px]">Unmapped PIN</span>
                          )}
                        </td>
                        <td className="p-3">
                          <span
                            className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${
                              p.punchType === 'Check-Out' || p.punchType === 'OT-Out'
                                ? 'bg-indigo-50 text-indigo-700'
                                : 'bg-emerald-50 text-emerald-700'
                            }`}
                          >
                            {p.punchType}
                          </span>
                        </td>
                        <td className="p-3 text-slate-600">{p.verifyMode}</td>
                        <td className="p-3 text-slate-600">
                          <span className="font-semibold block">{p.deviceName}</span>
                          <span className="text-[10px] font-mono text-slate-400">{p.deviceSerial}</span>
                        </td>
                        <td className="p-3">
                          <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${p.source === 'Demo Sync' ? 'bg-amber-50 text-amber-700' : 'bg-[#eef4fb] text-[#0b74f0]'}`}>
                            {p.source}
                          </span>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* ================= SUB-TAB 3: EMPLOYEE <-> BIOMETRIC PIN MAPPING ================= */}
      {subTab === 'mapping' && (
        <div className="bg-white rounded-2xl border border-slate-200/80 p-4 space-y-3">
          <div className="pb-2 border-b border-slate-100">
            <h3 className="text-xs font-black uppercase tracking-wider text-[#082458] flex items-center gap-1.5">
              <UserCheck className="w-4 h-4 text-[#0b74f0]" />
              Employee &harr; ZKTeco Enroll PIN &amp; Shift Mapping
            </h3>
            <p className="text-[11px] text-slate-500">
              Match each employee's User ID enrolled inside your ZKTeco biometric machines so incoming check-in/out punches link accurately to payroll.
            </p>
          </div>

          <div className="overflow-x-auto rounded-xl border border-slate-200">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 font-extrabold uppercase text-[9px] border-b border-slate-200">
                <tr>
                  <th className="p-3">Employee</th>
                  <th className="p-3">Department</th>
                  <th className="p-3">ZKTeco User PIN</th>
                  <th className="p-3">Shift Start</th>
                  <th className="p-3">Shift End</th>
                  <th className="p-3">Grace (mins)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {employees.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-10 text-center text-slate-400 italic">
                      Add employees in Employee Management to map their biometric PINs.
                    </td>
                  </tr>
                ) : (
                  employees.map((emp, idx) => {
                    const m = mappings.find((item) => item.employeeId === emp.id);
                    const pinVal = m?.biometricUserId ?? getDefaultBioPin(emp.id, idx);
                    return (
                      <tr key={emp.id} className="hover:bg-[#eef4fb]/40">
                        <td className="p-3">
                          <span className="font-bold text-[#082458] block">{emp.name}</span>
                          <span className="text-[10px] font-mono text-slate-400">{emp.id}</span>
                        </td>
                        <td className="p-3 text-slate-600">{emp.department}</td>
                        <td className="p-3">
                          <input
                            type="text"
                            value={pinVal}
                            onChange={(e) =>
                              handleUpdateEmployeePin(emp.id, 'biometricUserId', e.target.value.trim())
                            }
                            className="w-28 font-mono text-xs font-bold border border-slate-200 rounded-lg px-2 py-1 bg-slate-50 focus:bg-white focus:border-[#0b74f0] focus:outline-none"
                          />
                        </td>
                        <td className="p-3">
                          <input
                            type="time"
                            value={m?.shiftStart || rules.shiftStart}
                            onChange={(e) => handleUpdateEmployeePin(emp.id, 'shiftStart', e.target.value)}
                            className="text-xs font-mono border border-slate-200 rounded-lg px-2 py-1 bg-slate-50 focus:bg-white"
                          />
                        </td>
                        <td className="p-3">
                          <input
                            type="time"
                            value={m?.shiftEnd || rules.shiftEnd}
                            onChange={(e) => handleUpdateEmployeePin(emp.id, 'shiftEnd', e.target.value)}
                            className="text-xs font-mono border border-slate-200 rounded-lg px-2 py-1 bg-slate-50 focus:bg-white"
                          />
                        </td>
                        <td className="p-3">
                          <input
                            type="number"
                            min={0}
                            max={120}
                            value={m?.graceMinutes ?? rules.graceMinutes}
                            onChange={(e) =>
                              handleUpdateEmployeePin(emp.id, 'graceMinutes', Math.max(0, Number(e.target.value) || 0))
                            }
                            className="w-20 text-xs font-mono border border-slate-200 rounded-lg px-2 py-1 bg-slate-50 focus:bg-white"
                          />
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ================= SUB-TAB 4: ATTENDANCE RULES & SALARY ADJUSTMENTS ================= */}
      {subTab === 'rules' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
          {/* Shift / Late / OT / Deduction Rules */}
          <div className="xl:col-span-7 bg-white rounded-2xl border border-slate-200/80 p-5 space-y-4">
            <h3 className="text-xs font-black uppercase tracking-wider text-[#082458] pb-2 border-b border-slate-100">
              Attendance &amp; Payroll Calculation Policies
            </h3>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              <div>
                <label className="text-[10px] font-bold uppercase text-slate-500 block mb-1">Shift Start</label>
                <input
                  type="time"
                  value={rules.shiftStart}
                  onChange={(e) => onUpdateRules({ ...rules, shiftStart: e.target.value })}
                  className="w-full border border-slate-200 rounded-lg p-2 font-mono bg-slate-50"
                />
              </div>
              <div>
                <label className="text-[10px] font-bold uppercase text-slate-500 block mb-1">Shift End</label>
                <input
                  type="time"
                  value={rules.shiftEnd}
                  onChange={(e) => onUpdateRules({ ...rules, shiftEnd: e.target.value })}
                  className="w-full border border-slate-200 rounded-lg p-2 font-mono bg-slate-50"
                />
              </div>
              <div>
                <label className="text-[10px] font-bold uppercase text-slate-500 block mb-1">Grace (mins)</label>
                <input
                  type="number"
                  min={0}
                  max={120}
                  value={rules.graceMinutes}
                  onChange={(e) => onUpdateRules({ ...rules, graceMinutes: Math.max(0, Number(e.target.value) || 0) })}
                  className="w-full border border-slate-200 rounded-lg p-2 font-mono bg-slate-50"
                />
              </div>
              <div>
                <label className="text-[10px] font-bold uppercase text-slate-500 block mb-1">Half-Day (&lt; hrs)</label>
                <input
                  type="number"
                  min={1}
                  max={8}
                  step={0.5}
                  value={rules.halfDayHours}
                  onChange={(e) => onUpdateRules({ ...rules, halfDayHours: Number(e.target.value) || 4.5 })}
                  className="w-full border border-slate-200 rounded-lg p-2 font-mono bg-slate-50"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-[10px] font-bold uppercase text-slate-500 block">Weekly Off Days</label>
              <div className="flex flex-wrap gap-1.5">
                {DAYS_OF_WEEK.map((d) => {
                  const selected = rules.weeklyOffDays.includes(d.id);
                  return (
                    <button
                      key={d.id}
                      type="button"
                      onClick={() => handleToggleWeeklyOff(d.id)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold border cursor-pointer transition ${
                        selected
                          ? 'bg-[#0b74f0] text-white border-[#0b74f0]'
                          : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-[#eef4fb]'
                      }`}
                    >
                      {d.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs pt-1">
              <div>
                <label className="text-[10px] font-bold uppercase text-slate-500 block mb-1">Paid Public Holidays</label>
                <input
                  type="number"
                  min={0}
                  max={10}
                  value={rules.includeHolidaysCount}
                  onChange={(e) => onUpdateRules({ ...rules, includeHolidaysCount: Math.max(0, Number(e.target.value) || 0) })}
                  className="w-full border border-slate-200 rounded-lg p-2 font-mono bg-slate-50"
                />
              </div>
              <div>
                <label className="text-[10px] font-bold uppercase text-slate-500 block mb-1">OT Threshold (mins)</label>
                <input
                  type="number"
                  min={0}
                  max={180}
                  value={rules.otThresholdMinutes}
                  onChange={(e) => onUpdateRules({ ...rules, otThresholdMinutes: Math.max(0, Number(e.target.value) || 0) })}
                  className="w-full border border-slate-200 rounded-lg p-2 font-mono bg-slate-50"
                />
              </div>
              <div>
                <label className="text-[10px] font-bold uppercase text-slate-500 block mb-1">OT Rate Multiplier</label>
                <select
                  value={rules.otRateMultiplier}
                  onChange={(e) => onUpdateRules({ ...rules, otRateMultiplier: Number(e.target.value) })}
                  className="w-full border border-slate-200 rounded-lg p-2 font-bold bg-slate-50"
                >
                  <option value={1}>1.0× Hourly Rate</option>
                  <option value={1.5}>1.5× Hourly Rate</option>
                  <option value={2}>2.0× Hourly Rate</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs pt-1">
              <div>
                <label className="text-[10px] font-bold uppercase text-slate-500 block mb-1">Late Arrival Deduction Mode</label>
                <select
                  value={rules.lateDeductionMode}
                  onChange={(e) =>
                    onUpdateRules({
                      ...rules,
                      lateDeductionMode: e.target.value as BiometricAttendanceRules['lateDeductionMode'],
                    })
                  }
                  className="w-full border border-slate-200 rounded-lg p-2 font-semibold bg-slate-50"
                >
                  <option value="half_day_per_n">Half-day cut every N late arrivals</option>
                  <option value="fixed_per_late">Fixed ₹ fine per late arrival</option>
                  <option value="hourly_prorata">Pro-rata by late minutes</option>
                  <option value="none">No late deduction</option>
                </select>
              </div>

              {rules.lateDeductionMode === 'half_day_per_n' && (
                <div>
                  <label className="text-[10px] font-bold uppercase text-slate-500 block mb-1">Late Arrivals per Half-Day</label>
                  <input
                    type="number"
                    min={1}
                    max={10}
                    value={rules.lateEveryN}
                    onChange={(e) => onUpdateRules({ ...rules, lateEveryN: Math.max(1, Number(e.target.value) || 3) })}
                    className="w-full border border-slate-200 rounded-lg p-2 font-mono bg-slate-50"
                  />
                </div>
              )}

              {rules.lateDeductionMode === 'fixed_per_late' && (
                <div>
                  <label className="text-[10px] font-bold uppercase text-slate-500 block mb-1">Fine per Late Arrival (₹)</label>
                  <input
                    type="number"
                    min={0}
                    value={rules.lateFixedAmount}
                    onChange={(e) => onUpdateRules({ ...rules, lateFixedAmount: Math.max(0, Number(e.target.value) || 0) })}
                    className="w-full border border-slate-200 rounded-lg p-2 font-mono bg-slate-50"
                  />
                </div>
              )}
            </div>

            <div className="flex flex-wrap gap-3 pt-2 border-t border-slate-100 text-xs">
              <label className="inline-flex items-center gap-2 font-semibold text-[#082458] cursor-pointer">
                <input
                  type="checkbox"
                  checked={rules.otEnabled}
                  onChange={(e) => onUpdateRules({ ...rules, otEnabled: e.target.checked })}
                  className="accent-[#0b74f0]"
                />
                Pay Overtime
              </label>
              <label className="inline-flex items-center gap-2 font-semibold text-[#082458] cursor-pointer">
                <input
                  type="checkbox"
                  checked={rules.deductAbsences}
                  onChange={(e) => onUpdateRules({ ...rules, deductAbsences: e.target.checked })}
                  className="accent-[#0b74f0]"
                />
                Deduct Absences &amp; Half-Days
              </label>
              <label className="inline-flex items-center gap-2 font-semibold text-[#082458] cursor-pointer">
                <input
                  type="checkbox"
                  checked={rules.deductUnpaidLeave}
                  onChange={(e) => onUpdateRules({ ...rules, deductUnpaidLeave: e.target.checked })}
                  className="accent-[#0b74f0]"
                />
                Deduct Unpaid Leaves (LWP)
              </label>
            </div>
          </div>

          {/* Per-Employee Monthly Salary Adjustments */}
          <div className="xl:col-span-5 bg-white rounded-2xl border border-slate-200/80 p-5 space-y-4">
            <h3 className="text-xs font-black uppercase tracking-wider text-[#082458] pb-2 border-b border-slate-100">
              Salary Adjustments ({monthLabel} {selectedYear})
            </h3>

            <form onSubmit={handleAddAdjustment} className="space-y-3 text-xs">
              <div>
                <label className="text-[10px] font-bold uppercase text-slate-500 block mb-1">Employee</label>
                <select
                  value={adjEmpId}
                  onChange={(e) => setAdjEmpId(e.target.value)}
                  className="w-full border border-slate-200 rounded-lg p-2 bg-slate-50 font-semibold text-[#082458]"
                >
                  {employees.map((emp) => (
                    <option key={emp.id} value={emp.id}>
                      {emp.name} ({emp.id})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="text-[10px] font-bold uppercase text-slate-500 block mb-1">Type</label>
                  <select
                    value={adjType}
                    onChange={(e) => setAdjType(e.target.value as 'addition' | 'deduction')}
                    className="w-full border border-slate-200 rounded-lg p-2 bg-slate-50 font-semibold"
                  >
                    <option value="addition">+ Bonus / Addition</option>
                    <option value="deduction">- Deduction / Advance</option>
                  </select>
                </div>
                <div>
                  <label className="text-[10px] font-bold uppercase text-slate-500 block mb-1">Amount (₹)</label>
                  <input
                    type="number"
                    min={1}
                    required
                    value={adjAmount}
                    onChange={(e) => setAdjAmount(e.target.value)}
                    placeholder="2500"
                    className="w-full border border-slate-200 rounded-lg p-2 font-mono bg-slate-50"
                  />
                </div>
              </div>

              <div>
                <label className="text-[10px] font-bold uppercase text-slate-500 block mb-1">Reason / Note</label>
                <input
                  type="text"
                  value={adjReason}
                  onChange={(e) => setAdjReason(e.target.value)}
                  placeholder="Performance bonus, salary advance recovery..."
                  className="w-full border border-slate-200 rounded-lg p-2 bg-slate-50"
                />
              </div>

              <button
                type="submit"
                className="w-full py-2 rounded-xl bg-gradient-to-r from-[#0b78f4] to-[#005be0] text-white font-bold text-xs cursor-pointer"
              >
                Apply Salary Adjustment
              </button>
            </form>

            <div className="space-y-2 pt-2 border-t border-slate-100 max-h-56 overflow-y-auto">
              {monthAdjustments.length === 0 ? (
                <p className="text-[11px] text-slate-400 italic text-center py-3">
                  No manual adjustments for {monthLabel} {selectedYear}.
                </p>
              ) : (
                monthAdjustments.map((adj) => {
                  const emp = employees.find((e) => e.id === adj.employeeId);
                  return (
                    <div
                      key={adj.id}
                      className="flex items-center justify-between gap-2 p-2.5 rounded-lg bg-slate-50 border border-slate-200/70 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="font-bold text-[#082458] truncate">{emp?.name || adj.employeeId}</p>
                        <p className="text-[10px] text-slate-500 truncate">{adj.reason}</p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span
                          className={`font-mono font-bold ${
                            adj.amount >= 0 ? 'text-emerald-600' : 'text-rose-600'
                          }`}
                        >
                          {adj.amount >= 0 ? '+' : ''}
                          {formatINR(adj.amount)}
                        </span>
                        <button
                          type="button"
                          onClick={() => onUpdateAdjustments(adjustments.filter((a) => a.id !== adj.id))}
                          className="text-slate-400 hover:text-rose-600 cursor-pointer"
                          title="Remove adjustment"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}

      {/* ================= MODAL: ADD ZKTECO DEVICE ================= */}
      {isAddDeviceOpen && (
        <div className="fixed inset-0 bg-[#031338]/70 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 border border-slate-200 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-sm font-black text-[#082458] uppercase tracking-tight">
                Register ZKTeco Biometric Machine
              </h3>
              <button
                type="button"
                onClick={() => setIsAddDeviceOpen(false)}
                className="p-1 text-slate-400 hover:text-[#082458] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleRegisterDevice} className="space-y-3 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-[10px] font-bold uppercase text-slate-500 block mb-1">Device Label *</label>
                  <input
                    type="text"
                    required
                    value={devName}
                    onChange={(e) => setDevName(e.target.value)}
                    placeholder="e.g. Main Reception Door"
                    className="w-full border border-slate-200 rounded-lg p-2 bg-slate-50 focus:bg-white"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-bold uppercase text-slate-500 block mb-1">Serial Number (SN) *</label>
                  <input
                    type="text"
                    required
                    value={devSerial}
                    onChange={(e) => setDevSerial(e.target.value.toUpperCase())}
                    placeholder="e.g. CKPG220160001"
                    className="w-full border border-slate-200 rounded-lg p-2 font-mono uppercase bg-slate-50 focus:bg-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-[10px] font-bold uppercase text-slate-500 block mb-1">ZKTeco Model</label>
                  <select
                    value={devModel}
                    onChange={(e) => setDevModel(e.target.value)}
                    className="w-full border border-slate-200 rounded-lg p-2 bg-slate-50 font-semibold"
                  >
                    {ZKTECO_SUPPORTED_MODELS.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-[10px] font-bold uppercase text-slate-500 block mb-1">Branch / Location</label>
                  <input
                    type="text"
                    value={devBranch}
                    onChange={(e) => setDevBranch(e.target.value)}
                    placeholder="Head Office"
                    className="w-full border border-slate-200 rounded-lg p-2 bg-slate-50 focus:bg-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="text-[10px] font-bold uppercase text-slate-500 block mb-1">Sync Protocol</label>
                  <select
                    value={devProtocol}
                    onChange={(e) => setDevProtocol(e.target.value as ZKTecoProtocol)}
                    className="w-full border border-slate-200 rounded-lg p-2 bg-slate-50 font-semibold"
                  >
                    <option value="ADMS Push">ADMS Push (Cloud)</option>
                    <option value="TCP/LAN Relay">TCP/LAN Relay</option>
                    <option value="USB Export">USB Export (Offline)</option>
                  </select>
                </div>
                <div>
                  <label className="text-[10px] font-bold uppercase text-slate-500 block mb-1">LAN IP (optional)</label>
                  <input
                    type="text"
                    value={devIp}
                    onChange={(e) => setDevIp(e.target.value)}
                    placeholder="192.168.1.201"
                    className="w-full border border-slate-200 rounded-lg p-2 font-mono bg-slate-50 focus:bg-white"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-bold uppercase text-slate-500 block mb-1">Port</label>
                  <input
                    type="number"
                    value={devPort}
                    onChange={(e) => setDevPort(e.target.value)}
                    className="w-full border border-slate-200 rounded-lg p-2 font-mono bg-slate-50 focus:bg-white"
                  />
                </div>
              </div>

              <div>
                <label className="text-[10px] font-bold uppercase text-slate-500 block mb-1">Timezone</label>
                <select
                  value={devTimezone}
                  onChange={(e) => setDevTimezone(e.target.value)}
                  className="w-full border border-slate-200 rounded-lg p-2 bg-slate-50"
                >
                  <option value="Asia/Kolkata">Asia/Kolkata (IST +05:30)</option>
                  <option value="Asia/Dubai">Asia/Dubai (GST +04:00)</option>
                  <option value="Asia/Singapore">Asia/Singapore (SGT +08:00)</option>
                  <option value="UTC">UTC (+00:00)</option>
                </select>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsAddDeviceOpen(false)}
                  className="px-4 py-2 rounded-lg border border-slate-200 text-slate-600 font-bold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-lg bg-gradient-to-r from-[#0b78f4] to-[#005be0] text-white font-bold cursor-pointer"
                >
                  Save Machine
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ================= MODAL: MANUAL PUNCH ENTRY ================= */}
      {isManualPunchOpen && (
        <div className="fixed inset-0 bg-[#031338]/70 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 border border-slate-200 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-sm font-black text-[#082458] uppercase tracking-tight">
                Add Manual Biometric Punch
              </h3>
              <button
                type="button"
                onClick={() => setIsManualPunchOpen(false)}
                className="p-1 text-slate-400 hover:text-[#082458] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleAddManualPunch} className="space-y-3 text-xs">
              <div>
                <label className="text-[10px] font-bold uppercase text-slate-500 block mb-1">Employee</label>
                <select
                  value={punchEmpId}
                  onChange={(e) => setPunchEmpId(e.target.value)}
                  className="w-full border border-slate-200 rounded-lg p-2 bg-slate-50 font-semibold"
                >
                  {employees.map((emp) => (
                    <option key={emp.id} value={emp.id}>
                      {emp.name} ({emp.id})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[10px] font-bold uppercase text-slate-500 block mb-1">Date</label>
                  <input
                    type="date"
                    required
                    value={punchDate}
                    onChange={(e) => setPunchDate(e.target.value)}
                    className="w-full border border-slate-200 rounded-lg p-2 font-mono bg-slate-50"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-bold uppercase text-slate-500 block mb-1">Time</label>
                  <input
                    type="time"
                    required
                    value={punchTime}
                    onChange={(e) => setPunchTime(e.target.value)}
                    className="w-full border border-slate-200 rounded-lg p-2 font-mono bg-slate-50"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[10px] font-bold uppercase text-slate-500 block mb-1">Punch Type</label>
                  <select
                    value={punchType}
                    onChange={(e) => setPunchType(e.target.value as ZKTecoPunchType)}
                    className="w-full border border-slate-200 rounded-lg p-2 bg-slate-50 font-semibold"
                  >
                    <option value="Check-In">Check-In</option>
                    <option value="Check-Out">Check-Out</option>
                    <option value="Break-Out">Break-Out</option>
                    <option value="Break-In">Break-In</option>
                    <option value="OT-In">OT-In</option>
                    <option value="OT-Out">OT-Out</option>
                  </select>
                </div>
                <div>
                  <label className="text-[10px] font-bold uppercase text-slate-500 block mb-1">Verify Mode</label>
                  <select
                    value={punchVerify}
                    onChange={(e) => setPunchVerify(e.target.value as ZKTecoVerifyMode)}
                    className="w-full border border-slate-200 rounded-lg p-2 bg-slate-50 font-semibold"
                  >
                    <option value="Fingerprint">Fingerprint</option>
                    <option value="Face">Face</option>
                    <option value="Card">Card</option>
                    <option value="Palm">Palm</option>
                    <option value="Password">Password</option>
                  </select>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsManualPunchOpen(false)}
                  className="px-4 py-2 rounded-lg border border-slate-200 text-slate-600 font-bold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-lg bg-gradient-to-r from-[#0b78f4] to-[#005be0] text-white font-bold cursor-pointer"
                >
                  Record Punch
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
