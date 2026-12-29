import {
  BiometricAttendanceRules,
  BiometricPunchLog,
  DailyAttendanceSummary,
  Employee,
  EmployeeBiometricMapping,
  EmployeeSalaryAdjustment,
  MonthlyPayrollReport,
  SalaryGrade,
  ZKTecoPunchType,
  ZKTecoVerifyMode,
} from '../types';
import { calculateGradeSalaryBreakdown, resolveGradeForEmployee } from './salaryStructure';

export interface LeaveRecordRef {
  id: string;
  employeeId: string;
  employeeName: string;
  leaveType: 'Casual Leave' | 'Sick Leave' | 'Paid Leave' | 'Unpaid Leave';
  startDate: string; // YYYY-MM-DD
  endDate: string;   // YYYY-MM-DD
  totalDays: number;
  status: 'Pending' | 'Approved' | 'Rejected';
}

export const ZKTECO_SUPPORTED_MODELS: string[] = [
  'ZKTeco F18',
  'ZKTeco F22',
  'ZKTeco K40',
  'ZKTeco K50',
  'ZKTeco K14',
  'ZKTeco LX40',
  'ZKTeco MB20',
  'ZKTeco MB160',
  'ZKTeco MB360',
  'ZKTeco MB460',
  'ZKTeco uFace 202',
  'ZKTeco uFace 800',
  'ZKTeco iClock 360',
  'ZKTeco iClock 680',
  'ZKTeco iClock 880',
  'ZKTeco iClock 9000-G',
  'ZKTeco SpeedFace V5L',
  'ZKTeco SpeedFace H5L',
  'ZKTeco SpeedFace M4',
  'ZKTeco SenseFace 4A',
  'ZKTeco SenseFace 7A',
  'ZKTeco ProFace X',
  'ZKTeco G3 Pro',
  'ZKTeco X990',
  'ZKTeco SilkBio-100TC',
  'ZKTeco IN01-A',
  'ZKTeco UA760',
  'ZKTeco U260',
];

export const DEFAULT_ATTENDANCE_RULES: BiometricAttendanceRules = {
  shiftStart: '09:30',
  shiftEnd: '18:30',
  graceMinutes: 15,
  halfDayHours: 4.5,
  weeklyOffDays: [0], // Sunday
  otEnabled: true,
  otThresholdMinutes: 30,
  otRateMultiplier: 1.5,
  lateDeductionMode: 'half_day_per_n',
  lateFixedAmount: 250,
  lateEveryN: 3,
  deductUnpaidLeave: true,
  deductAbsences: true,
  includeHolidaysCount: 0,
};

export interface StatutoryRates {
  epfRate: number;
  esiRate: number;
  tdsRate: number;
  profTax: number;
}

export const MONTHS_LIST = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

export function toMonthKey(year: number, monthIndex0: number): string {
  return `${year}-${String(monthIndex0 + 1).padStart(2, '0')}`;
}

export function getDefaultBioPin(empId: string, index: number): string {
  const digits = empId.replace(/\D/g, '');
  if (digits) return String(Number(digits) + 100);
  return String(101 + index);
}

function parseTimeToMinutes(hhmm: string): number {
  const [h, m] = (hhmm || '00:00').split(':').map((n) => Number(n) || 0);
  return h * 60 + m;
}

