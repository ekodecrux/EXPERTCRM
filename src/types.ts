export interface Lead {
  id: string;
  name: string;
  company: string;
  email: string;
  phone: string;
  status: 'New Leads' | 'Qualification' | 'Proposal' | 'Negotiation' | 'Won';
  value: number;
  source: 'Website' | 'Referral' | 'Social Media' | 'Walk-in' | 'Others' | 'Calling';
  dateAdded: string;
  notes?: string;
  aiInsight?: {
    pitch: string;
    closeProbability: number;
    recommendedAction: string;
    sentiment: string;
  };
}

export interface CallLog {
  id: string;
  clientName: string;
  clientPhone: string;
  time: string;
  duration: string; // e.g. "3m 45s"
  type: 'Answered' | 'Missed';
  notes: string;
  agentName: string;
  agentId?: string;
  agentDevice?: string;
  syncSource?: 'Mobile App' | 'Desktop VoIP' | 'CSV Import' | 'API';
  disposition?: 'Interested' | 'Follow Up' | 'Meeting Demo Booked' | 'Not Interested' | 'Left Voicemail' | 'Wrong Number' | 'Deal Closed' | 'Callback Requested';
  recordingUrl?: string;
  direction?: 'Incoming' | 'Outgoing';
  syncedAt?: string;
}

export interface CallAgent {
  id: string;
  name: string;
  email: string;
  phone: string;
  avatar?: string;
  device: string; // e.g. "Samsung Galaxy S24 Ultra (Android 14)", "Apple iPhone 15 Pro (iOS 18)"
  deviceId: string;
  appVersion: string;
  pairingToken: string;
  isAuthorized: boolean;
  status: 'Available' | 'On Call' | 'Wrap-up' | 'Break' | 'Offline';
  currentCall?: {
    clientName: string;
    clientPhone: string;
    duration: number; // elapsed seconds
    startTime: string;
    direction: 'Incoming' | 'Outgoing';
    isRecording?: boolean;
    leadId?: string;
  };
  metrics: {
    totalCalls: number;
    connectedCalls: number;
    talkTimeMinutes: number;
    missedCalls: number;
    avgDurationSecs: number;
  };
  lastSyncTime: string;
  batteryLevel?: number;
  assignedCampaign?: string;
}

export interface SupportTicket {
  id: string;
  subject: string;
  clientName: string;
  priority: 'High' | 'Medium' | 'Low';
  status: 'Open' | 'In Progress' | 'Resolved';
  category: 'Billing' | 'Technical' | 'General Inquiry' | 'Account Access';
  createdTime: string;
  description: string;
  aiResponseDraft?: string;
}

export interface FieldStaff {
  id: string;
  name: string;
  avatar: string;
  status: 'Active' | 'Offline' | 'On Route' | 'On Site';
  battery: number;
  latitudePercentage: number; // For mockup coordinates (0-100)
  longitudePercentage: number; // For mockup coordinates (0-100)
  tasksCompleted: number;
  visitsToday: number;
  phone: string;
}

export interface Task {
  id: string;
  title: string;
  clientName?: string;
  time: string;
  status: 'Pending' | 'In Progress' | 'Completed';
  priority: 'High' | 'Medium' | 'Low';
  description: string;
  assignedTo?: string;
  assignedToId?: string; // e.g. staff id or employee id
  type?: 'Task' | 'Meeting' | 'Follow-up';
  meetingDetails?: {
    link?: string;
    location?: string;
    date?: string;
    agenda?: string;
    duration?: string;
    type: 'Virtual' | 'Physical';
  };
  followUpDetails?: {
    stage: string;
    nextContactDate: string;
    lastResponse?: string;
    isOverdue?: boolean;
    leadId?: string;
  };
  createdAt?: string;
}

export interface ActivityHistoryLog {
  id: string;
  timestamp: string;
  type: 'Task' | 'Meeting' | 'Follow-up' | 'Assignment' | 'StatusUpdate' | 'Deletion';
  action: string;
  details: string;
  performedBy: string;
}

