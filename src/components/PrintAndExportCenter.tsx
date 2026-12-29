import React, { useState, useEffect } from 'react';
import { 
  X, Printer, Copy, Check, FileText, Download, Share2, Clipboard, Mail, ShieldAlert,
  MessageSquare, Phone, Send, ExternalLink
} from 'lucide-react';
import { Lead, CallLog, SupportTicket, FieldStaff, Task, Employee, CommsLog } from '../types';
import crmLogoImg from '../assets/images/crm_logo_v2_1784807669094.jpg';

interface PrintAndExportCenterProps {
  isOpen: boolean;
  onClose: () => void;
  document: {
    title: string;
    type: 'invoice' | 'quotation' | 'payroll_slip' | 'lead_profile' | 'support_ticket' | 'call_log' | 'task_report' | 'field_assignment' | 'security_profile' | 'general';
    data: any;
  } | null;
  userEmail?: string;
  leads?: Lead[];
  onSendWhatsAppLog?: (log: Omit<CommsLog, 'id' | 'sentTime'>) => void;
}

export default function PrintAndExportCenter({ isOpen, onClose, document, userEmail = 'expertaidtech@gmail.com', leads = [], onSendWhatsAppLog }: PrintAndExportCenterProps) {
  const [copied, setCopied] = useState<'none' | 'rich' | 'plain'>('none');
  const [downloaded, setDownloaded] = useState(false);
  const [waPhone, setWaPhone] = useState('');
  const [waDispatched, setWaDispatched] = useState(false);

  useEffect(() => {
    if (copied !== 'none') {
      const t = setTimeout(() => setCopied('none'), 3000);
      return () => clearTimeout(t);
    }
  }, [copied]);

  useEffect(() => {
    if (downloaded) {
      const t = setTimeout(() => setDownloaded(false), 3000);
      return () => clearTimeout(t);
    }
  }, [downloaded]);

  useEffect(() => {
    if (!document) return;
    setWaDispatched(false);
    const dataObj = document.data || {};
    const targetName = (dataObj.clientName || dataObj.leadName || '').toString().trim().toLowerCase();
    const targetCompany = (dataObj.companyName || '').toString().trim().toLowerCase();
    const matchedLead =
      leads.find((l) => targetName && l.name.trim().toLowerCase() === targetName) ||
      leads.find((l) => targetCompany && l.company.trim().toLowerCase() === targetCompany);
    setWaPhone(dataObj.phone || matchedLead?.phone || '');
  }, [document, leads]);

  if (!isOpen || !document) return null;

  const { title, type, data } = document;
  const timestamp = new Date().toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' });
  const uniqueHash = `EXP-SECURE-${Math.random().toString(36).substring(2, 10).toUpperCase()}-${Date.now().toString().slice(-6)}`;

  // 1. GENERATE PLAIN TEXT (ASCII/MARKDOWN) FOR EASY COPYING
  const generatePlainText = (): string => {
    let text = `==================================================\n`;
    text += `   EXP CRM ENTERPRISE SYSTEM - OFFICIAL RECORD   \n`;
    text += `==================================================\n`;
    text += `Document Title: ${title.toUpperCase()}\n`;
    text += `Document Type:  ${type.replace('_', ' ').toUpperCase()}\n`;
    text += `Generated At:   ${timestamp} (IST)\n`;
    text += `System User:    ${userEmail}\n`;
    text += `Security Code:  ${uniqueHash}\n`;
    text += `==================================================\n\n`;

    switch (type) {
      case 'invoice': {
        const inv = data;
        text += `Invoice ID:     ${inv.id || 'N/A'}\n`;
        text += `Recipient:      ${inv.clientName || 'N/A'}\n`;
        text += `Company:        ${inv.companyName || 'N/A'}\n`;
        text += `--------------------------------------------------\n`;
        text += `Pipeline Item:  ${inv.itemName || 'N/A'}\n`;
        text += `Raw Subtotal:   INR ${inv.rawPrice?.toLocaleString('en-IN') || '0'}\n`;
        text += `Discount (-5%): INR ${inv.discountPrice?.toLocaleString('en-IN') || '0'}\n`;
        text += `GST Taxes (18%):INR ${inv.gstPrice?.toLocaleString('en-IN') || '0'}\n`;
        text += `--------------------------------------------------\n`;
        text += `NET TOTAL DUE:  INR ${inv.netPrice?.toLocaleString('en-IN') || '0'}\n`;
        text += `Status:         PAID & DISPATCHED\n`;
        break;
      }
      case 'quotation': {
        const q = data;
        text += `Quotation ID:   ${q.id || 'N/A'}\n`;
        text += `Client Target:  ${q.leadName || 'N/A'}\n`;
        text += `Description:    ${q.itemName || 'N/A'}\n`;
        text += `--------------------------------------------------\n`;
        text += `Subtotal Base:  INR ${q.rawPrice?.toLocaleString('en-IN') || '0'}\n`;
        text += `Discount App:   INR ${q.discountPrice?.toLocaleString('en-IN') || '0'}\n`;
        text += `Net Estimate:   INR ${q.netPrice?.toLocaleString('en-IN') || '0'}\n`;
        text += `Validity:       Valid representing 30 Days\n`;
        text += `--------------------------------------------------\n`;
        break;
      }
      case 'payroll_slip': {
        const emp = data as any;
        const basic = emp.basic !== undefined ? emp.basic : emp.salary;
        const hra = emp.hra || 0;
        const specialAllowance = emp.specialAllowance || 0;
        const allowance = emp.allowance || 0;
        const grossEarnings = emp.grossEarnings !== undefined ? emp.grossEarnings : (basic + allowance);
        
        const epf = emp.epf || 0;
        const esi = emp.esi || 0;
        const tds = emp.tds || 0;
        const profTax = emp.profTax || 0;
        const overtimePay = emp.overtimePay || 0;
        const absenceDeduction = emp.absenceDeduction || 0;
        const unpaidLeaveDeduction = emp.unpaidLeaveDeduction || 0;
        const lateDeduction = emp.lateDeduction || 0;
        const salaryAdjustment = emp.salaryAdjustment || 0;
        const totalDeductions = emp.totalDeductions !== undefined ? emp.totalDeductions : (epf + esi + tds + profTax + absenceDeduction + unpaidLeaveDeduction + lateDeduction);
        
        const netPay = emp.calculatedNet !== undefined ? emp.calculatedNet : emp.netPay;
        const cycle = `${emp.billingMonth || 'Current'} ${emp.billingYear || ''}`.trim() || 'Current';

        text += `Employee ID:          ${emp.employeeId || emp.id || 'N/A'}\n`;
        text += `Name:                 ${emp.name || 'N/A'}\n`;
        text += `Role / Dept:          ${emp.role || 'N/A'} - ${emp.department || 'N/A'}\n`;
        if (emp.gradeCode || emp.gradeName) {
          text += `Salary Grade:         ${emp.gradeCode ? `${emp.gradeCode} - ` : ''}${emp.gradeName || ''}\n`;
        }
        if (emp.biometricUserId) {
          text += `Biometric PIN:        ${emp.biometricUserId}\n`;
        }
        text += `Billing Cycle:        ${cycle}\n`;
        if (emp.workingDays !== undefined) {
          text += `--------------------------------------------------\n`;
          text += `ATTENDANCE SUMMARY (ZKTeco Synced):\n`;
          text += `  Working Days: ${emp.workingDays} | Present: ${emp.presentDays ?? 0} | Late: ${emp.lateDays ?? 0} | Half Day: ${emp.halfDays ?? 0}\n`;
          text += `  Absent: ${emp.absentDays ?? 0} | Paid Lv: ${emp.paidLeaveDays ?? 0} | Unpaid Lv: ${emp.unpaidLeaveDays ?? 0} | OT Hrs: ${Number(emp.totalOvertimeHours || 0).toFixed(1)}\n`;
        }
        const customComps: { name: string; kind: string; amount: number }[] = Array.isArray(emp.customComponentsBreakdown)
          ? emp.customComponentsBreakdown
          : [];
        text += `--------------------------------------------------\n`;
        text += `COMPONENT EARNINGS:\n`;
        text += `  Basic Salary:                      INR ${basic?.toLocaleString('en-IN') || '0'}\n`;
        text += `  House Rent allowance (HRA):        INR ${hra?.toLocaleString('en-IN') || '0'}\n`;
        text += `  Special Allowance:                 INR ${specialAllowance?.toLocaleString('en-IN') || '0'}\n`;
        text += `  Ground Expenses Allowances (+):    INR ${allowance?.toLocaleString('en-IN') || '0'}\n`;
        for (const cc of customComps.filter((c) => c.kind !== 'deduction')) {
          text += `  ${cc.name} (+): INR ${Number(cc.amount || 0).toLocaleString('en-IN')}\n`;
        }
        if (overtimePay > 0) {
          text += `  Overtime Pay (${Number(emp.totalOvertimeHours || 0).toFixed(1)} hrs) (+):          INR ${overtimePay.toLocaleString('en-IN')}\n`;
        }
        if (salaryAdjustment > 0) {
          text += `  Salary Adjustment / Bonus (+):     INR ${salaryAdjustment.toLocaleString('en-IN')}\n`;
        }
        text += `  GROSS EARNINGS SUM:                INR ${grossEarnings?.toLocaleString('en-IN') || '0'}\n`;
        text += `--------------------------------------------------\n`;
        text += `STATUTORY & ATTENDANCE DEDUCTIONS:\n`;
        text += `  Employee Provident Fund (${emp.epfRate ?? 12}%):     INR -${epf?.toLocaleString('en-IN') || '0'}\n`;
        text += `  Employee State Insurance (${emp.esiRate ?? 0.75}%):  INR -${esi?.toLocaleString('en-IN') || '0'}\n`;
        text += `  Tax Withheld / TDS (${emp.tdsRate ?? 10}%):          INR -${tds?.toLocaleString('en-IN') || '0'}\n`;
        text += `  Professional Tax (PT Rate):        INR -${profTax?.toLocaleString('en-IN') || '0'}\n`;
        for (const cc of customComps.filter((c) => c.kind === 'deduction')) {
          text += `  ${cc.name} (-): INR -${Number(cc.amount || 0).toLocaleString('en-IN')}\n`;
        }
        if (absenceDeduction > 0) {
          text += `  Absence / Half-Day Deduction:      INR -${absenceDeduction.toLocaleString('en-IN')}\n`;
        }
        if (unpaidLeaveDeduction > 0) {
          text += `  Unpaid Leave Deduction:            INR -${unpaidLeaveDeduction.toLocaleString('en-IN')}\n`;
        }
        if (lateDeduction > 0) {
          text += `  Late Arrival Deduction:            INR -${lateDeduction.toLocaleString('en-IN')}\n`;
        }
        if (salaryAdjustment < 0) {
          text += `  Salary Adjustment / Recovery:      INR ${salaryAdjustment.toLocaleString('en-IN')}\n`;
        }
        text += `  GROSS DEDUCTIONS:                  INR -${totalDeductions?.toLocaleString('en-IN') || '0'}\n`;
        text += `--------------------------------------------------\n`;
        text += `NET SETTLED SALARY:                  INR ${netPay?.toLocaleString('en-IN') || '0'}\n`;
        text += `Payout Status:        ${(emp.paidStatus || 'Paid').toUpperCase()} (Certified Secure Bank Wire)\n`;
        break;
      }
      case 'lead_profile': {
        const lead = data as Lead;
        text += `Lead ID:        ${lead.id || 'N/A'}\n`;
        text += `Name:           ${lead.name || 'N/A'}\n`;
        text += `Company:        ${lead.company || 'N/A'}\n`;
        text += `Email:          ${lead.email || 'N/A'}\n`;
        text += `Phone:          ${lead.phone || 'N/A'}\n`;
        text += `Traffic Source: ${lead.source || 'N/A'}\n`;
        text += `Roster Status:  ${lead.status || 'N/A'}\n`;
        text += `Contract Value: INR ${lead.value?.toLocaleString('en-IN') || '0'}\n`;
        text += `Added Date:     ${lead.dateAdded || 'N/A'}\n`;
        if (lead.notes) {
          text += `Interaction Log:\n"${lead.notes}"\n`;
        }
        if (lead.aiInsight) {
          text += `--------------------------------------------------\n`;
          text += `AI Insights Summary:\n`;
          text += `- Close Probability: ${lead.aiInsight.closeProbability}%\n`;
          text += `- Sentiment Rating:  ${lead.aiInsight.sentiment}\n`;
          text += `- Pitch Angle:       ${lead.aiInsight.pitch}\n`;
          text += `- Recommended Action:${lead.aiInsight.recommendedAction}\n`;
        }
        break;
      }
      case 'support_ticket': {
        const ticket = data as SupportTicket;
        text += `Ticket ID:      ${ticket.id || 'N/A'}\n`;
        text += `Subject:        ${ticket.subject || 'N/A'}\n`;
        text += `Customer Name:  ${ticket.clientName || 'N/A'}\n`;
        text += `Department:     ${ticket.category || 'N/A'}\n`;
        text += `Current Stage:  ${ticket.status || 'N/A'}\n`;
        text += `Priority Rank:  ${ticket.priority || 'N/A'}\n`;
        text += `Date Logged:    ${ticket.createdTime || 'N/A'}\n`;
        text += `--------------------------------------------------\n`;
        text += `DESCRIPTION BRIEF:\n${ticket.description || 'N/A'}\n`;
        if (ticket.aiResponseDraft) {
          text += `--------------------------------------------------\n`;
          text += `AI ACTION INTEGRITY RESPONSE:\n${ticket.aiResponseDraft}\n`;
        }
        break;
      }
      case 'call_log': {
        const call = data as CallLog;
        text += `Telephony Code: ${call.id || 'N/A'}\n`;
        text += `Client Contact: ${call.clientName || 'N/A'} (${call.clientPhone || 'N/A'})\n`;
        text += `Logged Agent:   ${call.agentName || 'N/A'}\n`;
        text += `Call Duration:  ${call.duration || 'N/A'}\n`;
        text += `Outcome Type:   ${call.type || 'N/A'}\n`;
        text += `Timestamp:      ${call.time || 'N/A'}\n`;
        text += `--------------------------------------------------\n`;
        text += `CALL MEMO LOG:\n"${call.notes || 'No call summary provided.'}"\n`;
        break;
      }
      case 'task_report': {
        const task = data as Task;
        text += `Task reference: ${task.id || 'N/A'}\n`;
        text += `Title:          ${task.title || 'N/A'}\n`;
        text += `Target Client:  ${task.clientName || 'N/A'}\n`;
        text += `Task Type:      ${task.type || 'Task'}\n`;
        text += `Priority:       ${task.priority || 'Medium'}\n`;
        text += `Roster Handler: ${task.assignedTo || 'Unassigned'}\n`;
        text += `Alert Time:     ${task.time || 'N/A'}\n`;
        text += `Workflow Stage: ${task.status || 'Pending'}\n`;
        text += `--------------------------------------------------\n`;
        text += `Detailed Description:\n${task.description || 'N/A'}\n`;
        if (task.meetingDetails) {
          text += `--------------------------------------------------\n`;
          text += `Meeting Parameters:\n`;
          text += `- Mode:         ${task.meetingDetails.type}\n`;
          text += `- Duration:     ${task.meetingDetails.duration || 'N/A'}\n`;
          text += `- Target Link:  ${task.meetingDetails.link || 'N/A'}\n`;
          text += `- Office Venue: ${task.meetingDetails.location || 'N/A'}\n`;
        }
        break;
      }
      case 'field_assignment': {
        const staff = data as FieldStaff;
        text += `Staff ID:       ${staff.id || 'N/A'}\n`;
        text += `Officer Name:   ${staff.name || 'N/A'}\n`;
        text += `Work Status:    ${staff.status || 'Offline'}\n`;
        text += `Device Battery: ${staff.battery || 100}%\n`;
        text += `GPS Coordinates:${staff.latitudePercentage.toFixed(2)}°N, ${staff.longitudePercentage.toFixed(2)}°E\n`;
        text += `Trips Completed:${staff.tasksCompleted} Jobs\n`;
        text += `Roster Contact: ${staff.phone || 'N/A'}\n`;
        text += `--------------------------------------------------\n`;
        text += `Current Routing Plan Active: Standard City Field Visit\n`;
        break;
      }
      case 'security_profile': {
        const sec = data;
        text += `Workspace Role: ${sec.role || 'N/A'}\n`;
        text += `Active Permissions Checked:\n`;
        if (sec.permissions) {
          Object.entries(sec.permissions).forEach(([perm, val]) => {
            text += `- ${perm}: ${val ? '🔴 DECLARED ENABLED' : '⚪ RESTRICTED'}\n`;
          });
        }
        text += `--------------------------------------------------\n`;
        text += `MFA Smartlock Key Status: Encrypted & Provisioned\n`;
        break;
      }
      default:
        text += JSON.stringify(data, null, 2);
    }
    
    text += `\n==================================================\n`;
    text += `        END OF SECURE EXP-CRM DATA COPY         \n`;
    text += `==================================================\n`;
    return text;
  };

  // 2. GENERATE RICH TEXT HTML STYLED FORMAT FOR DOCUMENT COPYING
  const generateRichHTML = (): string => {
    let html = `
      <div style="font-family: 'Helvetica Neue', Helvetica, Arial, sans-serif; padding: 25px; color: #1e293b; max-width: 600px; border: 1px solid #e2e8f0; border-radius: 8px; background: #ffffff;">
        <div style="border-bottom: 2px solid #4f46e5; padding-bottom: 12px; margin-bottom: 20px;">
          <table style="width: 100%; border-collapse: collapse;">
            <tr>
              <td style="vertical-align: middle;">
                <div style="display: flex; align-items: center; gap: 10px;">
                  <img src="${crmLogoImg}" alt="CRM Logo" style="width: 44px; height: 44px; object-fit: contain; border-radius: 6px; border: 1px solid #e2e8f0; vertical-align: middle;" />
                  <div style="display: inline-block; vertical-align: middle;">
                    <span style="font-size: 15px; font-weight: 900; color: #1e1265; text-transform: uppercase; letter-spacing: 1px;">EXP CRM ENTERPRISE</span>
                    <div style="font-size: 9px; color: #0284c7; font-weight: 700; margin-top: 2px;">SECURE DIGITAL TRANSMISSION</div>
                  </div>
                </div>
              </td>
              <td style="text-align: right; font-size: 11px; color: #64748b; vertical-align: middle;">
                <strong>Date:</strong> ${timestamp}<br/>
                <strong>Security:</strong> <span style="font-family: monospace; color: #dc2626;">${uniqueHash}</span>
              </td>
            </tr>
          </table>
        </div>
        
        <h3 style="font-size: 14px; text-transform: uppercase; margin-top: 0; color: #0f172a; border-bottom: 1px solid #f1f5f9; padding-bottom: 6px; letter-spacing: 0.5px;">${title}</h3>
        
        <div style="margin-top: 15px; font-size: 12px; line-height: 1.6;">
    `;

    switch (type) {
      case 'invoice': {
        const inv = data;
        html += `
          <div style="background: #f8fafc; padding: 12px; border-radius: 6px; margin-bottom: 15px;">
            <table style="width: 100%; font-size: 12px;">
              <tr><td><strong>Invoice SKU ID:</strong></td><td>${inv.id || 'N/A'}</td></tr>
              <tr><td><strong>Client Account:</strong></td><td>${inv.clientName || 'N/A'}</td></tr>
              <tr><td><strong>Enterprise Entity:</strong></td><td>${inv.companyName || 'N/A'}</td></tr>
            </table>
          </div>
          <table style="width: 100%; border-collapse: collapse; font-size: 12px; border: 1px solid #e2e8f0; margin-top: 10px;">
            <thead>
              <tr style="background: #eedfff; text-align: left;"><th style="padding: 8px; border: 1px solid #e2e8f0;">Specified Pipeline Deliverable</th><th style="padding: 8px; border: 1px solid #e2e8f0; text-align: right;">Amount</th></tr>
            </thead>
            <tbody>
              <tr><td style="padding: 8px; border: 1px solid #e2e8f0;">${inv.itemName || 'N/A'} (SKU Package)</td><td style="padding: 8px; border: 1px solid #e2e8f0; text-align: right;">₹${inv.rawPrice?.toLocaleString('en-IN') || '0'}</td></tr>
              <tr><td style="padding: 8px; border: 1px solid #e2e8f0; color: #64748b; font-style: italic;">Discount Applied (5%)</td><td style="padding: 8px; border: 1px solid #e2e8f0; text-align: right; color: #b91c1c;">-₹${inv.discountPrice?.toLocaleString('en-IN') || '0'}</td></tr>
              <tr><td style="padding: 8px; border: 1px solid #e2e8f0; color: #64748b;">GST Taxes (18%)</td><td style="padding: 8px; border: 1px solid #e2e8f0; text-align: right; color: #64748b;">+₹${inv.gstPrice?.toLocaleString('en-IN') || '0'}</td></tr>
              <tr style="background: #f1f5f9; font-weight: bold;"><td style="padding: 8px; border: 1px solid #e2e8f0; font-size: 13px;">NET TOTAL PAID DUE</td><td style="padding: 8px; border: 1px solid #e2e8f0; text-align: right; font-size: 13px; color: #4f46e5;">₹${inv.netPrice?.toLocaleString('en-IN') || '0'}</td></tr>
            </tbody>
          </table>
          <div style="font-size: 10px; color: #16a34a; font-weight: bold; margin-top: 10px; text-transform: uppercase;">✔ Realtime Transaction Confirmed via Digital Gate</div>
        `;
        break;
      }
      case 'quotation': {
        const q = data;
        html += `
          <div style="background: #f8fafc; padding: 12px; border-radius: 6px; margin-bottom: 15px;">
            <table style="width: 100%; font-size: 12px;">
              <tr><td><strong>Quotation ID:</strong></td><td>${q.id || 'N/A'}</td></tr>
              <tr><td><strong>Attention Client:</strong></td><td>${q.leadName || 'N/A'}</td></tr>
              <tr><td><strong>Scope Outline:</strong></td><td>${q.itemName || 'N/A'}</td></tr>
            </table>
          </div>
          <table style="width: 100%; border-collapse: collapse; font-size: 12px; border: 1px solid #e2e8f0; margin-top: 10px;">
            <tr style="background: #f1f5f9;"><td style="padding: 8px; border: 1px solid #e2e8f0;">Raw Subtotal Estimate</td><td style="padding: 8px; border: 1px solid #e2e8f0; text-align: right;">₹${q.rawPrice?.toLocaleString('en-IN') || '0'}</td></tr>
            <tr><td style="padding: 8px; border: 1px solid #e2e8f0; color: #b91c1c;">Discount Quote deduction</td><td style="padding: 8px; border: 1px solid #e2e8f0; text-align: right; color: #b91c1c;">-₹${q.discountPrice?.toLocaleString('en-IN') || '0'}</td></tr>
            <tr style="font-weight: bold; background: #eef2ff;"><td style="padding: 8px; border: 1px solid #e2e8f0;">Net Quoted Total</td><td style="padding: 8px; border: 1px solid #e2e8f0; text-align: right; color: #4f46e5;">₹${q.netPrice?.toLocaleString('en-IN') || '0'}</td></tr>
          </table>
          <p style="font-size: 10px; color: #64748b; font-style: italic; margin-top: 10px;">* This quotation circular represents formal price reservation valid for 30 calendar days from generated timestamp.</p>
        `;
        break;
      }
      case 'payroll_slip': {
        const emp = data as any;
        const basic = emp.basic !== undefined ? emp.basic : emp.salary;
        const hra = emp.hra || 0;
        const specialAllowance = emp.specialAllowance || 0;
        const allowance = emp.allowance || 0;
        const grossEarnings = emp.grossEarnings !== undefined ? emp.grossEarnings : (basic + allowance);
        
        const epf = emp.epf || 0;
        const esi = emp.esi || 0;
        const tds = emp.tds || 0;
        const profTax = emp.profTax || 0;
        const esc = (v: unknown) =>
          String(v ?? '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;');
        const overtimePay = emp.overtimePay || 0;
        const absenceDeduction = emp.absenceDeduction || 0;
        const unpaidLeaveDeduction = emp.unpaidLeaveDeduction || 0;
        const lateDeduction = emp.lateDeduction || 0;
        const salaryAdjustment = emp.salaryAdjustment || 0;
        const totalDeductions = emp.totalDeductions !== undefined ? emp.totalDeductions : (epf + esi + tds + profTax + absenceDeduction + unpaidLeaveDeduction + lateDeduction);
        
        const netPay = emp.calculatedNet !== undefined ? emp.calculatedNet : emp.netPay;
        const cycle = esc(`${emp.billingMonth || 'Current'} ${emp.billingYear || ''}`.trim() || 'Current');
        const customComps: { name: string; kind: string; amount: number }[] = Array.isArray(emp.customComponentsBreakdown)
          ? emp.customComponentsBreakdown
          : [];

        html += `
          <div style="text-align: center; border: 1px solid #e2e8f0; border-radius: 12px; padding: 12px; background: #f8fafc; margin-bottom: 16px;">
            <h4 style="font-size: 14px; font-weight: 800; text-transform: uppercase; margin: 0; color: #0f172a;">Salary Statement Circular</h4>
            <div style="font-size: 11px; color: #64748b; font-weight: bold; margin-top: 4px;">Billing Cycle: ${cycle} • Issued securely via NACH API</div>
          </div>

          <table style="width: 100%; border-collapse: collapse; border-bottom: 1px solid #e2e8f0; padding-bottom: 12px; margin-bottom: 16px;">
            <tr>
              <td style="width: 50%; vertical-align: top; padding-right: 15px;">
                <span style="font-size: 9px; font-weight: 800; text-transform: uppercase; color: #94a3b8; display: block; margin-bottom: 4px;">Recipient Worker Detail:</span>
                <strong style="font-size: 14px; color: #0f172a; display: block;">${esc(emp.name || 'N/A')}</strong>
                <span style="font-size: 11px; color: #64748b; display: block; margin-top: 2px;">${esc(emp.role || 'N/A')}</span>
                <span style="font-size: 11px; color: #64748b; display: block;">Department: ${esc(emp.department || 'N/A')}${emp.gradeCode ? ` • Grade: ${esc(emp.gradeCode)} (${esc(emp.gradeName || '')})` : ''}</span>
              </td>
              <td style="width: 50%; vertical-align: top; text-align: right; padding-left: 15px;">
                <span style="font-size: 9px; font-weight: 800; text-transform: uppercase; color: #94a3b8; display: block; margin-bottom: 4px;">Payment Coordinates:</span>
                <strong style="font-size: 11px; font-family: monospace; color: #0f172a; display: block; margin-top: 2px;">Reference ID: ${esc(emp.employeeId || emp.id || 'N/A')}-CY9</strong>
                ${emp.biometricUserId ? `<span style="font-size: 10px; color: #475569; font-family: monospace; display: block;">Biometric PIN: ${esc(emp.biometricUserId)}</span>` : ''}
                <span style="font-size: 11px; color: #64748b; display: block; margin-top: 2px;">Method: Instant IMPS NEFT Transfer</span>
                <span style="font-size: 10px; font-weight: 900; color: #059669; text-transform: uppercase; display: block; margin-top: 4px;">Status: ${esc(emp.paidStatus || 'Reconciled & Paid')}</span>
              </td>
            </tr>
          </table>

          ${emp.workingDays !== undefined ? `
          <div style="background: #eef4fb; border: 1px solid #bfdbfe; border-radius: 10px; padding: 10px 12px; margin-bottom: 16px;">
            <div style="font-size: 9px; font-weight: 900; text-transform: uppercase; color: #082458; margin-bottom: 6px;">Biometric Attendance Summary (ZKTeco Synced)</div>
            <table style="width: 100%; border-collapse: collapse; text-align: center; font-size: 10px;">
              <tr>
                <td style="padding: 4px; background: #fff; border: 1px solid #dbeafe;"><strong>${esc(emp.workingDays)}</strong><br/><span style="color:#64748b;">Working</span></td>
                <td style="padding: 4px; background: #fff; border: 1px solid #dbeafe; color:#047857;"><strong>${esc(emp.presentDays ?? 0)}</strong><br/><span style="color:#64748b;">Present</span></td>
                <td style="padding: 4px; background: #fff; border: 1px solid #dbeafe; color:#b45309;"><strong>${esc(emp.lateDays ?? 0)}</strong><br/><span style="color:#64748b;">Late</span></td>
                <td style="padding: 4px; background: #fff; border: 1px solid #dbeafe; color:#c2410c;"><strong>${esc(emp.halfDays ?? 0)}</strong><br/><span style="color:#64748b;">Half Day</span></td>
                <td style="padding: 4px; background: #fff; border: 1px solid #dbeafe; color:#be123c;"><strong>${esc(emp.absentDays ?? 0)}</strong><br/><span style="color:#64748b;">Absent</span></td>
                <td style="padding: 4px; background: #fff; border: 1px solid #dbeafe; color:#0b74f0;"><strong>${esc(emp.paidLeaveDays ?? 0)}</strong><br/><span style="color:#64748b;">Paid Lv</span></td>
                <td style="padding: 4px; background: #fff; border: 1px solid #dbeafe; color:#be123c;"><strong>${esc(emp.unpaidLeaveDays ?? 0)}</strong><br/><span style="color:#64748b;">Unpaid Lv</span></td>
                <td style="padding: 4px; background: #fff; border: 1px solid #dbeafe; color:#047857;"><strong>${Number(emp.totalOvertimeHours || 0).toFixed(1)}</strong><br/><span style="color:#64748b;">OT Hrs</span></td>
              </tr>
            </table>
          </div>
          ` : ''}

          <table style="width: 100%; border-collapse: collapse; margin-bottom: 20px;">
            <tr>
              <!-- Component Earnings Column -->
              <td style="width: 50%; vertical-align: top; padding-right: 12px;">
                <div style="font-size: 10px; font-weight: 900; text-transform: uppercase; color: #94a3b8; border-bottom: 1px solid #e2e8f0; padding-bottom: 4px; margin-bottom: 10px; letter-spacing: 0.5px;">Component Earnings</div>
                
                <table style="width: 100%; font-size: 11px; border-collapse: collapse;">
                  <tr>
                    <td style="padding: 5px 0; color: #334155;">Basic Salary</td>
                    <td style="padding: 5px 0; text-align: right; font-family: monospace; font-weight: bold; color: #0f172a;">₹${basic?.toLocaleString('en-IN') || '0'}</td>
                  </tr>
                  <tr>
                    <td style="padding: 5px 0; color: #334155;">House Rent allowance (HRA)</td>
                    <td style="padding: 5px 0; text-align: right; font-family: monospace; font-weight: bold; color: #0f172a;">₹${hra?.toLocaleString('en-IN') || '0'}</td>
                  </tr>
                  <tr>
                    <td style="padding: 5px 0; color: #334155;">Special Allowance</td>
                    <td style="padding: 5px 0; text-align: right; font-family: monospace; font-weight: bold; color: #0f172a;">₹${specialAllowance?.toLocaleString('en-IN') || '0'}</td>
                  </tr>
                  <tr style="color: #059669;">
                    <td style="padding: 5px 0;">Ground Expenses Allowances</td>
                    <td style="padding: 5px 0; text-align: right; font-family: monospace; font-weight: bold;">+₹${allowance?.toLocaleString('en-IN') || '0'}</td>
                  </tr>
                  ${customComps.filter((c) => c.kind !== 'deduction').map((c) => `<tr style="color: #047857;"><td style="padding: 5px 0;">${esc(c.name)}</td><td style="padding: 5px 0; text-align: right; font-family: monospace; font-weight: bold;">+₹${Number(c.amount || 0).toLocaleString('en-IN')}</td></tr>`).join('')}
                  ${overtimePay > 0 ? `<tr style="color: #047857;"><td style="padding: 5px 0;">Overtime Pay (${Number(emp.totalOvertimeHours || 0).toFixed(1)} hrs)</td><td style="padding: 5px 0; text-align: right; font-family: monospace; font-weight: bold;">+₹${overtimePay.toLocaleString('en-IN')}</td></tr>` : ''}
                  ${salaryAdjustment > 0 ? `<tr style="color: #0b74f0;"><td style="padding: 5px 0;">Salary Adjustment / Bonus</td><td style="padding: 5px 0; text-align: right; font-family: monospace; font-weight: bold;">+₹${salaryAdjustment.toLocaleString('en-IN')}</td></tr>` : ''}
                  <tr>
                    <td colspan="2" style="padding-top: 10px;">
                      <div style="background: #f8fafc; border: 1px solid #cbd5e1; border-radius: 6px; padding: 6px 10px; display: flex; justify-content: space-between; font-weight: bold; font-size: 11px; color: #0f172a;">
                        <span style="display: inline-block;">Gross Earnings Sum</span>
                        <span style="display: inline-block; text-align: right; font-family: monospace;">₹${grossEarnings?.toLocaleString('en-IN') || '0'}</span>
                      </div>
                    </td>
                  </tr>
                </table>
              </td>

              <!-- Statutory Deductions Column -->
              <td style="width: 50%; vertical-align: top; border-left: 1px solid #f1f5f9; padding-left: 12px;">
                <div style="font-size: 10px; font-weight: 900; text-transform: uppercase; color: #94a3b8; border-bottom: 1px solid #e2e8f0; padding-bottom: 4px; margin-bottom: 10px; letter-spacing: 0.5px;">Statutory & Attendance Deductions</div>
                
                <table style="width: 100%; font-size: 11px; border-collapse: collapse;">
                  <tr style="color: #475569;">
                    <td style="padding: 5px 0;">Employee Provident Fund (${esc(emp.epfRate ?? 12)}%)</td>
                    <td style="padding: 5px 0; text-align: right; font-family: monospace; font-weight: bold;">-₹${epf?.toLocaleString('en-IN') || '0'}</td>
                  </tr>
                  <tr style="color: #475569;">
                    <td style="padding: 5px 0;">Employee State Insurance (${esc(emp.esiRate ?? 0.75)}%)</td>
                    <td style="padding: 5px 0; text-align: right; font-family: monospace; font-weight: bold;">-₹${esi?.toLocaleString('en-IN') || '0'}</td>
                  </tr>
                  <tr style="color: #475569;">
                    <td style="padding: 5px 0;">Tax Withheld / TDS (${esc(emp.tdsRate ?? 10)}%)</td>
                    <td style="padding: 5px 0; text-align: right; font-family: monospace; font-weight: bold;">-₹${tds?.toLocaleString('en-IN') || '0'}</td>
                  </tr>
                  <tr style="color: #475569;">
                    <td style="padding: 5px 0;">Professional Tax (PT Rate)</td>
                    <td style="padding: 5px 0; text-align: right; font-family: monospace; font-weight: bold;">-₹${profTax?.toLocaleString('en-IN') || '0'}</td>
                  </tr>
                  ${customComps.filter((c) => c.kind === 'deduction').map((c) => `<tr style="color: #b91c1c;"><td style="padding: 5px 0;">${esc(c.name)}</td><td style="padding: 5px 0; text-align: right; font-family: monospace; font-weight: bold;">-₹${Number(c.amount || 0).toLocaleString('en-IN')}</td></tr>`).join('')}
                  ${absenceDeduction > 0 ? `<tr style="color: #b91c1c;"><td style="padding: 5px 0;">Absence / Half-Day Deduction</td><td style="padding: 5px 0; text-align: right; font-family: monospace; font-weight: bold;">-₹${absenceDeduction.toLocaleString('en-IN')}</td></tr>` : ''}
                  ${unpaidLeaveDeduction > 0 ? `<tr style="color: #b91c1c;"><td style="padding: 5px 0;">Unpaid Leave Deduction</td><td style="padding: 5px 0; text-align: right; font-family: monospace; font-weight: bold;">-₹${unpaidLeaveDeduction.toLocaleString('en-IN')}</td></tr>` : ''}
                  ${lateDeduction > 0 ? `<tr style="color: #b45309;"><td style="padding: 5px 0;">Late Arrival Deduction</td><td style="padding: 5px 0; text-align: right; font-family: monospace; font-weight: bold;">-₹${lateDeduction.toLocaleString('en-IN')}</td></tr>` : ''}
                  ${salaryAdjustment < 0 ? `<tr style="color: #b91c1c;"><td style="padding: 5px 0;">Salary Adjustment / Recovery</td><td style="padding: 5px 0; text-align: right; font-family: monospace; font-weight: bold;">-₹${Math.abs(salaryAdjustment).toLocaleString('en-IN')}</td></tr>` : ''}
                  <tr>
                    <td colspan="2" style="padding-top: 10px;">
                      <div style="background: #fdf2f2; border: 1px solid #fecaca; border-radius: 6px; padding: 6px 10px; display: flex; justify-content: space-between; font-weight: bold; font-size: 11px; color: #b91c1c;">
                        <span style="display: inline-block;">Gross Deductions</span>
                        <span style="display: inline-block; text-align: right; font-family: monospace;">-₹${totalDeductions?.toLocaleString('en-IN') || '0'}</span>
                      </div>
                    </td>
                  </tr>
                </table>
              </td>
            </tr>
          </table>

          <!-- Net settled pay row -->
          <div style="background: #1e293b; border-radius: 12px; padding: 15px; color: #ffffff; margin-bottom: 15px;">
            <table style="width: 100%; border-collapse: collapse;">
              <tr>
                <td>
                  <span style="font-size: 10px; font-weight: 900; text-transform: uppercase; color: #94a3b8; display: block; letter-spacing: 1px;">Net Settled Salary</span>
                  <span style="font-size: 10.5px; color: #cbd5e1; font-style: italic; display: block; margin-top: 2px;">Certified secure bank wire transfer.</span>
                </td>
                <td style="text-align: right; vertical-align: middle;">
                  <strong style="font-size: 20px; font-family: monospace; color: #34d399;">₹${netPay?.toLocaleString('en-IN') || '0'}</strong>
                </td>
              </tr>
            </table>
          </div>

          <div style="border-top: 1px solid #e2e8f0; padding-top: 10px; font-size: 10px; color: #64748b; font-family: monospace; display: flex; justify-content: space-between;">
            <span>Authorized Code: CRM-W3A-NACH-SECURE</span>
            <span>Clearing House Bank Router</span>
          </div>
        `;
        break;
      }
      case 'lead_profile': {
        const lead = data as Lead;
        html += `
          <div style="background: #f8fafc; padding: 12px; border-radius: 6px; border: 1px solid #cbd5e1; margin-bottom: 12px;">
            <table style="width: 100%; font-size: 12px; border-collapse: collapse;">
              <tr><td style="padding: 4px 0;"><strong>Card ID:</strong></td><td>${lead.id || 'N/A'}</td></tr>
              <tr><td style="padding: 4px 0;"><strong>Name:</strong></td><td><strong>${lead.name || 'N/A'}</strong></td></tr>
              <tr><td style="padding: 4px 0;"><strong>Corporate Domain:</strong></td><td>${lead.company || 'N/A'}</td></tr>
              <tr><td style="padding: 4px 0;"><strong>Email Address:</strong></td><td>${lead.email || 'N/A'}</td></tr>
              <tr><td style="padding: 4px 0;"><strong>Phone Line:</strong></td><td>${lead.phone || 'N/A'}</td></tr>
              <tr><td style="padding: 4px 0;"><strong> Roster Status:</strong></td><td><span style="background: #e0f2fe; color: #0369a1; padding: 2px 6px; border-radius: 4px; font-weight: 700; font-size: 10px;">${lead.status || 'N/A'}</span></td></tr>
              <tr><td style="padding: 4px 0;"><strong>LTV Expected:</strong></td><td>₹${lead.value?.toLocaleString('en-IN') || '0'}</td></tr>
              <tr><td style="padding: 4px 0;"><strong>Added On Date:</strong></td><td>${lead.dateAdded || 'N/A'}</td></tr>
            </table>
          </div>
          ${lead.notes ? `
            <div style="background: #fffdf5; border: 1px solid #fef08a; padding: 10px; border-radius: 4px; font-size: 11px; margin-top: 8px;">
              <strong>Latest Memo/Note:</strong><br/>
              "${lead.notes}"
            </div>
          ` : ''}
          ${lead.aiInsight ? `
            <div style="border: 1px solid #ddd6fe; background: #faf5ff; padding: 12px; border-radius: 6px; margin-top: 12px;">
              <strong style="color: #6b21a8; font-size: 12px;">★ Enterprise AI Advisory Insights</strong>
              <table style="width: 100%; font-size: 11px; border-collapse: collapse; margin-top: 8px;">
                <tr><td style="padding: 3px 0; color: #581c87;">Probability to Seal:</td><td><strong>${lead.aiInsight.closeProbability}%</strong></td></tr>
                <tr><td style="padding: 3px 0; color: #581c87;">Sentiment Class:</td><td>${lead.aiInsight.sentiment}</td></tr>
                <tr><td style="padding: 3px 0; color: #581c87;">Engagement Angle:</td><td>"${lead.aiInsight.pitch}"</td></tr>
                <tr><td style="padding: 3px 0; color: #581c87;">Recommended Action:</td><td><strong>${lead.aiInsight.recommendedAction}</strong></td></tr>
              </table>
            </div>
          ` : ''}
        `;
        break;
      }
      case 'support_ticket': {
        const ticket = data as SupportTicket;
        html += `
          <div style="background: #fef2f2; border: 1px solid #fee2e2; padding: 12px; border-radius: 6px; margin-bottom: 12px;">
            <table style="width: 100%; font-size: 12px;">
              <tr><td><strong>Ticket reference:</strong></td><td><strong>${ticket.id || 'N/A'}</strong></td></tr>
              <tr><td><strong>Logged Subject:</strong></td><td>${ticket.subject || 'N/A'}</td></tr>
              <tr><td><strong>Customer / User:</strong></td><td>${ticket.clientName || 'N/A'}</td></tr>
              <tr><td><strong>Topic Category:</strong></td><td>${ticket.category || 'N/A'}</td></tr>
              <tr><td><strong>Priority Level:</strong></td><td><span style="color: #b91c1c; font-weight: bold;">${ticket.priority || 'N/A'}</span></td></tr>
              <tr><td><strong>Ticket State:</strong></td><td><strong>${ticket.status || 'N/A'}</strong></td></tr>
              <tr><td><strong>Opened Timestamp:</strong></td><td>${ticket.createdTime || 'N/A'}</td></tr>
            </table>
          </div>
          <div style="background: #ffffff; border: 1px solid #e2e8f0; padding: 12px; border-radius: 4px; font-size: 11.5px; margin-top: 8px;">
            <strong>Customer Core Problem Description:</strong><br/>
            <p style="margin: 6px 0 0 0; color: #475569; font-style: italic;">"${ticket.description || 'N/A'}"</p>
          </div>
          ${ticket.aiResponseDraft ? `
            <div style="background: #f0fdf4; border: 1px solid #bbf7d0; padding: 12px; border-radius: 4px; font-size: 11.5px; margin-top: 10px;">
              <strong style="color: #166534;">✔ Generated Support Reply Draft</strong><br/>
              <p style="margin: 6px 0 0 0; color: #1e293b; font-family: sans-serif;">${ticket.aiResponseDraft}</p>
            </div>
          ` : ''}
        `;
        break;
      }
      case 'call_log': {
        const call = data as CallLog;
        html += `
          <div style="background: #fff7ed; border: 1px solid #ffedd5; padding: 12px; border-radius: 6px; margin-bottom: 12px;">
            <table style="width: 100%; font-size: 12px;">
              <tr><td><strong>Telephony voucher:</strong></td><td><strong>${call.id || 'N/A'}</strong></td></tr>
              <tr><td><strong>Contact targeted:</strong></td><td>${call.clientName || 'N/A'} (${call.clientPhone || 'N/A'})</td></tr>
              <tr><td><strong>Representative:</strong></td><td>${call.agentName || 'N/A'}</td></tr>
              <tr><td><strong>Total Duration:</strong></td><td>${call.duration || 'N/A'}</td></tr>
              <tr><td><strong>Call Stamp:</strong></td><td>${call.time || 'N/A'}</td></tr>
              <tr><td><strong>Completion State:</strong></td><td><span style="font-weight: bold; color: ${call.type === 'Answered' ? '#16a34a' : '#dc2626'}">${call.type || 'N/A'}</span></td></tr>
            </table>
          </div>
          <div style="background: #f8fafc; border: 1px solid #e2e8f0; padding: 10px; border-radius: 4px; font-size: 11px;">
            <strong>Interaction Memo Log:</strong><br/>
            <p style="margin: 4px 0 0 0; color: #475569; font-style: italic;">"${call.notes || 'No call notes transcribed.'}"</p>
          </div>
        `;
        break;
      }
      case 'task_report': {
        const task = data as Task;
        html += `
          <div style="background: #f3f4f6; border: 1px solid #e5e7eb; padding: 12px; border-radius: 6px; margin-bottom: 12px;">
            <table style="width: 100%; font-size: 12px;">
              <tr><td><strong>Task code:</strong></td><td><strong>${task.id || 'N/A'}</strong></td></tr>
              <tr><td><strong>Memo summary:</strong></td><td><strong>${task.title || 'N/A'}</strong></td></tr>
              <tr><td><strong>Client Roster:</strong></td><td>${task.clientName || 'N/A'}</td></tr>
              <tr><td><strong>Task Category:</strong></td><td>${task.type || 'Task'}</td></tr>
              <tr><td><strong>Priority Rank:</strong></td><td>${task.priority || 'Medium'}</td></tr>
              <tr><td><strong>Assigned Official:</strong></td><td>${task.assignedTo || 'Unassigned'}</td></tr>
              <tr><td><strong>Alert Date:</strong></td><td>${task.time || 'N/A'}</td></tr>
              <tr><td><strong>Work State:</strong></td><td><strong>${task.status || 'Pending'}</strong></td></tr>
            </table>
          </div>
          <div style="background: #ffffff; border: 1px solid #cbd5e1; padding: 10px; border-radius: 4px; font-size: 11px;">
            <strong>Task Description details:</strong><br/>
            <p style="margin: 4px 0 0 0; color: #475569;">${task.description || 'N/A'}</p>
          </div>
          ${task.meetingDetails ? `
            <div style="background: #eef2ff; border: 1px solid #c7d2fe; padding: 10px; border-radius: 4px; font-size: 11px; margin-top: 10px;">
              <strong style="color: #3730a3;">📶 Virtual Conference / Meeting details</strong><br/>
              <table style="width: 100%; font-size: 11px; margin-top: 4px;">
                <tr><td>Mode Type:</td><td>${task.meetingDetails.type}</td></tr>
                <tr><td>Duration Limit:</td><td>${task.meetingDetails.duration || 'N/A'}</td></tr>
                ${task.meetingDetails.link ? `<tr><td>URL Web Address:</td><td><a href="${task.meetingDetails.link}" style="color: #4f46e5; text-decoration: underline;">${task.meetingDetails.link}</a></td></tr>` : ''}
                ${task.meetingDetails.location ? `<tr><td>Physical Venue:</td><td>${task.meetingDetails.location}</td></tr>` : ''}
              </table>
            </div>
          ` : ''}
        `;
        break;
      }
      case 'field_assignment': {
        const staff = data as FieldStaff;
        html += `
          <div style="background: #fafaf9; border: 1px solid #e7e5e4; padding: 12px; border-radius: 6px; margin-bottom: 12px;">
            <table style="width: 100%; font-size: 12px;">
              <tr><td><strong>Staff Code:</strong></td><td><strong>${staff.id || 'N/A'}</strong></td></tr>
              <tr><td><strong>Officer Name:</strong></td><td><strong>${staff.name || 'N/A'}</strong></td></tr>
              <tr><td><strong> Roster Status:</strong></td><td>${staff.status || 'Offline'}</td></tr>
              <tr><td><strong>Device Power:</strong></td><td>${staff.battery || 100}% Charged</td></tr>
              <tr><td><strong>GPS coordinates:</strong></td><td>${staff.latitudePercentage.toFixed(2)}°N, ${staff.longitudePercentage.toFixed(2)}°E</td></tr>
              <tr><td><strong>Trips Completed:</strong></td><td>${staff.tasksCompleted} Jobs today</td></tr>
              <tr><td><strong>Roster Contact:</strong></td><td>${staff.phone || 'N/A'}</td></tr>
            </table>
          </div>
          <div style="font-size: 10px; color: #78716c; font-style: italic;">* Live monitoring dispatch record mapped via standard city network framework.</div>
        `;
        break;
      }
      case 'security_profile': {
        const sec = data;
        html += `
          <div style="background: #f8fafc; border: 1px solid #cbd5e1; padding: 12px; border-radius: 6px; margin-bottom: 12px;">
            <table style="width: 100%; font-size: 12px;">
              <tr><td><strong>Assigned Role:</strong></td><td><strong>${sec.role || 'N/A'}</strong></td></tr>
            </table>
          </div>
          <h4 style="font-size: 11px; text-transform: uppercase; color: #475569; margin-bottom: 6px;">Workspace Permissions Map</h4>
          <table style="width: 100%; border-collapse: collapse; font-size: 11px;">
            ${sec.permissions ? Object.entries(sec.permissions).map(([perm, val]) => `
              <tr style="border-bottom: 1px solid #f1f5f9;">
                <td style="padding: 4px; font-family: monospace;">${perm}</td>
                <td style="padding: 4px; text-align: right; font-weight: bold; color: ${val ? '#16a34a' : '#94a3b8'};">${val ? '✔ GRANTED' : '⚪ RESTRICTED'}</td>
              </tr>
            `).join('') : ''}
          </table>
        `;
        break;
      }
      default:
        html += `<pre style="font-family: monospace; font-size: 11px; background: #f8fafc; padding: 10px;">${JSON.stringify(data, null, 2)}</pre>`;
    }

    html += `
        </div>
        <div style="border-top: 1px solid #f1f5f9; margin-top: 25px; padding-top: 12px; font-size: 10px; color: #94a3b8; text-align: center;">
          Exp CRM System Corporate Clearance Document • Strictly Confidential for Authorised Handlers Only
        </div>
      </div>
    `;
    return html;
  };

  // 3. COPY PLAIN TEXT TO CLIPBOARD
  const copyPlain = () => {
    const text = generatePlainText();
    navigator.clipboard.writeText(text).then(() => {
      setCopied('plain');
    });
  };

  // 4. COPY RICH HTML FORMAT TO CLIPBOARD WITH STYLE ATTRIBUTES
  const copyRich = () => {
    const htmlString = generateRichHTML();
    try {
      const typeHtml = "text/html";
      const typeText = "text/plain";
      const blobHtml = new Blob([htmlString], { type: typeHtml });
      const blobText = new Blob([generatePlainText()], { type: typeText });
      
      const dataItem = new ClipboardItem({
        [typeHtml]: blobHtml,
        [typeText]: blobText
      });
      
      navigator.clipboard.write([dataItem]).then(() => {
        setCopied('rich');
      }).catch((err) => {
        // Fallback to text copy if write is blocked
        navigator.clipboard.writeText(generatePlainText()).then(() => {
          setCopied('plain');
        });
      });
    } catch (e) {
      navigator.clipboard.writeText(generatePlainText()).then(() => {
        setCopied('plain');
      });
    }
  };

  // 5. DOWNLOAD DYNAMIC HTML / RECORD FILE
  const downloadFile = () => {
    const element = window.document.createElement("a");
    const htmlContent = `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <title>${title} - EXP CRM Document</title>
        <style>
          body { background: #f1f5f9; padding: 40px; display: flex; justify-content: center; }
        </style>
      </head>
      <body>
        ${generateRichHTML()}
      </body>
      </html>
    `;
    const file = new Blob([htmlContent], { type: 'text/html' });
    element.href = URL.createObjectURL(file);
    element.download = `${title.toLowerCase().replace(/[^a-z0-9]/g, "_")}_receipt.html`;
    window.document.body.appendChild(element);
    element.click();
    window.document.body.removeChild(element);
    setDownloaded(true);
  };

  // 5.5. TRIGGER A SECURE NEW TAB PRINT (Bypasses iframe sandbox block)
  const triggerNewTabPrint = () => {
    try {
      const printWindow = window.open('', '_blank');
      if (!printWindow) {
        alert("Pop-up blocked! Please allow pop-ups for this application, or use the 'Copy Rich Layout (Word)' fallback.");
        return;
      }
      
      const htmlContent = `
        <!DOCTYPE html>
        <html>
        <head>
          <meta charset="utf-8">
          <title>${title} - EXP CRM Print Document</title>
          <style>
            body { 
              background: #ffffff; 
              padding: 40px; 
              display: flex; 
              justify-content: center; 
              font-family: system-ui, -apple-system, sans-serif;
              color: #1e293b;
            }
            @media print {
              body { padding: 0; background: #ffffff; }
            }
          </style>
        </head>
        <body>
          <div style="width: 100%; max-width: 800px;">
            ${generateRichHTML()}
          </div>
          <script>
            // Wait for DOM to finish rendering styles, then call browser print dialog
            setTimeout(function() {
              window.print();
            }, 600);
          </script>
        </body>
        </html>
      `;
      printWindow.document.write(htmlContent);
      printWindow.document.close();
    } catch (err) {
      console.error("Popup window print failed:", err);
      alert("Failed to open printable tab. Please use the 'Copy Rich Layout (Word)' button to copy and paste to print.");
    }
  };

  // 6. ACTUAL NATIVE WINDOW PRINT
  const handleNativePrint = () => {
    // If inside a sandboxed iframe, we MUST use the new tab print method because window.print() is blocked by sandbox constraints
    if (window.self !== window.top) {
      triggerNewTabPrint();
      return;
    }

    // Otherwise, we do native in-page print
    const style = window.document.createElement('style');
    style.id = 'print-overrides-style';
    style.innerHTML = `
      @media print {
        body * {
          visibility: hidden !important;
        }
        #app-print-override-area, #app-print-override-area * {
          visibility: visible !important;
        }
        #app-print-override-area {
          position: absolute !important;
          left: 0 !important;
          top: 0 !important;
          width: 100% !important;
          margin: 0 !important;
          padding: 20px !important;
          box-shadow: none !important;
          border: none !important;
        }
      }
    `;
    window.document.head.appendChild(style);
    
    // Trigger standard API
    window.print();
    
    // Cleanup style after print
    setTimeout(() => {
      const el = window.document.getElementById('print-overrides-style');
      if (el) el.remove();
    }, 1000);
  };

  return (
    <div className="fixed inset-0 bg-[#041845]/70 backdrop-blur-xs flex items-center justify-center z-[100] p-4 animate-fadeIn">
      {/* Container Card */}
      <div className="bg-slate-50 rounded-2xl max-w-4xl w-full border border-slate-200 shadow-2xl overflow-hidden grid grid-cols-1 md:grid-cols-12 max-h-[90vh]">
        
        {/* Left Side: interactive preview card */}
        <div className="md:col-span-8 p-6 flex flex-col items-center justify-start overflow-y-auto max-h-[60vh] md:max-h-[85vh] bg-slate-100/50 border-r border-slate-200">
          <div className="w-full flex items-center justify-between mb-3 text-xxs tracking-wider font-extrabold text-slate-400 uppercase">
            <span>OFFICIAL SYSTEM RECORD DECLARED PREVIEW</span>
            <span className="text-red-500 font-mono flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-red-500 animate-pulse" /> SECURITY ENCRYPT
            </span>
          </div>

          {/* Actual sheet of paper styled UI */}
          <div 
            id="app-print-override-area"
            className="w-full max-w-[620px] bg-white border border-slate-200 shadow-lg rounded-xl p-6 relative select-text font-sans text-[#082458]"
          >
            {/* Header watermarks */}
            <div className="border-b-2 border-[#0b74f0] pb-3 mb-5 flex justify-between items-start">
              <div>
                <h1 className="text-sm font-black text-[#0b74f0] tracking-wider uppercase">EXP CRM ENTERPRISE</h1>
                <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest mt-0.5">Automated Intelligence Operations</p>
              </div>
              <div className="text-right text-[10px] text-slate-500 font-medium">
                <p><strong>Issued At:</strong> {timestamp}</p>
                <p className="font-mono text-rose-600 mt-0.5"><strong>Secure Hash:</strong> {uniqueHash}</p>
              </div>
            </div>

            {/* Title */}
            <h2 className="text-xs font-black text-[#082458] uppercase border-b pb-1 mb-4 flex items-center gap-1 tracking-wider">
              <FileText className="w-4 h-4 text-[#0b74f0]" />
              {title}
            </h2>

            {/* Core Body Template Renderer */}
            <div className="text-xs space-y-4 text-slate-755">
              {type === 'invoice' && data && (
                <div className="space-y-4">
                  <div className="bg-slate-50 p-3 rounded-lg border grid grid-cols-2 gap-2">
                    <div>
                      <p className="text-[9px] font-black text-slate-400 uppercase">SKU Invoice Number</p>
                      <p className="font-mono text-[#082458] font-bold">{data.id || 'N/A'}</p>
                    </div>
                    <div>
                      <p className="text-[9px] font-black text-slate-400 uppercase">Settled Recipient</p>
                      <p className="text-[#082458] font-bold">{data.clientName || 'N/A'}</p>
                    </div>
                    <div className="col-span-2">
                      <p className="text-[9px] font-black text-slate-400 uppercase">Purchased Enterprise Account Name</p>
                      <p className="text-[#082458] font-bold">{data.companyName || 'N/A'}</p>
                    </div>
                  </div>

                  <div className="border rounded-xl overflow-hidden">
                    <table className="w-full text-left quote-table">
                      <thead>
                        <tr className="bg-slate-50 border-b text-[10px] font-black text-slate-400 uppercase">
                          <th className="p-2.5">Specified Pipeline Deliverable</th>
                          <th className="p-2.5 text-right">Raw Total</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y text-xs">
                        <tr>
                          <td className="p-2.5">
                            <span className="font-bold text-[#082458]">{data.itemName || 'N/A'}</span>
                            <span className="block text-[10px] text-slate-400">Enterprise deployment setup package</span>
                          </td>
                          <td className="p-2.5 text-right font-bold text-[#082458]">₹{data.rawPrice?.toLocaleString('en-IN') || '0'}</td>
                        </tr>
                        <tr className="text-slate-500 bg-red-50/20">
                          <td className="p-2.5 italic">Contract Discount Added (-5%)</td>
                          <td className="p-2.5 text-right text-red-600 font-bold">-₹{data.discountPrice?.toLocaleString('en-IN') || '0'}</td>
                        </tr>
                        <tr className="text-slate-500">
                          <td className="p-2.5">GST Taxes Allocated (18%)</td>
                          <td className="p-2.5 text-right font-medium">+₹{data.gstPrice?.toLocaleString('en-IN') || '0'}</td>
                        </tr>
                        <tr className="bg-[#eef4fb]/50 font-black text-[#0b74f0] text-sm border-t-2">
                          <td className="p-2.5">NET DUE COMMITTED</td>
                          <td className="p-2.5 text-right text-lg">₹{data.netPrice?.toLocaleString('en-IN') || '0'}</td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                  <div className="flex items-center gap-1.5 text-emerald-600 font-bold text-[10px] tracking-wide uppercase">
                    <span className="w-2 h-2 rounded-full bg-emerald-500 animate-ping-slow" /> Real-time payment reconciled successfully.
                  </div>
                </div>
              )}

              {type === 'quotation' && data && (
                <div className="space-y-4">
                  <div className="bg-slate-50 p-3 rounded-lg border grid grid-cols-2 gap-2">
                    <div>
                      <p className="text-[9px] font-black text-slate-400 uppercase">Quotation Number</p>
                      <p className="font-mono text-[#082458] font-bold">{data.id || 'N/A'}</p>
                    </div>
                    <div>
                      <p className="text-[9px] font-black text-slate-400 uppercase">Client Propect</p>
                      <p className="text-[#082458] font-bold">{data.leadName || 'N/A'}</p>
                    </div>
                  </div>

                  <div className="border rounded-xl overflow-hidden mt-2">
                    <table className="w-full text-left">
                      <tbody className="divide-y">
                        <tr>
                          <td className="p-2.5 font-bold text-slate-500">Proposed Scope Deliverable</td>
                          <td className="p-2.5 text-[#082458] font-bold">{data.itemName || 'N/A'}</td>
                        </tr>
                        <tr>
                          <td className="p-2.5 font-bold text-slate-500">Base Raw Value</td>
                          <td className="p-2.5 text-[#082458] font-bold">₹{data.rawPrice?.toLocaleString('en-IN') || '0'}</td>
                        </tr>
                        <tr>
                          <td className="p-2.5 font-bold text-slate-500">Applied Discount</td>
                          <td className="p-2.5 text-rose-600 font-bold">-₹{data.discountPrice?.toLocaleString('en-IN') || '0'}</td>
                        </tr>
                        <tr className="bg-[#eef4fb]/50 font-black text-[#0b74f0]">
                          <td className="p-2.5 text-sm">Quoted Net Estimate</td>
                          <td className="p-2.5 text-right text-sm">₹{data.netPrice?.toLocaleString('en-IN') || '0'}</td>
                        </tr>
                      </tbody>
                    </table>
                  </div>

                  <p className="text-[10px] text-slate-400 italic font-medium leading-relaxed mt-2 border-t pt-2">
                    * This quotation represents a formal pricing reservation for enterprise services. Terms are valid for 30 business days representing negotiations.
                  </p>
                </div>
              )}

              {type === 'payroll_slip' && data && (() => {
                const basic = data.basic !== undefined ? data.basic : data.salary;
                const hra = data.hra || 0;
                const specialAllowance = data.specialAllowance || 0;
                const allowance = data.allowance || 0;
                const grossEarnings = data.grossEarnings !== undefined ? data.grossEarnings : (basic + allowance);
                
                const epf = data.epf || 0;
                const esi = data.esi || 0;
                const tds = data.tds || 0;
                const profTax = data.profTax || 0;
                const overtimePay = data.overtimePay || 0;
                const absenceDeduction = data.absenceDeduction || 0;
                const unpaidLeaveDeduction = data.unpaidLeaveDeduction || 0;
                const lateDeduction = data.lateDeduction || 0;
                const salaryAdjustment = data.salaryAdjustment || 0;
                const totalDeductions = data.totalDeductions !== undefined ? data.totalDeductions : (epf + esi + tds + profTax + absenceDeduction + unpaidLeaveDeduction + lateDeduction);
                
                const netPay = data.calculatedNet !== undefined ? data.calculatedNet : data.netPay;
                const cycle = `${data.billingMonth || 'Current'} ${data.billingYear || ''}`.trim() || 'Current';

                const formatINR = (val: number) => `${val < 0 ? '-' : ''}₹${Math.abs(Math.round(val)).toLocaleString('en-IN')}`;

                return (
                  <div className="space-y-4 text-[#082458] text-xs font-sans">
                    
                    {/* Header */}
                    <div className="text-center space-y-1 py-2 bg-slate-50 rounded-xl border border-slate-205">
                      <h4 className="font-extrabold text-[#082458] uppercase text-xs tracking-wider">Salary Statement Circular</h4>
                      <p className="text-[10px] text-slate-400 font-bold">Billing Cycle: {cycle} • Issued securely via NACH API</p>
                    </div>

                    {/* Recipient / Coordinates Grid */}
                    <div className="grid grid-cols-2 gap-4 pb-2.5 border-b border-slate-100">
                      <div>
                        <span className="text-[9px] font-extrabold uppercase text-slate-400 block tracking-wider">Recipient Worker Detail:</span>
                        <span className="font-bold text-[#082458] text-sm block mt-0.5">{data.name || 'N/A'}</span>
                        <span className="text-[10.5px] text-slate-500 font-medium">{data.role || 'N/A'}</span>
                        <span className="text-[10.5px] text-slate-500 block">
                          Department: {data.department || 'N/A'}
                          {data.gradeCode ? ` • Grade: ${data.gradeCode} (${data.gradeName || ''})` : ''}
                        </span>
                      </div>
                      <div className="text-right">
                        <span className="text-[9px] font-extrabold uppercase text-slate-400 block tracking-wider">Payment Coordinates:</span>
                        <p className="font-mono font-bold text-[#082458] text-[11px] block mt-0.5">Reference ID: {data.employeeId || data.id || 'N/A'}-CY9</p>
                        {data.biometricUserId && (
                          <p className="font-mono text-[10px] text-slate-500">Biometric PIN: {data.biometricUserId}</p>
                        )}
                        <p className="text-slate-500 text-[10.5px]">Method: Instant IMPS NEFT Transfer</p>
                        <p className="font-black text-emerald-600 uppercase text-[9px] mt-0.5">Status: {data.paidStatus || 'Reconciled & Paid'}</p>
                      </div>
                    </div>

                    {/* Biometric Attendance Summary Band */}
                    {data.workingDays !== undefined && (
                      <div className="bg-[#eef4fb] border border-[#0b74f0]/20 rounded-xl p-3">
                        <div className="flex items-center justify-between mb-2">
                          <span className="text-[9.5px] font-black uppercase tracking-wider text-[#082458]">
                            Biometric Attendance Summary (ZKTeco Synced)
                          </span>
                          {data.totalWorkHours !== undefined && (
                            <span className="text-[9.5px] font-mono text-slate-500">
                              Total Work: {Number(data.totalWorkHours).toFixed(1)} hrs
                            </span>
                          )}
                        </div>
                        <div className="grid grid-cols-4 sm:grid-cols-8 gap-2 text-center">
                          {[
                            { label: 'Working', val: data.workingDays, cls: 'text-[#082458]' },
                            { label: 'Present', val: data.presentDays ?? 0, cls: 'text-emerald-700' },
                            { label: 'Late', val: data.lateDays ?? 0, cls: 'text-amber-700' },
                            { label: 'Half Day', val: data.halfDays ?? 0, cls: 'text-orange-700' },
                            { label: 'Absent', val: data.absentDays ?? 0, cls: 'text-rose-700' },
                            { label: 'Paid Lv', val: data.paidLeaveDays ?? 0, cls: 'text-[#0b74f0]' },
                            { label: 'Unpaid Lv', val: data.unpaidLeaveDays ?? 0, cls: 'text-rose-600' },
                            { label: 'OT Hrs', val: Number(data.totalOvertimeHours || 0).toFixed(1), cls: 'text-emerald-700' },
                          ].map((cell) => (
                            <div key={cell.label} className="bg-white rounded-lg p-1.5 border border-slate-200/80">
                              <span className="text-[8.5px] uppercase font-bold text-slate-400 block">{cell.label}</span>
                              <span className={`text-xs font-black font-mono ${cell.cls}`}>{cell.val}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Earnings and Deductions Columns */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-5 pt-1">
                      {/* Earnings */}
                      <div className="space-y-2">
                        <span className="text-[9.5px] font-black text-slate-400 uppercase tracking-wider block border-b border-slate-100 pb-1">Component Earnings</span>
                        
                        <div className="flex justify-between font-medium">
                          <span>Basic Salary</span>
                          <span className="font-mono text-[#082458]">{formatINR(basic)}</span>
                        </div>

                        <div className="flex justify-between font-medium">
                          <span>House Rent allowance (HRA)</span>
                          <span className="font-mono text-[#082458]">{formatINR(hra)}</span>
                        </div>

                        <div className="flex justify-between font-medium">
                          <span>Special Allowance</span>
                          <span className="font-mono text-[#082458]">{formatINR(specialAllowance)}</span>
                        </div>

                        <div className="flex justify-between font-medium text-emerald-600">
                          <span>Ground Expenses Allowances</span>
                          <span className="font-mono">+{formatINR(allowance)}</span>
                        </div>

                        {(Array.isArray(data.customComponentsBreakdown) ? data.customComponentsBreakdown : [])
                          .filter((c: any) => c.kind !== 'deduction')
                          .map((c: any, idx: number) => (
                            <div key={`${c.name}-${idx}`} className="flex justify-between font-medium text-emerald-700">
                              <span>{c.name}</span>
                              <span className="font-mono">+{formatINR(Number(c.amount || 0))}</span>
                            </div>
                          ))}

                        {overtimePay > 0 && (
                          <div className="flex justify-between font-medium text-emerald-700">
                            <span>Overtime Pay ({Number(data.totalOvertimeHours || 0).toFixed(1)} hrs)</span>
                            <span className="font-mono">+{formatINR(overtimePay)}</span>
                          </div>
                        )}

                        {salaryAdjustment > 0 && (
                          <div className="flex justify-between font-medium text-[#0b74f0]">
                            <span>Salary Adjustment / Bonus</span>
                            <span className="font-mono">+{formatINR(salaryAdjustment)}</span>
                          </div>
                        )}

                        <div className="border-t border-slate-200 pt-1.5 flex justify-between font-bold text-[#082458] bg-slate-50 px-2 py-1 rounded">
                          <span>Gross Earnings Sum</span>
                          <span className="font-mono">{formatINR(grossEarnings)}</span>
                        </div>
                      </div>

                      {/* Deductions */}
                      <div className="space-y-2 border-l border-slate-100 pl-4">
                        <span className="text-[9.5px] font-black text-slate-400 uppercase tracking-wider block border-b border-slate-100 pb-1">Statutory & Attendance Deductions</span>
                        
                        <div className="flex justify-between text-slate-600">
                          <span>Employee Provident Fund ({data.epfRate ?? 12}%)</span>
                          <span className="font-mono">-{formatINR(epf)}</span>
                        </div>

                        <div className="flex justify-between text-slate-600">
                          <span>Employee State Insurance ({data.esiRate ?? 0.75}%)</span>
                          <span className="font-mono">-{formatINR(esi)}</span>
                        </div>

                        <div className="flex justify-between text-slate-600">
                          <span>Tax Withheld / TDS ({data.tdsRate ?? 10}%)</span>
                          <span className="font-mono">-{formatINR(tds)}</span>
                        </div>

                        <div className="flex justify-between text-slate-600">
                          <span>Professional Tax (PT Rate)</span>
                          <span className="font-mono">-{formatINR(profTax)}</span>
                        </div>

                        {(Array.isArray(data.customComponentsBreakdown) ? data.customComponentsBreakdown : [])
                          .filter((c: any) => c.kind === 'deduction')
                          .map((c: any, idx: number) => (
                            <div key={`${c.name}-${idx}`} className="flex justify-between text-rose-600">
                              <span>{c.name}</span>
                              <span className="font-mono">-{formatINR(Number(c.amount || 0))}</span>
                            </div>
                          ))}

                        {absenceDeduction > 0 && (
                          <div className="flex justify-between text-rose-600">
                            <span>Absence / Half-Day Deduction</span>
                            <span className="font-mono">-{formatINR(absenceDeduction)}</span>
                          </div>
                        )}

                        {unpaidLeaveDeduction > 0 && (
                          <div className="flex justify-between text-rose-600">
                            <span>Unpaid Leave Deduction</span>
                            <span className="font-mono">-{formatINR(unpaidLeaveDeduction)}</span>
                          </div>
                        )}

                        {lateDeduction > 0 && (
                          <div className="flex justify-between text-amber-700">
                            <span>Late Arrival Deduction</span>
                            <span className="font-mono">-{formatINR(lateDeduction)}</span>
                          </div>
                        )}

                        {salaryAdjustment < 0 && (
                          <div className="flex justify-between text-rose-600">
                            <span>Salary Adjustment / Recovery</span>
                            <span className="font-mono">{formatINR(salaryAdjustment)}</span>
                          </div>
                        )}

                        <div className="border-t border-slate-200 pt-1.5 flex justify-between font-bold text-rose-600 bg-rose-50 px-2 py-1 rounded">
                          <span>Gross Deductions</span>
                          <span className="font-mono">-{formatINR(totalDeductions)}</span>
                        </div>
                      </div>
                    </div>

                    {/* Net settled payload */}
                    <div className="bg-[#041845] text-white p-4 rounded-2xl flex justify-between items-center mt-6">
                      <div>
                        <span className="text-[9.5px] text-slate-400 uppercase font-black tracking-widest block">Net Settled Salary</span>
                        <p className="text-[10px] text-slate-300 italic mt-0.5">
                          {data.adjustmentReason
                            ? `Adjustment note: ${data.adjustmentReason}`
                            : 'Certified secure bank wire transfer.'}
                        </p>
                      </div>
                      <span className="text-lg font-black font-mono tracking-tight text-emerald-400">
                        {formatINR(netPay)}
                      </span>
                    </div>

                    {/* Footer */}
                    <div className="border-t pt-2 flex justify-between items-center text-[9px] text-slate-400 font-mono">
                      <span>Authorized Code: CRM-W3A-NACH-SECURE</span>
                      <span>Clearing House Bank Router</span>
                    </div>
                  </div>
                );
              })()}

              {type === 'lead_profile' && data && (
                <div className="space-y-4">
                  <div className="grid grid-cols-2 gap-3 bg-slate-50 p-4 border rounded-xl">
                    <div>
                      <p className="text-[9px] font-black text-slate-400 uppercase">Account Name</p>
                      <p className="text-[13px] font-black text-[#082458]">{data.name}</p>
                    </div>
                    <div>
                      <p className="text-[9px] font-black text-slate-400 uppercase">Corporate Domain</p>
                      <p className="text-[13px] font-bold text-slate-600">{data.company}</p>
                    </div>
                    <div>
                      <p className="text-[9px] font-black text-slate-400 uppercase">Roster Status</p>
                      <span className="inline-block mt-0.5 text-[9px] bg-sky-100 border border-sky-200 text-sky-800 px-2 py-0.2 rounded font-bold uppercase">
                        {data.status}
                      </span>
                    </div>
                    <div>
                      <p className="text-[9px] font-black text-slate-400 uppercase">Traffic Source</p>
                      <p className="text-[#082458] font-medium">{data.source}</p>
                    </div>
                    <div>
                      <p className="text-[9px] font-black text-slate-400 uppercase">Value Estimate</p>
                      <p className="text-[#082458] font-extrabold text-sm text-[#0b74f0]">₹{data.value?.toLocaleString('en-IN') || '0'}</p>
                    </div>
                    <div>
                      <p className="text-[9px] font-black text-slate-400 uppercase">Roster Registered</p>
                      <p className="text-slate-600 font-mono text-[10px]">{data.dateAdded}</p>
                    </div>
                  </div>

                  <div className="p-3 bg-amber-50/40 border border-amber-200 rounded-xl">
                    <h5 className="text-[10px] font-black uppercase text-amber-800 tracking-wider">Latest Memo Note & Core Records</h5>
                    <p className="mt-1 text-slate-700 leading-relaxed text-xs">"{data.notes || 'No notes created yet for this account.'}"</p>
                  </div>

                  {data.aiInsight && (
                    <div className="border border-[#0b74f0]/25 bg-[#eef4fb]/30 p-3 rounded-xl space-y-2">
                      <h4 className="text-[10px] font-extrabold text-[#0b74f0] uppercase tracking-widest">★ System AI Lead Diagnostic Summary</h4>
                      <div className="grid grid-cols-2 gap-2 text-xxs font-sans text-slate-600">
                        <div>
                          <strong>Close Probability:</strong> {data.aiInsight.closeProbability}%
                        </div>
                        <div>
                          <strong>Client Sentiment:</strong> {data.aiInsight.sentiment}
                        </div>
                        <div className="col-span-2">
                          <strong>Advisory Engagement Pitch:</strong> "{data.aiInsight.pitch}"
                        </div>
                        <div className="col-span-2">
                          <strong>Highest Recommended Action:</strong> <span className="text-[#0b74f0] font-bold">{data.aiInsight.recommendedAction}</span>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {type === 'support_ticket' && data && (
                <div className="space-y-4">
                  <div className="p-3 bg-red-50/20 border border-red-100 rounded-xl grid grid-cols-2 gap-2 text-xs">
                    <div>
                      <span className="text-[9px] text-slate-400 uppercase block font-bold">Ticket reference ID</span>
                      <strong className="text-[#082458] font-mono">{data.id}</strong>
                    </div>
                    <div>
                      <span className="text-[9px] text-slate-400 uppercase block font-bold">Subject Theme</span>
                      <strong className="text-[#082458]">{data.subject}</strong>
                    </div>
                    <div>
                      <span className="text-[9px] text-slate-400 uppercase block font-bold">Priority Status</span>
                      <strong className="text-red-700 uppercase font-black">{data.priority} Priority</strong>
                    </div>
                    <div>
                      <span className="text-[9px] text-slate-400 uppercase block font-bold">Category</span>
                      <span className="font-bold text-[#0b74f0]">{data.category} Desk</span>
                    </div>
                  </div>

                  <div className="p-3 bg-slate-50 rounded-xl border">
                    <p className="text-[9px] font-black text-slate-400 uppercase">Customer Core Problem Brief</p>
                    <p className="text-slate-700 italic font-medium leading-relaxed mt-1">"{data.description}"</p>
                  </div>

                  {data.aiResponseDraft && (
                    <div className="p-3 bg-emerald-50/20 border border-emerald-150 rounded-xl space-y-1">
                      <p className="text-[9px] font-black text-emerald-800 uppercase tracking-wide">✔ Generated Support Reply Draft Action</p>
                      <p className="text-[#082458] leading-relaxed leading-none">{data.aiResponseDraft}</p>
                    </div>
                  )}
                </div>
              )}

              {type === 'call_log' && data && (
                <div className="space-y-4">
                  <div className="bg-orange-50/20 border border-orange-100 rounded-xl p-3 grid grid-cols-2 gap-2">
                    <div>
                      <span className="text-[9px] text-slate-400 block uppercase font-bold">Telephony voucher Log ID</span>
                      <strong className="text-[#082458] font-mono">{data.id}</strong>
                    </div>
                    <div>
                      <span className="text-[9px] text-slate-400 block uppercase font-bold">Registered Representative</span>
                      <strong className="text-[#082458]">{data.agentName}</strong>
                    </div>
                    <div>
                      <span className="text-[9px] text-slate-400 block uppercase font-bold">Lead Contact targeted</span>
                      <strong className="text-[#082458]">{data.clientName} ({data.clientPhone})</strong>
                    </div>
                    <div>
                      <span className="text-[9px] text-slate-400 block uppercase font-bold">Total Call Duration</span>
                      <strong className="text-orange-700">{data.duration}</strong>
                    </div>
                  </div>

                  <div className="p-3 bg-slate-50 border rounded-xl">
                    <p className="text-[9px] font-black text-slate-400 uppercase">Telephony Interaction Memo Log</p>
                    <p className="text-[#082458] italic leading-relaxed mt-1">"{data.notes || 'No call summary logged.'}"</p>
                  </div>
                </div>
              )}

              {type === 'task_report' && data && (
                <div className="space-y-4">
                  <div className="p-3 bg-slate-50 rounded-xl border grid grid-cols-2 gap-2 text-xs">
                    <div>
                      <span className="text-[9px] text-slate-400 uppercase block font-bold">Task referenceID</span>
                      <strong className="text-[#082458] font-mono">{data.id}</strong>
                    </div>
                    <div>
                      <span className="text-[9px] text-slate-400 uppercase block font-bold">Roster Handler Assignee</span>
                      <strong className="text-[#0b74f0]">{data.assignedTo || 'Unassigned'}</strong>
                    </div>
                    <div className="col-span-2">
                      <span className="text-[9px] text-slate-400 uppercase block font-bold">Topic Name</span>
                      <strong className="text-[#082458] text-sm">{data.title}</strong>
                    </div>
                    <div>
                      <span className="text-[9px] text-slate-400 uppercase block font-bold">Task Type</span>
                      <strong className="text-slate-700 uppercase font-black">{data.type || 'Task'}</strong>
                    </div>
                    <div>
                      <span className="text-[9px] text-slate-400 uppercase block font-bold">Current Work State</span>
                      <strong className="text-emerald-700 uppercase font-black">{data.status}</strong>
                    </div>
                  </div>

                  <div className="p-3 bg-white rounded-xl border">
                    <p className="text-[9px] font-black text-slate-400 uppercase col-span-2">Task Description details</p>
                    <p className="text-slate-705 leading-relaxed col-span-2 text-xs mt-1">{data.description}</p>
                  </div>

                  {data.meetingDetails && (
                    <div className="bg-[#eef4fb]/20 border border-[#0b74f0]/25 p-3 rounded-xl space-y-2">
                      <h4 className="text-[10px] font-extrabold text-[#0b74f0] uppercase tracking-widest">★ Virtual Conference Params</h4>
                      <div className="grid grid-cols-2 gap-2 text-xxs font-sans text-slate-600">
                        <div>
                          <strong>Mode:</strong> {data.meetingDetails.type}
                        </div>
                        <div>
                          <strong>Duration Limit:</strong> {data.meetingDetails.duration || 'N/A'}
                        </div>
                        {data.meetingDetails.link && (
                          <div className="col-span-2">
                            <strong>Meeting URL:</strong> <a href={data.meetingDetails.link} className="text-[#0b74f0] hover:underline break-all">{data.meetingDetails.link}</a>
                          </div>
                        )}
                        {data.meetingDetails.location && (
                          <div className="col-span-2">
                            <strong>Physical Venue Venue:</strong> {data.meetingDetails.location}
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {type === 'field_assignment' && data && (
                <div className="space-y-4">
                  <div className="p-4 border rounded-xl bg-slate-50 space-y-2">
                    <div className="grid grid-cols-2 gap-2 text-xs">
                      <div>
                        <strong>Staff Code:</strong> {data.id}
                      </div>
                      <div>
                        <strong>Officer Name:</strong> {data.name}
                      </div>
                      <div>
                        <strong> Roster Status:</strong> {data.status}
                      </div>
                      <div>
                        <strong>Device Battery power:</strong> {data.battery}% charged
                      </div>
                    </div>
                    <div className="border-t pt-2 text-[10.5px] text-slate-600 space-y-1">
                      <p><strong>Trips Completed:</strong> {data.tasksCompleted} jobs today</p>
                      <p><strong>GPS Tracking path:</strong> {data.latitudePercentage.toFixed(2)}°N, {data.longitudePercentage.toFixed(2)}°E</p>
                      <p><strong>Roster Contact:</strong> {data.phone || 'N/A'}</p>
                    </div>
                  </div>
                  <p className="text-[9px] text-slate-400 font-mono italic">
                    * Mapped real-time dispatch trace. Cleared for administrative validation.
                  </p>
                </div>
              )}

              {type === 'security_profile' && data && (
                <div className="space-y-4">
                  <div className="border rounded-xl p-3 bg-red-50/10 border-red-200">
                    <h4 className="font-extrabold text-[#082458] leading-none">Security Clearance Credentials</h4>
                    <p className="text-[10px] text-slate-500 font-semibold mt-1.5 uppercase tracking-wide">Workspace Role: {data.role}</p>
                  </div>

                  <div className="border rounded-xl p-3 bg-slate-50">
                    <h5 className="text-[10px] font-black uppercase text-slate-500 tracking-wider mb-2">Granted Permissions Map</h5>
                    <div className="space-y-2 max-h-[250px] overflow-y-auto">
                      {data.permissions && Object.entries(data.permissions).map(([perm, val]) => (
                        <div key={perm} className="flex justify-between items-center text-xs py-1 border-b border-slate-200 last:border-b-0">
                          <code className="text-[10.5px] font-mono text-slate-600">{perm}</code>
                          <span className={`text-[9.5px] font-black uppercase px-2 py-0.5 rounded ${val ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-500'}`}>
                            {val ? 'GRANTED' : 'RESTRICTED'}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Footer watermarks */}
            <div className="border-t mt-6 pt-3 text-[10px] text-slate-400 text-center uppercase tracking-widest font-black">
              Confidential EXP-CRM Secure Audit Record Leafлет
            </div>
          </div>
        </div>

        {/* Right Side: Copy/Export actions drawer */}
        <div className="md:col-span-4 p-6 flex flex-col justify-between bg-white text-[#082458] space-y-6">
          <div className="space-y-4">
            <div className="flex justify-between items-center pb-2 border-b">
              <div>
                <h3 className="text-xs font-black text-[#082458] uppercase">Export Center</h3>
                <p className="text-[10px] text-slate-400">Ready to save, print, or share</p>
              </div>
              <button 
                onClick={onClose}
                className="p-1 px-1.5 bg-slate-100 text-slate-700 hover:bg-slate-200 hover:text-[#041845] font-bold text-xs rounded-lg transition"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-3 bg-amber-50/50 border border-amber-200 rounded-xl space-y-2 text-slate-700 text-xxs">
              <div className="flex items-center gap-1.5 text-amber-800 font-extrabold uppercase">
                <ShieldAlert className="w-3.5 h-3.5 text-amber-600" />
                Iframe Print Bypass Active
              </div>
              <p className="leading-relaxed font-sans">
                Due to sandbox restrictions, direct in-page printing is blocked by the browser. <strong>System Print (PDF)</strong> has been upgraded to automatically open a clean printable tab and trigger the print dialog! Ensure pop-ups are allowed.
              </p>
            </div>

            {/* Action buttons */}
            <div className="space-y-2.5 pt-2">
              <button
                onClick={handleNativePrint}
                className="w-full py-2.5 bg-[#0b74f0] hover:bg-[#005be0] text-white font-extrabold text-xs rounded-xl flex items-center justify-center gap-2 shadow-md transition"
              >
                <Printer className="w-4 h-4" />
                System Print (PDF)
              </button>

              <button
                onClick={copyRich}
                className={`w-full py-2.5 font-extrabold text-xs rounded-xl flex items-center justify-center gap-2 border transition ${
                  copied === 'rich' 
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-300' 
                    : 'bg-white hover:bg-slate-50 text-[#082458] border-slate-200 shadow-sm'
                }`}
              >
                {copied === 'rich' ? <Check className="w-4 h-4 text-emerald-600" /> : <Clipboard className="w-4 h-4 text-slate-500" />}
                {copied === 'rich' ? 'Rich Document Copied!' : 'Copy Rich Layout (Word)'}
              </button>

              <button
                onClick={copyPlain}
                className={`w-full py-2.5 font-extrabold text-xs rounded-xl flex items-center justify-center gap-2 border transition ${
                  copied === 'plain' 
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-300' 
                    : 'bg-white hover:bg-slate-50 text-[#082458] border-slate-200 shadow-sm'
                }`}
              >
                {copied === 'plain' ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4 text-slate-500" />}
                {copied === 'plain' ? 'ASCII Record Copied!' : 'Copy Plain ASCII Log'}
              </button>

              <button
                onClick={downloadFile}
                className={`w-full py-2.5 font-extrabold text-xs rounded-xl flex items-center justify-center gap-2 border transition ${
                  downloaded 
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-300' 
                    : 'bg-white hover:bg-slate-50 text-[#082458] border-slate-200 shadow-sm'
                }`}
              >
                {downloaded ? <Check className="w-4 h-4 text-emerald-600" /> : <Download className="w-4 h-4 text-slate-500" />}
                {downloaded ? 'HTML Leaflet Saved!' : 'Download Offline Document'}
              </button>

              {(type === 'invoice' || type === 'quotation') && (() => {
                const digits = waPhone.replace(/\D/g, '');
                const normalizedDigits = digits.length === 10 ? `91${digits}` : digits;
                const customerName = data?.clientName || data?.leadName || 'Customer';
                const docLabel = type === 'invoice' ? 'POS Bill Soft Copy' : 'Quotation Soft Copy';
                const waSummary = [
                  `*EXP CRM ENTERPRISE - ${docLabel.toUpperCase()}*`,
                  `Ref: *${data?.id || title}*`,
                  `Customer: *${customerName}*`,
                  data?.companyName ? `Company: ${data.companyName}` : '',
                  `Item: ${data?.itemName || 'Enterprise Package'}`,
                  `Subtotal: ₹${data?.rawPrice?.toLocaleString('en-IN') || '0'}`,
                  `Discount: -₹${data?.discountPrice?.toLocaleString('en-IN') || '0'}`,
                  data?.gstPrice !== undefined ? `GST (18%): +₹${data.gstPrice.toLocaleString('en-IN')}` : '',
                  `*NET TOTAL: ₹${data?.netPrice?.toLocaleString('en-IN') || '0'}*`,
                  `Thank you for your business!`
                ]
                  .filter(Boolean)
                  .join('\n');

                const handleDispatchWa = () => {
                  if (!waPhone.trim()) return;
                  onSendWhatsAppLog?.({
                    recipient: `${customerName} (${waPhone.trim()})`,
                    type: 'WhatsApp',
                    subject: `${docLabel} - ${data?.id || title}`,
                    content: waSummary,
                    status: 'Delivered'
                  });
                  setWaDispatched(true);
                };

                return (
                  <div className="mt-3 p-3 rounded-xl border border-emerald-200 bg-emerald-50/60 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#128C7E] flex items-center gap-1">
                        <MessageSquare className="w-3.5 h-3.5" /> WhatsApp Soft Copy
                      </span>
                      {waDispatched && (
                        <span className="text-[10px] font-bold text-emerald-700">Sent & Logged</span>
                      )}
                    </div>

                    <div className="relative">
                      <Phone className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="tel"
                        value={waPhone}
                        onChange={(e) => {
                          setWaPhone(e.target.value);
                          setWaDispatched(false);
                        }}
                        placeholder="Customer registered mobile"
                        className="w-full pl-8 pr-2.5 py-1.5 bg-white border border-emerald-200 rounded-lg text-xs font-mono text-[#082458] outline-none focus:border-[#128C7E]"
                      />
                    </div>

                    <div className="flex gap-1.5">
                      <button
                        type="button"
                        disabled={!waPhone.trim()}
                        onClick={handleDispatchWa}
                        className="flex-1 py-2 px-2.5 bg-[#128C7E] hover:bg-[#0e7165] disabled:opacity-50 text-white font-bold text-[11px] rounded-lg flex items-center justify-center gap-1 cursor-pointer transition"
                      >
                        <Send className="w-3.5 h-3.5" /> Send WhatsApp
                      </button>

                      {normalizedDigits && (
                        <a
                          href={`https://wa.me/${normalizedDigits}?text=${encodeURIComponent(waSummary)}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={handleDispatchWa}
                          className="py-2 px-2.5 bg-white hover:bg-emerald-100 text-emerald-800 border border-emerald-300 font-bold text-[11px] rounded-lg flex items-center justify-center gap-1 transition"
                          title="Open pre-filled bill in WhatsApp"
                        >
                          <ExternalLink className="w-3.5 h-3.5" /> Open
                        </a>
                      )}
                    </div>
                  </div>
                );
              })()}
            </div>
          </div>

          <div className="pt-4 border-t space-y-2 text-xxxs text-slate-400 font-sans tracking-wide">
            <p><strong>SYSTEM EMAIL:</strong> {userEmail}</p>
            <p><strong>ENCRYPTON STAMP:</strong> {uniqueHash}</p>
            <p>EXP CRM Enterprise Print Dispatch Roster v3.45</p>
          </div>
        </div>
      </div>
    </div>
  );
}