function minutesToHHMM(total: number): string {
  const clamped = Math.max(0, Math.min(23 * 60 + 59, Math.round(total)));
  const h = Math.floor(clamped / 60);
  const m = clamped % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function formatINR(val: number): string {
  const sign = val < 0 ? '-' : '';
  return `${sign}₹ ${Math.abs(Math.round(val)).toLocaleString('en-IN')}`;
}

function mapPunchCode(raw: string): ZKTecoPunchType {
  const v = (raw || '').trim().toLowerCase();
  if (v === '1' || v === 'out' || v === 'check-out' || v === 'checkout') return 'Check-Out';
  if (v === '2' || v === 'break-out') return 'Break-Out';
  if (v === '3' || v === 'break-in') return 'Break-In';
  if (v === '4' || v === 'ot-in') return 'OT-In';
  if (v === '5' || v === 'ot-out') return 'OT-Out';
  return 'Check-In';
}

function mapVerifyCode(raw: string): ZKTecoVerifyMode {
  const v = (raw || '').trim().toLowerCase();
  if (v === '0' || v === 'password' || v === 'pw') return 'Password';
  if (v === '2' || v === '4' || v === 'card' || v === 'rfid') return 'Card';
  if (v === '15' || v === 'face') return 'Face';
  if (v === '25' || v === 'palm') return 'Palm';
  return 'Fingerprint';
}

/**
 * Parses real ZKTeco USB `attlog.dat` (tab-separated) or CSV exports into structured punch records.
 * Supported formats:
 *   - ZKTeco attlog.dat: `101\t2026-12-01 09:28:12\t0\t1\t0\t0`
 *   - CSV: `biometricUserId,timestamp,punchType,verifyMode` (with or without header row)
 */
export function parseZKTecoAttLog(
  rawText: string,
  options: {
    tenantScope: string;
    deviceId?: string;
    deviceSerial: string;
    deviceName: string;
    employees: Employee[];
    mappings: EmployeeBiometricMapping[];
  }
): { punches: BiometricPunchLog[]; skippedLines: number } {
  const lines = rawText.split(/\r?\n/);
  const pinToEmp = new Map<string, Employee>();

  options.employees.forEach((emp, idx) => {
    const custom = options.mappings.find((m) => m.employeeId === emp.id);
    const pin = custom?.biometricUserId || getDefaultBioPin(emp.id, idx);
    pinToEmp.set(pin.toLowerCase(), emp);
    pinToEmp.set(emp.id.toLowerCase(), emp);
  });

  const punches: BiometricPunchLog[] = [];
  let skippedLines = 0;

  for (let i = 0; i < lines.length && punches.length < 5000; i++) {
    const line = lines[i].trim();
    if (!line) continue;

    const parts = line.includes('\t')
      ? line.split('\t').map((s) => s.trim())
      : line.split(',').map((s) => s.trim().replace(/^"|"$/g, ''));

    if (parts.length < 2) {
      skippedLines++;
      continue;
    }

    // Skip common CSV header row
    if (i === 0 && /user|pin|emp|id/i.test(parts[0]) && /time|date/i.test(parts[1])) {
      continue;
    }

    const bioId = parts[0].replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 32);
    const rawTs = parts[1].replace('T', ' ').trim();
    const tsMatch = rawTs.match(/^(\d{4}-\d{2}-\d{2})\s+(\d{2}:\d{2})(?::(\d{2}))?/);

    if (!bioId || !tsMatch) {
      skippedLines++;
      continue;
    }

    const datePart = tsMatch[1];
    const timePart = tsMatch[2];
    const secPart = tsMatch[3] || '00';
    const normalizedTs = `${datePart} ${timePart}:${secPart}`;

    const matchedEmp = pinToEmp.get(bioId.toLowerCase());
    punches.push({
      id: `ZK-IMP-${Date.now().toString().slice(-5)}-${i}`,
      tenantScope: options.tenantScope,
      deviceId: options.deviceId,
      deviceSerial: options.deviceSerial,
      deviceName: options.deviceName,
      biometricUserId: bioId,
      employeeId: matchedEmp?.id,
      employeeName: matchedEmp?.name,
      timestamp: normalizedTs,
      date: datePart,
      time: timePart,
      punchType: mapPunchCode(parts[2] || '0'),
      verifyMode: mapVerifyCode(parts[3] || '1'),
      workCode: parts[4] || undefined,
      source: 'File Import',
    });
  }

  return { punches, skippedLines };
}