export interface Employee {
  id: string;
  name: string;
  role: string;
  roleId?: string;
  accessRole?: AccessRole;
  department: string;
  gradeId?: string;
  gradeName?: string;
  salaryOverride?: boolean;
  individualAdjustment?: number;
  individualAdjustmentReason?: string;
  attendance: 'Present' | 'Absent' | 'On Leave';
  salary: number;
  allowance: number;
  deduction: number;
  netPay: number;
  paidStatus: 'Paid' | 'Unpaid';
  payoutDate?: string;
}

export interface DepartmentRole {
  id: string;
  name: string;
  code: string;
  departmentId: string;
  defaultGradeId?: string;
  description?: string;
  responsibilities: string[];
  permissions: AccessControl['permissions'];
  status: 'Active' | 'Inactive';
  createdAt: string;
}

export interface Department {
  id: string;
  name: string;
  code: string;
  headName?: string;
  costCenter?: string;
  description?: string;
  status: 'Active' | 'Inactive';
  createdAt: string;
}

export interface GradeSalaryComponent {
  id: string;
  name: string;
  kind: 'earning' | 'allowance' | 'deduction';
  calcType: 'fixed' | 'percent_of_base';
  value: number;
}

export interface SalaryGrade {
  id: string;
  code: string;
  name: string;
  departmentId?: string; // undefined means available for all departments
  description?: string;
  minSalary: number;
  defaultSalary: number;
  maxSalary: number;
  basicPercent: number;
  hraPercent: number;
  specialPercent: number;
  defaultAllowance: number;
  epfRateOverride?: number;
  esiRateOverride?: number;
  tdsRateOverride?: number;
  profTaxOverride?: number;
  customComponents: GradeSalaryComponent[];
  status: 'Active' | 'Inactive';
  createdAt: string;
}

export interface CommsLog {
  id: string;
  recipient: string;
  type: 'Email' | 'SMS' | 'WhatsApp';
  subject?: string;
  content: string;
  sentTime: string;
  status: 'Sent' | 'Delivered' | 'Pending';
}

export type AccessRole = 'Super Admin' | 'Admin' | 'Sales Manager' | 'Call Agent' | 'Support Agent' | 'HR Specialist' | 'Guest' | (string & {});

export interface AccessControl {
  role: AccessRole;
  permissions: {
    viewDashboard: boolean;
    manageLeads: boolean;
    manageCalls: boolean;
    manageSupport: boolean;
    manageStaff: boolean;
    manageTasks: boolean;
    manageHR: boolean;
    manageComms: boolean;
    manageSecurity: boolean;
  };
}

export interface Branch {
  id: string;
  name: string;
  code: string;
  address: string;
  city: string;
  state?: string;
  phone: string;
  email?: string;
  managerName: string;
  status: 'Active' | 'Inactive';
  isHeadOffice?: boolean;
  createdAt: string;
}

export interface TenantWorkspace {
  id: string;
  name: string;
  subdomain: string;
  planId: string;
  status: 'Active' | 'Suspended' | 'Trialing';
  createdAt: string;
  seatCount: number;
  customDomain?: string;
  clientContactName?: string;
  clientPhone?: string;
  clientOnboardEmail?: string;
  adminPassword?: string;
  domainProvider?: 'expertcrm.in' | 'expertaidtech.in' | 'custom';
  allowBranchCreation?: boolean;
  branches?: Branch[];
}

export type ZKTecoPunchType = 'Check-In' | 'Check-Out' | 'Break-Out' | 'Break-In' | 'OT-In' | 'OT-Out';
export type ZKTecoVerifyMode = 'Fingerprint' | 'Face' | 'Card' | 'Password' | 'Palm';
export type ZKTecoProtocol = 'ADMS Push' | 'TCP/LAN Relay' | 'USB Export';

export interface ZKTecoDevice {
  id: string;
  tenantScope: string;
  name: string;
  serialNumber: string;
  model: string;
  branchName: string;
  ipAddress?: string;
  port?: number;
  protocol: ZKTecoProtocol;
  timezone: string;
  status: 'Online' | 'Standby' | 'Offline';
  enabled: boolean;
  lastSyncAt?: string;
  totalLogsSynced: number;
  registeredUsers: number;
  firmwareVersion?: string;
  createdAt: string;
}

