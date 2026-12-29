import React, { useMemo, useState } from 'react';
import {
  Building2,
  Plus,
  Search,
  MapPin,
  Phone,
  Mail,
  User,
  Edit,
  Trash2,
  Lock,
  CheckCircle2,
  X,
  Star,
  ToggleLeft,
  ToggleRight,
} from 'lucide-react';
import { Branch } from '../types';

interface BranchManagerProps {
  workspaceName: string;
  branches: Branch[];
  allowBranchCreation: boolean;
  isSuperAdmin: boolean;
  isClientPortal: boolean;
  onUpdateBranches: (branches: Branch[]) => void;
  onToggleAllowBranchCreation?: (allow: boolean) => void;
  showToast?: (msg: string, type?: 'success' | 'info' | 'warning') => void;
}

interface BranchFormState {
  name: string;
  code: string;
  address: string;
  city: string;
  state: string;
  phone: string;
  email: string;
  managerName: string;
  status: 'Active' | 'Inactive';
  isHeadOffice: boolean;
}

const EMPTY_FORM: BranchFormState = {
  name: '',
  code: '',
  address: '',
  city: '',
  state: '',
  phone: '',
  email: '',
  managerName: '',
  status: 'Active',
  isHeadOffice: false,
};

export default function BranchManager({
  workspaceName,
  branches,
  allowBranchCreation,
  isSuperAdmin,
  isClientPortal,
  onUpdateBranches,
  onToggleAllowBranchCreation,
  showToast,
}: BranchManagerProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'All' | 'Active' | 'Inactive'>('All');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingBranch, setEditingBranch] = useState<Branch | null>(null);
  const [form, setForm] = useState<BranchFormState>(EMPTY_FORM);
  const [formError, setFormError] = useState<string | null>(null);

  const canCreateBranch = allowBranchCreation || (isSuperAdmin && !isClientPortal);

  const filteredBranches = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return branches.filter((b) => {
      const matchesStatus = statusFilter === 'All' || b.status === statusFilter;
      const matchesQuery =
        !q ||
        b.name.toLowerCase().includes(q) ||
        b.code.toLowerCase().includes(q) ||
        b.city.toLowerCase().includes(q) ||
        b.managerName.toLowerCase().includes(q) ||
        (b.address || '').toLowerCase().includes(q);
      return matchesStatus && matchesQuery;
    });
  }, [branches, searchQuery, statusFilter]);

  const activeCount = branches.filter((b) => b.status === 'Active').length;
  const inactiveCount = branches.filter((b) => b.status === 'Inactive').length;
  const headOffice = branches.find((b) => b.isHeadOffice) || branches[0];

  const notify = (msg: string, type: 'success' | 'info' | 'warning' = 'success') => {
    showToast?.(msg, type);
  };

  const openCreateModal = () => {
    if (!canCreateBranch) {
      notify(
        'Creating additional branches is currently disabled by your Super Admin.',
        'warning'
      );
      return;
    }
    setEditingBranch(null);
    setFormError(null);
    setForm({
      ...EMPTY_FORM,
      isHeadOffice: branches.length === 0,
    });
    setIsModalOpen(true);
  };

  const openEditModal = (branch: Branch) => {
    setEditingBranch(branch);
    setFormError(null);
    setForm({
      name: branch.name,
      code: branch.code,
      address: branch.address,
      city: branch.city,
      state: branch.state || '',
      phone: branch.phone,
      email: branch.email || '',
      managerName: branch.managerName,
      status: branch.status,
      isHeadOffice: Boolean(branch.isHeadOffice),
    });
    setIsModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!editingBranch && !canCreateBranch) {
      setFormError('Branch creation is currently disabled by your Super Admin.');
      return;
    }

    const cleanName = form.name.trim();
    const cleanCity = form.city.trim();
    const cleanManager = form.managerName.trim();
    const cleanCode =
      form.code.trim().toUpperCase().replace(/[^A-Z0-9-]/g, '') ||
      cleanName
        .replace(/[^a-zA-Z0-9]/g, '')
        .toUpperCase()
        .slice(0, 6) ||
      `BR-${branches.length + 1}`;

    if (!cleanName || !cleanCity || !cleanManager) {
      setFormError('Please enter Branch Name, City, and Branch Manager.');
      return;
    }

    const duplicateCode = branches.find(
      (b) => b.code.toUpperCase() === cleanCode && b.id !== editingBranch?.id
    );
    if (duplicateCode) {
      setFormError(`Branch code "${cleanCode}" is already used by ${duplicateCode.name}.`);
      return;
    }

    if (editingBranch) {
      const next = branches.map((b) => {
        if (b.id === editingBranch.id) {
          return {
            ...b,
            name: cleanName,
            code: cleanCode,
            address: form.address.trim(),
            city: cleanCity,
            state: form.state.trim(),
            phone: form.phone.trim(),
            email: form.email.trim(),
            managerName: cleanManager,
            status: form.status,
            isHeadOffice: form.isHeadOffice || b.isHeadOffice,
          };
        }
        return form.isHeadOffice ? { ...b, isHeadOffice: false } : b;
      });
      onUpdateBranches(next);
      notify(`Branch "${cleanName}" updated.`, 'success');
    } else {
      const newBranch: Branch = {
        id: `br-${Date.now()}`,
        name: cleanName,
        code: cleanCode,
        address: form.address.trim(),
        city: cleanCity,
        state: form.state.trim(),
        phone: form.phone.trim(),
        email: form.email.trim(),
        managerName: cleanManager,
        status: form.status,
        isHeadOffice: form.isHeadOffice || branches.length === 0,
        createdAt: new Date().toISOString().split('T')[0],
      };
      const existing = newBranch.isHeadOffice
        ? branches.map((b) => ({ ...b, isHeadOffice: false }))
        : branches;
      onUpdateBranches([...existing, newBranch]);
      notify(`Branch "${cleanName}" created successfully.`, 'success');
    }

    setIsModalOpen(false);
    setEditingBranch(null);
  };

  const handleToggleBranchStatus = (branch: Branch) => {
    const nextStatus: Branch['status'] = branch.status === 'Active' ? 'Inactive' : 'Active';
    const next = branches.map((b) => (b.id === branch.id ? { ...b, status: nextStatus } : b));
    onUpdateBranches(next);
    notify(`${branch.name} marked as ${nextStatus}.`, 'info');
  };

  const handleSetHeadOffice = (branch: Branch) => {
    const next = branches.map((b) => ({ ...b, isHeadOffice: b.id === branch.id }));
    onUpdateBranches(next);
    notify(`${branch.name} set as Head Office.`, 'success');
  };

  const handleDeleteBranch = (branch: Branch) => {
    if (branches.length <= 1) {
      notify('At least one branch must remain active in this workspace.', 'warning');
      return;
    }
    const remaining = branches.filter((b) => b.id !== branch.id);
    if (branch.isHeadOffice && remaining.length > 0) {
      remaining[0] = { ...remaining[0], isHeadOffice: true };
    }
    onUpdateBranches(remaining);
    notify(`Branch "${branch.name}" removed.`, 'info');
  };

  return (
    <div id="branch-management-panel" className="space-y-6 animate-fadeIn">
      {/* Header Banner */}
      <div className="bg-gradient-to-r from-[#041845] via-[#082458] to-[#041845] rounded-2xl p-6 text-white border border-[#1e3a8a]/50 shadow-lg">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="space-y-1.5 max-w-2xl">
            <p className="text-[11px] font-semibold tracking-wider text-[#16c2ff]">
              {workspaceName} · Multi-Branch Management
            </p>
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-white">
              Branches &amp; Office Locations
            </h1>
            <p className="text-xs text-slate-300 leading-relaxed">
              Manage branch profiles, managers, and operational status exclusively for {workspaceName}.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            {/* Super Admin Enable/Disable Toggle for Create Branch */}
            {isSuperAdmin && !isClientPortal && onToggleAllowBranchCreation ? (
              <button
                type="button"
                onClick={() => onToggleAllowBranchCreation(!allowBranchCreation)}
                className={`inline-flex items-center gap-2.5 px-4 py-2.5 rounded-xl border text-xs font-semibold transition cursor-pointer whitespace-nowrap shrink-0 ${
                  allowBranchCreation
                    ? 'bg-emerald-500/15 border-emerald-400/40 text-emerald-100 hover:bg-emerald-500/25'
                    : 'bg-rose-500/15 border-rose-400/40 text-rose-100 hover:bg-rose-500/25'
                }`}
                title="Control whether this client can create additional branches"
              >
                {allowBranchCreation ? (
                  <ToggleRight className="w-5 h-5 text-emerald-300" />
                ) : (
                  <ToggleLeft className="w-5 h-5 text-rose-300" />
                )}
                <span>
                  Create Branch: {allowBranchCreation ? 'Enabled' : 'Disabled'}
                </span>
              </button>
            ) : (
              <div
                className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border text-xs font-semibold whitespace-nowrap shrink-0 ${
                  allowBranchCreation
                    ? 'bg-emerald-500/15 border-emerald-400/40 text-emerald-100'
                    : 'bg-amber-500/15 border-amber-400/40 text-amber-100'
                }`}
              >
                {allowBranchCreation ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-300" />
                ) : (
                  <Lock className="w-4 h-4 text-amber-300" />
                )}
                <span>
                  Branch Creation: {allowBranchCreation ? 'Enabled' : 'Disabled'}
                </span>
              </div>
            )}

            <button
              type="button"
              onClick={openCreateModal}
              disabled={!canCreateBranch}
              className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold transition whitespace-nowrap shrink-0 ${
                canCreateBranch
                  ? 'bg-gradient-to-r from-[#0b78f4] to-[#005be0] hover:from-[#0768d8] hover:to-[#004ec4] text-white shadow-md cursor-pointer'
                  : 'bg-white/10 text-slate-300 border border-white/15 cursor-not-allowed opacity-75'
              }`}
            >
              {canCreateBranch ? <Plus className="w-4 h-4" /> : <Lock className="w-4 h-4" />}
              <span>Create Branch</span>
            </button>
          </div>
        </div>
      </div>

      {/* Disabled Notice for Client Portals */}
      {!allowBranchCreation && (
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 flex items-start gap-3 text-amber-900">
          <Lock className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
          <div className="text-xs leading-relaxed">
            <p className="font-bold">Additional Branch Creation is Disabled</p>
            <p className="text-amber-800 mt-0.5">
              {isSuperAdmin && !isClientPortal
                ? 'Branch creation is currently turned off for this workspace. Toggle "Create Branch" above to allow this client to add more branches.'
                : 'Your administrator has disabled creating new branches for this portal. You can still view and manage your existing branches.'}
            </p>
          </div>
        </div>
      )}

      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <p className="text-xs font-medium text-slate-500">Total Branches</p>
          <p className="text-2xl font-bold text-[#082458] tabular-nums mt-1">{branches.length}</p>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <p className="text-xs font-medium text-slate-500">Active Branches</p>
          <p className="text-2xl font-bold text-emerald-700 tabular-nums mt-1">{activeCount}</p>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <p className="text-xs font-medium text-slate-500">Inactive Branches</p>
          <p className="text-2xl font-bold text-slate-700 tabular-nums mt-1">{inactiveCount}</p>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <p className="text-xs font-medium text-slate-500">Head Office</p>
          <p className="text-sm font-bold text-[#082458] truncate mt-2">
            {headOffice ? headOffice.name : 'Not assigned'}
          </p>
        </div>
      </div>

      {/* Toolbar: Search & Status Filter */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search branches by name, code, city, or manager..."
              className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-[#0b74f0] focus:outline-none text-xs text-[#082458]"
            />
          </div>

          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg self-start sm:self-auto">
            {(['All', 'Active', 'Inactive'] as const).map((status) => (
              <button
                key={status}
                type="button"
                onClick={() => setStatusFilter(status)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition cursor-pointer whitespace-nowrap shrink-0 ${
                  statusFilter === status
                    ? 'bg-white text-[#082458] shadow-xs'
                    : 'text-slate-600 hover:text-[#082458]'
                }`}
              >
                {status}
              </button>
            ))}
          </div>
        </div>

        {/* Branches Grid */}
        {filteredBranches.length === 0 ? (
          <div className="text-center py-12 space-y-3">
            <Building2 className="w-10 h-10 text-slate-300 mx-auto" />
            <p className="text-sm font-semibold text-[#082458]">No branches found</p>
            <p className="text-xs text-slate-500">
              {searchQuery || statusFilter !== 'All'
                ? 'Try adjusting your search query or status filter.'
                : 'Add your first branch location to organize operations.'}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {filteredBranches.map((branch) => (
              <div
                key={branch.id}
                className="rounded-xl border border-slate-200 bg-white p-4 flex flex-col justify-between gap-4 hover:border-[#0b74f0]/40 transition"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-[11px] font-mono font-semibold text-[#0b74f0] truncate">
                        {branch.code}
                        {branch.isHeadOffice ? ' · Head Office' : ''}
                      </p>
                      <h3 className="text-sm font-bold text-[#082458] truncate mt-0.5">
                        {branch.name}
                      </h3>
                    </div>
                    <span
                      className={`text-[11px] font-semibold shrink-0 ${
                        branch.status === 'Active' ? 'text-emerald-700' : 'text-slate-500'
                      }`}
                    >
                      {branch.status}
                    </span>
                  </div>

                  <div className="space-y-1.5 text-xs text-slate-600">
                    <div className="flex items-start gap-2">
                      <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
                      <span className="leading-snug">
                        {[branch.address, branch.city, branch.state].filter(Boolean).join(', ')}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <User className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span>Manager: {branch.managerName}</span>
                    </div>
                    {branch.phone && (
                      <div className="flex items-center gap-2 font-mono text-[11px]">
                        <Phone className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        <span>{branch.phone}</span>
                      </div>
                    )}
                    {branch.email && (
                      <div className="flex items-center gap-2 font-mono text-[11px]">
                        <Mail className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        <span className="truncate">{branch.email}</span>
                      </div>
                    )}
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleToggleBranchStatus(branch)}
                      className="px-2.5 py-1.5 rounded-lg border border-slate-200 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 transition cursor-pointer whitespace-nowrap shrink-0"
                    >
                      {branch.status === 'Active' ? 'Disable' : 'Enable'}
                    </button>
                    {!branch.isHeadOffice && (
                      <button
                        type="button"
                        onClick={() => handleSetHeadOffice(branch)}
                        className="px-2.5 py-1.5 rounded-lg border border-slate-200 text-[11px] font-semibold text-[#0b74f0] hover:bg-[#eef4fb] transition inline-flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
                        title="Mark as Head Office"
                      >
                        <Star className="w-3 h-3" /> Set HQ
                      </button>
                    )}
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => openEditModal(branch)}
                      className="p-1.5 rounded-lg text-slate-500 hover:text-[#0b74f0] hover:bg-[#eef4fb] transition cursor-pointer"
                      title="Edit Branch"
                      aria-label={`Edit ${branch.name}`}
                    >
                      <Edit className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteBranch(branch)}
                      className="p-1.5 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50 transition cursor-pointer"
                      title="Delete Branch"
                      aria-label={`Delete ${branch.name}`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Create / Edit Branch Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-[#041845]/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-lg w-full overflow-hidden">
            <div className="bg-[#041845] text-white px-5 py-4 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Building2 className="w-4 h-4 text-[#16c2ff]" />
                <h2 className="text-sm font-bold">
                  {editingBranch ? 'Edit Branch' : 'Create New Branch'}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="text-slate-300 hover:text-white cursor-pointer"
                aria-label="Close modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-5 space-y-4">
              {formError && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs font-semibold text-rose-700">
                  {formError}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div className="sm:col-span-2 space-y-1">
                  <label className="block text-xs font-semibold text-[#082458]">Branch Name</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Pune West Branch"
                    value={form.name}
                    onChange={(e) => setForm((prev) => ({ ...prev, name: e.target.value }))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-[#0b74f0] outline-none text-xs text-[#082458]"
                  />
                </div>

                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-[#082458]">Branch Code</label>
                  <input
                    type="text"
                    placeholder="e.g. PNQ-01"
                    value={form.code}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, code: e.target.value.toUpperCase() }))
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-[#0b74f0] outline-none text-xs font-mono text-[#082458]"
                  />
                </div>

                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-[#082458]">Branch Manager</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Rajesh Kulkarni"
                    value={form.managerName}
                    onChange={(e) => setForm((prev) => ({ ...prev, managerName: e.target.value }))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-[#0b74f0] outline-none text-xs text-[#082458]"
                  />
                </div>

                <div className="sm:col-span-2 space-y-1">
                  <label className="block text-xs font-semibold text-[#082458]">Street Address</label>
                  <input
                    type="text"
                    placeholder="e.g. Baner Tech Plaza, Floor 3"
                    value={form.address}
                    onChange={(e) => setForm((prev) => ({ ...prev, address: e.target.value }))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-[#0b74f0] outline-none text-xs text-[#082458]"
                  />
                </div>

                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-[#082458]">City</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Pune"
                    value={form.city}
                    onChange={(e) => setForm((prev) => ({ ...prev, city: e.target.value }))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-[#0b74f0] outline-none text-xs text-[#082458]"
                  />
                </div>

                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-[#082458]">State</label>
                  <input
                    type="text"
                    placeholder="e.g. Maharashtra"
                    value={form.state}
                    onChange={(e) => setForm((prev) => ({ ...prev, state: e.target.value }))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-[#0b74f0] outline-none text-xs text-[#082458]"
                  />
                </div>

                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-[#082458]">Phone Number</label>
                  <input
                    type="tel"
                    placeholder="e.g. +91 98230 12345"
                    value={form.phone}
                    onChange={(e) => setForm((prev) => ({ ...prev, phone: e.target.value }))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-[#0b74f0] outline-none text-xs font-mono text-[#082458]"
                  />
                </div>

                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-[#082458]">Branch Email</label>
                  <input
                    type="email"
                    placeholder="e.g. pune@company.com"
                    value={form.email}
                    onChange={(e) => setForm((prev) => ({ ...prev, email: e.target.value }))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-[#0b74f0] outline-none text-xs text-[#082458]"
                  />
                </div>

                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-[#082458]">Status</label>
                  <select
                    value={form.status}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, status: e.target.value as 'Active' | 'Inactive' }))
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-[#0b74f0] outline-none text-xs font-semibold text-[#082458]"
                  >
                    <option value="Active">Active</option>
                    <option value="Inactive">Inactive</option>
                  </select>
                </div>

                <label className="flex items-center gap-2 pt-5 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={form.isHeadOffice}
                    onChange={(e) => setForm((prev) => ({ ...prev, isHeadOffice: e.target.checked }))}
                    className="w-4 h-4 rounded accent-[#0b74f0]"
                  />
                  <span className="text-xs font-semibold text-[#082458]">Set as Head Office</span>
                </label>
              </div>

              <div className="pt-3 border-t border-slate-100 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-gradient-to-r from-[#0b78f4] to-[#005be0] hover:from-[#0768d8] hover:to-[#004ec4] text-white text-xs font-semibold cursor-pointer shadow-xs"
                >
                  {editingBranch ? 'Save Changes' : 'Create Branch'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