/**
 * Generates deduplicated daily attendance rows for all employees in a given month.
 */
export function computeDailyAttendanceForMonth(
  employees: Employee[],
  punches: BiometricPunchLog[],
  leaves: LeaveRecordRef[],
  mappings: EmployeeBiometricMapping[],
  year: number,
  monthIndex0: number,
  rules: BiometricAttendanceRules
): DailyAttendanceSummary[] {
  const monthKey = toMonthKey(year, monthIndex0);
  const daysInMonth = new Date(year, monthIndex0 + 1, 0).getDate();
  const today = new Date();
  const todayStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;

  // Map biometricUserId -> employeeId
  const pinToEmpId = new Map<string, string>();
  const empToPin = new Map<string, string>();
  employees.forEach((emp, idx) => {
    const m = mappings.find((item) => item.employeeId === emp.id);
    const pin = (m?.biometricUserId || getDefaultBioPin(emp.id, idx)).trim();
    empToPin.set(emp.id, pin);
    pinToEmpId.set(pin.toLowerCase(), emp.id);
    pinToEmpId.set(emp.id.toLowerCase(), emp.id);
  });

  // Group month punches by `${employeeId}|${date}`
  const grouped = new Map<string, BiometricPunchLog[]>();
  for (const p of punches) {
    if (!p.date.startsWith(monthKey)) continue;
    const empId =
      (p.employeeId && employees.some((e) => e.id === p.employeeId) ? p.employeeId : undefined) ||
      pinToEmpId.get((p.biometricUserId || '').toLowerCase());
    if (!empId) continue;
    const key = `${empId}|${p.date}`;
    const bucket = grouped.get(key);
    if (bucket) {
      bucket.push(p);
    } else {
      grouped.set(key, [p]);
    }
  }

  // Filter approved leaves
  const approvedLeaves = leaves.filter((lv) => lv.status === 'Approved');

  const records: DailyAttendanceSummary[] = [];

  for (const emp of employees) {
    const customMap = mappings.find((m) => m.employeeId === emp.id);
    const shiftStartMins = parseTimeToMinutes(customMap?.shiftStart || rules.shiftStart);
    const shiftEndMins = parseTimeToMinutes(customMap?.shiftEnd || rules.shiftEnd);
    const grace = customMap?.graceMinutes ?? rules.graceMinutes;
    const pin = empToPin.get(emp.id) || '';

    for (let d = 1; d <= daysInMonth; d++) {
      const dateStr = `${monthKey}-${String(d).padStart(2, '0')}`;
      const jsDay = new Date(year, monthIndex0, d).getDay();
      const isWeeklyOff = rules.weeklyOffDays.includes(jsDay);
      const dayPunches = (grouped.get(`${emp.id}|${dateStr}`) || []).sort((a, b) =>
        a.timestamp.localeCompare(b.timestamp)
      );

      const leaveMatch = approvedLeaves.find(
        (lv) => lv.employeeId === emp.id && dateStr >= lv.startDate && dateStr <= lv.endDate
      );

      if (dayPunches.length > 0) {
        const firstPunch = dayPunches[0];
        const lastPunch = dayPunches[dayPunches.length - 1];
        const checkInMins = parseTimeToMinutes(firstPunch.time);
        const checkOutMins =
          dayPunches.length > 1
            ? parseTimeToMinutes(lastPunch.time)
            : Math.max(checkInMins, shiftEndMins); // single punch assumes shift end pending regularization

        const rawWorkMinutes = Math.max(0, checkOutMins - checkInMins);
        const workHours = Number((rawWorkMinutes / 60).toFixed(2));
        const lateMinutes = checkInMins > shiftStartMins + grace ? checkInMins - shiftStartMins : 0;
        const rawOtMinutes =
          dayPunches.length > 1 && rules.otEnabled
            ? Math.max(0, checkOutMins - shiftEndMins)
            : 0;
        const overtimeMinutes = rawOtMinutes >= rules.otThresholdMinutes ? rawOtMinutes : 0;

        let status: DailyAttendanceSummary['status'] = 'Present';
        if (dayPunches.length > 1 && workHours < rules.halfDayHours) {
          status = 'Half Day';
        } else if (lateMinutes > 0) {
          status = 'Late';
        }

        records.push({
          date: dateStr,
          employeeId: emp.id,
          employeeName: emp.name,
          biometricUserId: pin,
          department: emp.department,
          checkIn: firstPunch.time,
          checkOut: dayPunches.length > 1 ? lastPunch.time : undefined,
          workHours,
          lateMinutes,
          overtimeMinutes,
          punchCount: dayPunches.length,
          status,
          deviceName: firstPunch.deviceName,
        });
      } else if (leaveMatch) {
        records.push({
          date: dateStr,
          employeeId: emp.id,
          employeeName: emp.name,
          biometricUserId: pin,
          department: emp.department,
          workHours: 0,
          lateMinutes: 0,
          overtimeMinutes: 0,
          punchCount: 0,
          status: 'On Leave',
          leaveType: leaveMatch.leaveType,
        });
      } else if (isWeeklyOff) {
        records.push({
          date: dateStr,
          employeeId: emp.id,
          employeeName: emp.name,
          biometricUserId: pin,
          department: emp.department,
          workHours: 0,
          lateMinutes: 0,
          overtimeMinutes: 0,
          punchCount: 0,
          status: 'Weekly Off',
        });
      } else {
        // Mark Absent only for past/current dates if any punches exist in month OR for full past month
        const isFutureDate = dateStr > todayStr;
        if (!isFutureDate) {
          records.push({
            date: dateStr,
            employeeId: emp.id,
            employeeName: emp.name,
            biometricUserId: pin,
            department: emp.department,
            workHours: 0,
            lateMinutes: 0,
            overtimeMinutes: 0,
            punchCount: 0,
            status: 'Absent',
          });
        }
      }
    }
  }

  return records;
}