export interface BiometricPunchLog {
  id: string;
  tenantScope: string;
  deviceId?: string;
  deviceSerial: string;
  deviceName: string;
  biometricUserId: string;
  employeeId?: string;
  employeeName?: string;
  timestamp: string; // YYYY-MM-DD HH:mm:ss
  date: string;      // YYYY-MM-DD
  time: string;      // HH:mm
  punchType: ZKTecoPunchType;
  verifyMode: ZKTecoVerifyMode;
  workCode?: string;
  source: 'ADMS Push' | 'File Import' | 'Manual Entry' | 'Demo Sync';
}

export interface EmployeeBiometricMapping {
  employeeId: string;
  biometricUserId: string;
  shiftStart?: string; // HH:mm override
  shiftEnd?: string;   // HH:mm override
  graceMinutes?: number;
}

export interface BiometricAttendanceRules {
  shiftStart: string;       // e.g. "09:30"
  shiftEnd: string;         // e.g. "18:30"
  graceMinutes: number;     // e.g. 15
  halfDayHours: number;     // e.g. 4.5
  weeklyOffDays: number[];  // 0=Sun, 6=Sat
  otEnabled: boolean;
  otThresholdMinutes: number; // minutes past shift end before OT counts
  otRateMultiplier: number;   // e.g. 1.5x hourly rate
  lateDeductionMode: 'none' | 'fixed_per_late' | 'half_day_per_n' | 'hourly_prorata';
  lateFixedAmount: number;    // INR per late arrival when mode=fixed_per_late
  lateEveryN: number;         // e.g. 3 late arrivals = 0.5 day deduction
  deductUnpaidLeave: boolean;
  deductAbsences: boolean;
  includeHolidaysCount: number; // optional paid public holidays in month
}

export interface EmployeeSalaryAdjustment {
  id: string;
  employeeId: string;
  monthKey: string; // YYYY-MM
  amount: number;   // positive = bonus/addition, negative = deduction/advance recovery
  reason: string;
  updatedAt: string;
}

export interface DailyAttendanceSummary {
  date: string;
  employeeId: string;
  employeeName: string;
  biometricUserId: string;
  department: string;
  checkIn?: string;
  checkOut?: string;
  workHours: number;
  lateMinutes: number;
  overtimeMinutes: number;
  punchCount: number;
  status: 'Present' | 'Late' | 'Half Day' | 'Absent' | 'On Leave' | 'Weekly Off';
  leaveType?: string;
  deviceName?: string;
}

export interface MonthlyPayrollReport {
  employeeId: string;
  employeeName: string;
  role: string;
  department: string;
  gradeId?: string;
  gradeCode?: string;
  gradeName?: string;
  biometricUserId: string;
  monthKey: string; // YYYY-MM
  totalCalendarDays: number;
  workingDays: number;
  weeklyOffDays: number;
  holidays: number;
  presentDays: number;
  lateDays: number;
  halfDays: number;
  absentDays: number;
  paidLeaveDays: number;
  unpaidLeaveDays: number;
  totalWorkHours: number;
  totalLateMinutes: number;
  totalOvertimeHours: number;
  monthlySalary: number;
  perDaySalary: number;
  hourlyRate: number;
  basic: number;
  hra: number;
  specialAllowance: number;
  allowance: number;
  customEarningsTotal: number;
  customDeductionsTotal: number;
  customComponentsBreakdown: {
    name: string;
    kind: 'earning' | 'allowance' | 'deduction';
    amount: number;
  }[];
  overtimePay: number;
  absenceDeduction: number;
  unpaidLeaveDeduction: number;
  lateDeduction: number;
  individualAdjustment?: number;
  individualAdjustmentReason?: string;
  salaryAdjustment: number;
  adjustmentReason: string;
  adjustedGross: number;
  epfRateApplied: number;
  esiRateApplied: number;
  tdsRateApplied: number;
  epfDeduction: number;
  esiDeduction: number;
  tdsDeduction: number;
  profTax: number;
  statutoryDeductions: number;
  attendanceDeductions: number;
  totalDeductions: number;
  netPayable: number;
  dailyRecords: DailyAttendanceSummary[];
}