/**
 * Generates complete monthly payroll reports for every employee driven by synchronized ZKTeco attendance data.
 */
export function computeMonthlyPayrollReports(
  employees: Employee[],
  punches: BiometricPunchLog[],
  leaves: LeaveRecordRef[],
  mappings: EmployeeBiometricMapping[],
  adjustments: EmployeeSalaryAdjustment[],
  year: number,
  monthIndex0: number,
  rules: BiometricAttendanceRules,
  statutory: StatutoryRates,
  applyBiometricAdjustments: boolean,
  salaryGrades: SalaryGrade[] = []
): MonthlyPayrollReport[] {
  const monthKey = toMonthKey(year, monthIndex0);
  const totalCalendarDays = new Date(year, monthIndex0 + 1, 0).getDate();

  let weeklyOffCount = 0;
  for (let d = 1; d <= totalCalendarDays; d++) {
    if (rules.weeklyOffDays.includes(new Date(year, monthIndex0, d).getDay())) {
      weeklyOffCount++;
    }
  }
  const holidays = Math.max(0, Math.min(10, Number(rules.includeHolidaysCount) || 0));
  const workingDays = Math.max(1, totalCalendarDays - weeklyOffCount - holidays);

  const shiftDurationHours = Math.max(
    1,
    (parseTimeToMinutes(rules.shiftEnd) - parseTimeToMinutes(rules.shiftStart)) / 60
  );

  const dailyAll = computeDailyAttendanceForMonth(
    employees,
    punches,
    leaves,
    mappings,
    year,
    monthIndex0,
    rules
  );

  const hasAnyMonthPunches = punches.some((p) => p.date.startsWith(monthKey));

  return employees.map((emp, idx) => {
    const customMap = mappings.find((m) => m.employeeId === emp.id);
    const bioPin = customMap?.biometricUserId || getDefaultBioPin(emp.id, idx);
    const empDays = dailyAll.filter((r) => r.employeeId === emp.id);

    const presentOnTime = empDays.filter((r) => r.status === 'Present').length;
    const lateDays = empDays.filter((r) => r.status === 'Late').length;
    const halfDays = empDays.filter((r) => r.status === 'Half Day').length;
    const presentDays = presentOnTime + lateDays;
    const absentDays = hasAnyMonthPunches
      ? empDays.filter((r) => r.status === 'Absent').length
      : 0;
    const paidLeaveDays = empDays.filter(
      (r) => r.status === 'On Leave' && r.leaveType !== 'Unpaid Leave'
    ).length;
    const unpaidLeaveDays = empDays.filter(
      (r) => r.status === 'On Leave' && r.leaveType === 'Unpaid Leave'
    ).length;

    const totalWorkHours = Number(
      empDays.reduce((sum, r) => sum + r.workHours, 0).toFixed(2)
    );
    const totalLateMinutes = empDays.reduce((sum, r) => sum + r.lateMinutes, 0);
    const totalOvertimeHours = Number(
      (empDays.reduce((sum, r) => sum + r.overtimeMinutes, 0) / 60).toFixed(2)
    );

    const monthlySalary = Math.max(0, Number(emp.salary) || 0);
    const allowance = Math.max(0, Number(emp.allowance) || 0);
    const perDaySalary = monthlySalary / workingDays;
    const hourlyRate = perDaySalary / shiftDurationHours;

    // Resolve employee grade structure (falls back cleanly to global settings if unassigned)
    const grade = resolveGradeForEmployee(emp, salaryGrades);
    const gradeBd = calculateGradeSalaryBreakdown(monthlySalary, allowance, grade, statutory);
    const basic = gradeBd.basic;
    const hra = gradeBd.hra;
    const specialAllowance = gradeBd.specialAllowance;
    const customEarningsTotal = gradeBd.customEarningsTotal + gradeBd.customAllowancesTotal;
    const customDeductionsTotal = gradeBd.customDeductionsTotal;
    const epfRateApplied = gradeBd.epfRate;
    const esiRateApplied = gradeBd.esiRate;
    const tdsRateApplied = gradeBd.tdsRate;

    // Attendance-driven adjustments
    let overtimePay = 0;
    let absenceDeduction = 0;
    let unpaidLeaveDeduction = 0;
    let lateDeduction = 0;

    if (applyBiometricAdjustments) {
      overtimePay = rules.otEnabled
        ? Math.round(totalOvertimeHours * hourlyRate * rules.otRateMultiplier)
        : 0;

      const effectiveAbsentUnits = absentDays + halfDays * 0.5;
      absenceDeduction = rules.deductAbsences
        ? Math.round(effectiveAbsentUnits * perDaySalary)
        : 0;

      unpaidLeaveDeduction = rules.deductUnpaidLeave
        ? Math.round(unpaidLeaveDays * perDaySalary)
        : 0;

      if (rules.lateDeductionMode === 'fixed_per_late') {
        lateDeduction = Math.round(lateDays * Math.max(0, rules.lateFixedAmount));
      } else if (rules.lateDeductionMode === 'half_day_per_n') {
        const threshold = Math.max(1, Number(rules.lateEveryN) || 3);
        const halfDayPenalties = Math.floor(lateDays / threshold);
        lateDeduction = Math.round(halfDayPenalties * perDaySalary * 0.5);
      } else if (rules.lateDeductionMode === 'hourly_prorata') {
        lateDeduction = Math.round((totalLateMinutes / 60) * hourlyRate);
      }
    }

    const adjEntries = adjustments.filter(
      (a) => a.employeeId === emp.id && a.monthKey === monthKey
    );
    const monthlyAdjAmount = Math.round(
      adjEntries.reduce((sum, a) => sum + (Number(a.amount) || 0), 0)
    );
    const individualAdjustment = Math.round(Number(emp.individualAdjustment) || 0);
    const individualAdjustmentReason = (emp.individualAdjustmentReason || '').trim();
    const salaryAdjustment = monthlyAdjAmount + individualAdjustment;
    const reasonParts: string[] = [];
    if (individualAdjustment !== 0) {
      reasonParts.push(
        individualAdjustmentReason
          ? `Recurring Allocation: ${individualAdjustmentReason}`
          : 'Recurring Individual Adjustment'
      );
    }
    adjEntries.forEach((a) => {
      if (a.reason) reasonParts.push(a.reason);
    });
    const adjustmentReason = reasonParts.join('; ');

    const attendanceDeductions = absenceDeduction + unpaidLeaveDeduction + lateDeduction;
    const totalEarnings =
      monthlySalary +
      allowance +
      customEarningsTotal +
      overtimePay +
      (salaryAdjustment > 0 ? salaryAdjustment : 0);
    const adjustedGross = Math.max(0, totalEarnings - attendanceDeductions);

    // Statutory deductions calculated on earned basic/gross using grade overrides when configured
    const basicRatio = monthlySalary > 0 ? basic / monthlySalary : 0.5;
    const epfBase = Math.max(0, basic - Math.round(absenceDeduction * basicRatio));
    const epfDeduction = Math.round(epfBase * (epfRateApplied / 100));
    const esiDeduction = Math.round(adjustedGross * (esiRateApplied / 100));
    const tdsDeduction = Math.round(adjustedGross * (tdsRateApplied / 100));
    const profTax = adjustedGross > 0 ? Math.max(0, Math.round(gradeBd.profTax)) : 0;

    const statutoryDeductions = epfDeduction + esiDeduction + tdsDeduction + profTax;
    const manualDeduction = salaryAdjustment < 0 ? Math.abs(salaryAdjustment) : 0;
    const totalDeductions =
      attendanceDeductions + statutoryDeductions + customDeductionsTotal + manualDeduction;

    const netPayable = Math.max(0, Math.round(totalEarnings - totalDeductions));

    return {
      employeeId: emp.id,
      employeeName: emp.name,
      role: emp.role,
      department: emp.department,
      gradeId: grade?.id || emp.gradeId,
      gradeCode: grade?.code,
      gradeName: grade?.name || emp.gradeName,
      biometricUserId: bioPin,
      monthKey,
      totalCalendarDays,
      workingDays,
      weeklyOffDays: weeklyOffCount,
      holidays,
      presentDays,
      lateDays,
      halfDays,
      absentDays,
      paidLeaveDays,
      unpaidLeaveDays,
      totalWorkHours,
      totalLateMinutes,
      totalOvertimeHours,
      monthlySalary,
      perDaySalary: Math.round(perDaySalary),
      hourlyRate: Math.round(hourlyRate),
      basic,
      hra,
      specialAllowance,
      allowance,
      customEarningsTotal,
      customDeductionsTotal,
      customComponentsBreakdown: gradeBd.customComponents,
      overtimePay,
      absenceDeduction,
      unpaidLeaveDeduction,
      lateDeduction,
      individualAdjustment,
      individualAdjustmentReason,
      salaryAdjustment,
      adjustmentReason,
      adjustedGross,
      epfRateApplied,
      esiRateApplied,
      tdsRateApplied,
      epfDeduction,
      esiDeduction,
      tdsDeduction,
      profTax,
      statutoryDeductions,
      attendanceDeductions,
      totalDeductions,
      netPayable,
      dailyRecords: empDays,
    };
  });
}

/**
 * Generates sample biometric check-in/out logs for the selected month to test auto payroll calculations.
 * Clearly tagged with source: 'Demo Sync'.
 */
export function generateSampleMonthPunches(
  employees: Employee[],
  mappings: EmployeeBiometricMapping[],
  device: { id: string; serialNumber: string; name: string },
  tenantScope: string,
  year: number,
  monthIndex0: number,
  rules: BiometricAttendanceRules
): BiometricPunchLog[] {
  const monthKey = toMonthKey(year, monthIndex0);
  const daysInMonth = new Date(year, monthIndex0 + 1, 0).getDate();
  const today = new Date();
  const isCurrentMonth = today.getFullYear() === year && today.getMonth() === monthIndex0;
  const maxDay = isCurrentMonth ? Math.min(daysInMonth, today.getDate()) : daysInMonth;

  const shiftStartMins = parseTimeToMinutes(rules.shiftStart);
  const shiftEndMins = parseTimeToMinutes(rules.shiftEnd);
  const out: BiometricPunchLog[] = [];

  employees.forEach((emp, empIdx) => {
    const customMap = mappings.find((m) => m.employeeId === emp.id);
    const bioPin = customMap?.biometricUserId || getDefaultBioPin(emp.id, empIdx);
    const verifyMode: ZKTecoVerifyMode = empIdx % 3 === 0 ? 'Face' : empIdx % 3 === 1 ? 'Fingerprint' : 'Card';

    for (let d = 1; d <= maxDay; d++) {
      const jsDay = new Date(year, monthIndex0, d).getDay();
      if (rules.weeklyOffDays.includes(jsDay)) continue;

      const dateStr = `${monthKey}-${String(d).padStart(2, '0')}`;
      const seed = (d * 7 + empIdx * 13) % 29;

      // Occasional absence (~1-2 days/month)
      if (seed === 4) continue;

      // Occasional half day
      if (seed === 17) {
        const inTime = minutesToHHMM(shiftStartMins + 5);
        const outTime = minutesToHHMM(shiftStartMins + 220); // ~3.6 hrs
        out.push(
          {
            id: `ZK-DEMO-${emp.id}-${d}-IN`,
            tenantScope,
            deviceId: device.id,
            deviceSerial: device.serialNumber,
            deviceName: device.name,
            biometricUserId: bioPin,
            employeeId: emp.id,
            employeeName: emp.name,
            timestamp: `${dateStr} ${inTime}:10`,
            date: dateStr,
            time: inTime,
            punchType: 'Check-In',
            verifyMode,
            source: 'Demo Sync',
          },
          {
            id: `ZK-DEMO-${emp.id}-${d}-OUT`,
            tenantScope,
            deviceId: device.id,
            deviceSerial: device.serialNumber,
            deviceName: device.name,
            biometricUserId: bioPin,
            employeeId: emp.id,
            employeeName: emp.name,
            timestamp: `${dateStr} ${outTime}:42`,
            date: dateStr,
            time: outTime,
            punchType: 'Check-Out',
            verifyMode,
            source: 'Demo Sync',
          }
        );
        continue;
      }

      // Late arrival ~15% of days
      const isLate = seed === 2 || seed === 11 || seed === 23;
      const inOffset = isLate ? rules.graceMinutes + 18 + (seed % 25) : -8 + (seed % 16);
      // Overtime ~25% of days
      const hasOT = seed % 4 === 0;
      const outOffset = hasOT ? rules.otThresholdMinutes + 45 + (seed % 60) : (seed % 12);

      const inTime = minutesToHHMM(shiftStartMins + inOffset);
      const outTime = minutesToHHMM(shiftEndMins + outOffset);

      out.push(
        {
          id: `ZK-DEMO-${emp.id}-${d}-IN`,
          tenantScope,
          deviceId: device.id,
          deviceSerial: device.serialNumber,
          deviceName: device.name,
          biometricUserId: bioPin,
          employeeId: emp.id,
          employeeName: emp.name,
          timestamp: `${dateStr} ${inTime}:05`,
          date: dateStr,
          time: inTime,
          punchType: 'Check-In',
          verifyMode,
          source: 'Demo Sync',
        },
        {
          id: `ZK-DEMO-${emp.id}-${d}-OUT`,
          tenantScope,
          deviceId: device.id,
          deviceSerial: device.serialNumber,
          deviceName: device.name,
          biometricUserId: bioPin,
          employeeId: emp.id,
          employeeName: emp.name,
          timestamp: `${dateStr} ${outTime}:18`,
          date: dateStr,
          time: outTime,
          punchType: 'Check-Out',
          verifyMode,
          source: 'Demo Sync',
        }
      );
    }
  });

  return out;
}

// Neutralize CSV formula injection characters
function csvCell(val: unknown): string {
  const s = String(val ?? '');
  const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
  return `"${safe.replace(/"/g, '""')}"`;
}

export function triggerCsvDownload(filename: string, headers: string[], rows: unknown[][]): void {
  const content = [headers.map(csvCell).join(','), ...rows.map((r) => r.map(csvCell).join(','))].join('\n');
  const blob = new Blob([content], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function exportMonthlyPayrollCsv(
  reports: MonthlyPayrollReport[],
  monthName: string,
  year: number
): void {
  const headers = [
    'Employee ID',
    'Employee Name',
    'Department',
    'Role',
    'Grade',
    'Biometric PIN',
    'Working Days',
    'Present Days',
    'Late Arrivals',
    'Half Days',
    'Absent Days',
    'Paid Leaves',
    'Unpaid Leaves',
    'Total Work Hrs',
    'Overtime Hrs',
    'Monthly Salary (INR)',
    'Allowance (INR)',
    'Grade Custom Earnings (INR)',
    'Overtime Pay (INR)',
    'Absence Deduction (INR)',
    'Unpaid Leave Deduction (INR)',
    'Late Deduction (INR)',
    'Salary Adjustment (INR)',
    'Grade Custom Deductions (INR)',
    'EPF (INR)',
    'ESI (INR)',
    'TDS (INR)',
    'Prof Tax (INR)',
    'Total Deductions (INR)',
    'Net Payable (INR)',
  ];

  const rows = reports.map((r) => [
    r.employeeId,
    r.employeeName,
    r.department,
    r.role,
    r.gradeCode ? `${r.gradeCode} - ${r.gradeName || ''}` : r.gradeName || 'Custom',
    r.biometricUserId,
    r.workingDays,
    r.presentDays,
    r.lateDays,
    r.halfDays,
    r.absentDays,
    r.paidLeaveDays,
    r.unpaidLeaveDays,
    r.totalWorkHours,
    r.totalOvertimeHours,
    r.monthlySalary,
    r.allowance,
    r.customEarningsTotal,
    r.overtimePay,
    r.absenceDeduction,
    r.unpaidLeaveDeduction,
    r.lateDeduction,
    r.salaryAdjustment,
    r.customDeductionsTotal,
    r.epfDeduction,
    r.esiDeduction,
    r.tdsDeduction,
    r.profTax,
    r.totalDeductions,
    r.netPayable,
  ]);

  triggerCsvDownload(`Payroll_Report_${monthName}_${year}.csv`, headers, rows);
}

export function exportAttendanceCsv(
  dailyRecords: DailyAttendanceSummary[],
  monthName: string,
  year: number
): void {
  const headers = [
    'Date',
    'Employee ID',
    'Employee Name',
    'Biometric PIN',
    'Department',
    'Check-In',
    'Check-Out',
    'Work Hours',
    'Late (mins)',
    'Overtime (mins)',
    'Status',
    'Leave Type',
    'Device',
  ];

  const rows = dailyRecords.map((r) => [
    r.date,
    r.employeeId,
    r.employeeName,
    r.biometricUserId,
    r.department,
    r.checkIn || '-',
    r.checkOut || '-',
    r.workHours,
    r.lateMinutes,
    r.overtimeMinutes,
    r.status,
    r.leaveType || '-',
    r.deviceName || '-',
  ]);

  triggerCsvDownload(`ZKTeco_Attendance_${monthName}_${year}.csv`, headers, rows);
}
