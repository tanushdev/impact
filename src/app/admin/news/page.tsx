'use client';

import React, { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import {
  Plus,
  Trash2,
  Pencil,
  LogOut,
  Star,
  RefreshCw,
  Search,
  ChevronUp,
  ChevronDown,
  Newspaper,
  FileText,
  Megaphone,
  BookOpen,
  ExternalLink,
  Eye,
  X,
  Calendar,
  Clock,
  User,
  Users,
  ShieldCheck,
  UserPlus,
  EyeOff,
  CheckCircle2,
  Ban,
  KeyRound,
} from 'lucide-react';
import { renderRichContent } from '@/lib/contentRenderer';

interface NewsItem {
  _id: string;
  slug: string;
  title: string;
  date: string;
  year: number;
  category: string;
  summary: string;
  featured: boolean;
  order: number;
  createdByUsername?: string;
  createdByName?: string;
  createdByRole?: string;
  updatedByUsername?: string;
  updatedByName?: string;
}

interface CurrentUser {
  userId: string;
  username: string;
  fullName: string;
  role: 'admin' | 'employee';
  roleTitle: string;
}

interface EmployeeAccount {
  _id: string;
  username: string;
  fullName: string;
  roleTitle: string;
  department: string;
  email?: string;
  isActive: boolean;
  createdBy: string;
  createdAt: string;
}

const CATEGORY_STYLES: Record<string, { bg: string; text: string; border: string }> = {
  'Press Release': { bg: 'bg-[#EBF7F7]', text: 'text-[#007580]', border: 'border-[#BBE3E4]' },
  'News': { bg: 'bg-[#F0FDF4]', text: 'text-[#2E7D32]', border: 'border-[#DCFCE7]' },
  'Announcement': { bg: 'bg-amber-50', text: 'text-amber-800', border: 'border-amber-200' },
  'Report': { bg: 'bg-purple-50', text: 'text-purple-800', border: 'border-purple-200' },
};

export default function AdminNewsDashboard() {
  const [news, setNews] = useState<NewsItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [deleting, setDeleting] = useState<string | null>(null);
  const [previewArticle, setPreviewArticle] = useState<any | null>(null);
  const [currentUser, setCurrentUser] = useState<CurrentUser | null>(null);
  const [activeTab, setActiveTab] = useState<'news' | 'employees'>('news');

  // Employee management state (Master Admin only)
  const [employees, setEmployees] = useState<EmployeeAccount[]>([]);
  const [employeesLoading, setEmployeesLoading] = useState(false);
  const [empForm, setEmpForm] = useState({
    fullName: '',
    username: '',
    password: '',
    roleTitle: 'Media & Communications',
    department: 'Corporate Communications',
    email: '',
  });
  const [showEmpPw, setShowEmpPw] = useState(false);
  const [empSubmitting, setEmpSubmitting] = useState(false);
  const [empFeedback, setEmpFeedback] = useState<{ type: 'error' | 'success'; text: string } | null>(null);

  // Self-service Account Settings state (for both Master Admin & Employees)
  const [accountModalOpen, setAccountModalOpen] = useState(false);
  const [accountForm, setAccountForm] = useState({
    currentPassword: '',
    newUsername: '',
    newPassword: '',
    confirmPassword: '',
  });
  const [accountSubmitting, setAccountSubmitting] = useState(false);
  const [accountFeedback, setAccountFeedback] = useState<{ type: 'error' | 'success'; text: string } | null>(null);

  // Edit Employee Modal state (Master Admin only)
  const [editingEmp, setEditingEmp] = useState<EmployeeAccount | null>(null);
  const [editEmpForm, setEditEmpForm] = useState({
    fullName: '',
    username: '',
    password: '',
    roleTitle: '',
    department: '',
    email: '',
  });
  const [editEmpSubmitting, setEditEmpSubmitting] = useState(false);
  const [editEmpFeedback, setEditEmpFeedback] = useState<{ type: 'error' | 'success'; text: string } | null>(null);

  const router = useRouter();

  const fetchEmployees = useCallback(async () => {
    setEmployeesLoading(true);
    try {
      const res = await fetch('/api/admin/users', { cache: 'no-store' });
      if (res.ok) {
        const data = await res.json();
        setEmployees(data.users || []);
      }
    } catch (err) {
      console.error('Error fetching employees:', err);
    } finally {
      setEmployeesLoading(false);
    }
  }, []);

  const fetchNews = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/admin/news', { cache: 'no-store' });
      if (res.status === 401) {
        router.push('/admin');
        return;
      }
      const data = await res.json();
      setNews(data.news || []);
    } catch (err) {
      console.error('Error fetching news:', err);
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    fetch('/api/admin/me', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.user) {
          setCurrentUser(data.user);
          if (data.user.role === 'admin') {
            fetchEmployees();
          }
        }
      })
      .catch(() => {});
    fetchNews();
  }, [fetchNews, fetchEmployees]);

  const handleCreateEmployee = async (e: React.FormEvent) => {
    e.preventDefault();
    setEmpFeedback(null);
    setEmpSubmitting(true);
    try {
      const res = await fetch('/api/admin/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(empForm),
      });
      const data = await res.json();
      if (data.success && data.user) {
        setEmployees((prev) => [data.user, ...prev]);
        setEmpForm({
          fullName: '',
          username: '',
          password: '',
          roleTitle: 'Media & Communications',
          department: 'Corporate Communications',
          email: '',
        });
        setEmpFeedback({
          type: 'success',
          text: `Employee account "@${data.user.username}" created for ${data.user.fullName}.`,
        });
      } else {
        setEmpFeedback({ type: 'error', text: data.message || 'Failed to create employee.' });
      }
    } catch {
      setEmpFeedback({ type: 'error', text: 'Network error while creating employee.' });
    } finally {
      setEmpSubmitting(false);
    }
  };

  const toggleEmployeeActive = async (emp: EmployeeAccount) => {
    try {
      const res = await fetch(`/api/admin/users/${emp._id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isActive: !emp.isActive }),
      });
      if (res.ok) {
        setEmployees((prev) =>
          prev.map((e) => (e._id === emp._id ? { ...e, isActive: !emp.isActive } : e))
        );
      }
    } catch (err) {
      console.error('Toggle employee status failed:', err);
    }
  };

  const deleteEmployee = async (emp: EmployeeAccount) => {
    if (!confirm(`Remove employee account "${emp.fullName}" (@${emp.username})?`)) return;
    try {
      const res = await fetch(`/api/admin/users/${emp._id}`, { method: 'DELETE' });
      if (res.ok) {
        setEmployees((prev) => prev.filter((e) => e._id !== emp._id));
      }
    } catch (err) {
      console.error('Delete employee failed:', err);
    }
  };

  const openAccountModal = () => {
    setAccountForm({
      currentPassword: '',
      newUsername: currentUser?.username || '',
      newPassword: '',
      confirmPassword: '',
    });
    setAccountFeedback(null);
    setAccountModalOpen(true);
  };

  const handleUpdateMyAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    setAccountFeedback(null);
    if (accountForm.newPassword && accountForm.newPassword !== accountForm.confirmPassword) {
      setAccountFeedback({ type: 'error', text: 'New password and confirmation do not match.' });
      return;
    }
    setAccountSubmitting(true);
    try {
      const res = await fetch('/api/admin/me', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          currentPassword: accountForm.currentPassword,
          newUsername:
            accountForm.newUsername.trim().toLowerCase() !== (currentUser?.username || '').toLowerCase()
              ? accountForm.newUsername
              : '',
          newPassword: accountForm.newPassword,
        }),
      });
      const data = await res.json();
      if (data.success && data.user) {
        setCurrentUser(data.user);
        setAccountForm((p) => ({ ...p, currentPassword: '', newPassword: '', confirmPassword: '' }));
        setAccountFeedback({
          type: 'success',
          text: 'Your username and/or password have been updated.',
        });
      } else {
        setAccountFeedback({ type: 'error', text: data.message || 'Failed to update credentials.' });
      }
    } catch {
      setAccountFeedback({ type: 'error', text: 'Network error while updating account.' });
    } finally {
      setAccountSubmitting(false);
    }
  };

  const openEditEmployeeModal = (emp: EmployeeAccount) => {
    setEditingEmp(emp);
    setEditEmpForm({
      fullName: emp.fullName,
      username: emp.username,
      password: '',
      roleTitle: emp.roleTitle,
      department: emp.department,
      email: emp.email || '',
    });
    setEditEmpFeedback(null);
  };

  const handleUpdateEmployee = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingEmp) return;
    setEditEmpFeedback(null);
    setEditEmpSubmitting(true);
    try {
      const res = await fetch(`/api/admin/users/${editingEmp._id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(editEmpForm),
      });
      const data = await res.json();
      if (data.success && data.user) {
        setEmployees((prev) => prev.map((item) => (item._id === editingEmp._id ? data.user : item)));
        setEditingEmp(null);
      } else {
        setEditEmpFeedback({ type: 'error', text: data.message || 'Failed to update employee.' });
      }
    } catch {
      setEditEmpFeedback({ type: 'error', text: 'Network error while updating employee.' });
    } finally {
      setEditEmpSubmitting(false);
    }
  };

  const handleDelete = async (id: string, title: string) => {
    if (!confirm(`Are you sure you want to delete this article?\n\n"${title}"\n\nThis action cannot be undone.`)) return;
    setDeleting(id);
    try {
      const res = await fetch(`/api/admin/news/${id}`, { method: 'DELETE' });
      if (res.ok) {
        setNews((prev) => prev.filter((n) => n._id !== id));
      }
    } catch (err) {
      console.error('Delete failed:', err);
    } finally {
      setDeleting(null);
    }
  };

  const toggleFeatured = async (item: NewsItem) => {
    try {
      const res = await fetch(`/api/admin/news/${item._id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ featured: !item.featured }),
      });
      if (res.ok) {
        setNews((prev) =>
          prev.map((n) => (n._id === item._id ? { ...n, featured: !n.featured } : n))
        );
      }
    } catch (err) {
      console.error('Toggle featured failed:', err);
    }
  };

  const changeOrder = async (item: NewsItem, dir: 'up' | 'down') => {
    const newOrder = dir === 'up' ? item.order - 1 : item.order + 1;
    try {
      await fetch(`/api/admin/news/${item._id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ order: newOrder }),
      });
      await fetchNews();
    } catch (err) {
      console.error('Reorder failed:', err);
    }
  };

  const handleLogout = async () => {
    await fetch('/api/admin/logout', { method: 'POST' });
    router.push('/admin');
  };

  const filtered = news.filter(
    (n) =>
      n.title.toLowerCase().includes(search.toLowerCase()) ||
      n.category.toLowerCase().includes(search.toLowerCase())
  );

  const stats = [
    { label: 'Total Articles', value: news.length, color: 'text-[#141C16]' },
    { label: 'Featured Releases', value: news.filter((n) => n.featured).length, color: 'text-[#70B83A]' },
    { label: 'Press Releases', value: news.filter((n) => n.category === 'Press Release').length, color: 'text-[#007580]' },
    { label: `${new Date().getFullYear()} Published`, value: news.filter((n) => n.year === new Date().getFullYear()).length, color: 'text-[#5E942D]' },
  ];

  return (
    <div className="min-h-screen bg-[#F8FAF8] text-[#141C16] flex flex-col">
      {/* Top brand accent stripe */}
      <div className="h-1.5 w-full bg-gradient-to-r from-[#10CFC9] via-[#70B83A] to-[#10CFC9] shrink-0" />

      {/* Main CMS Header */}
      <header className="sticky top-0 z-20 bg-white border-b border-gray-200/90 shadow-xs px-6 md:px-10 py-4 flex items-center justify-between">
        <div className="flex items-center gap-6">
          <Image
            src="/images/figma_logo_dark.svg"
            alt="Impact Energies"
            width={160}
            height={42}
            priority
            className="h-9 w-auto object-contain"
          />
          <div className="hidden sm:block h-6 w-px bg-gray-200" />
          <div className="hidden sm:block">
            <h1 className="text-base font-bold text-[#141C16] leading-none">News &amp; Media CMS</h1>
            <p className="text-xs text-gray-500 font-light mt-1">Impact Energies Administrative Portal</p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          {currentUser && (
            <div className="hidden lg:flex items-center gap-2.5 px-3.5 py-1.5 rounded-xl bg-[#F8FAF8] border border-gray-200/90 text-xs">
              <div className="w-6 h-6 rounded-lg bg-[#F0FDF4] text-[#70B83A] flex items-center justify-center">
                {currentUser.role === 'admin' ? <ShieldCheck size={14} /> : <User size={14} />}
              </div>
              <div className="leading-tight">
                <span className="font-bold text-[#141C16] block">{currentUser.fullName}</span>
                <span className="text-[11px] text-gray-500">
                  @{currentUser.username} &bull; {currentUser.role === 'admin' ? 'Master Admin' : currentUser.roleTitle}
                </span>
              </div>
            </div>
          )}

          <button
            onClick={fetchNews}
            className="p-2.5 rounded-xl text-gray-500 hover:text-[#141C16] hover:bg-gray-100 transition-colors cursor-pointer"
            title="Refresh articles"
          >
            <RefreshCw size={16} className={loading ? 'animate-spin' : ''} />
          </button>

          <Link
            href="/admin/news/new"
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#70B83A] hover:bg-[#5E942D] text-white font-semibold text-sm rounded-xl transition-colors shadow-sm shadow-[#70B83A]/20 cursor-pointer"
          >
            <Plus size={16} />
            <span>Create Article</span>
          </Link>

          <button
            onClick={openAccountModal}
            className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl border border-gray-200 text-gray-700 hover:text-[#007580] hover:bg-[#EBF7F7] hover:border-[#BBE3E4] text-sm font-medium transition-colors cursor-pointer"
            title="Change username or password"
          >
            <KeyRound size={15} />
            <span className="hidden md:inline">Account</span>
          </button>

          <button
            onClick={handleLogout}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-gray-200 text-gray-600 hover:text-red-600 hover:bg-red-50 hover:border-red-200 text-sm font-medium transition-colors cursor-pointer"
          >
            <LogOut size={15} />
            <span className="hidden md:inline">Sign Out</span>
          </button>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="flex-1 max-w-[1360px] w-full mx-auto px-6 md:px-10 py-8 space-y-8">
        {/* Master Admin Section Switcher */}
        {currentUser?.role === 'admin' && (
          <div className="flex flex-wrap items-center gap-2 bg-white border border-gray-200/90 rounded-2xl p-2 shadow-xs w-fit">
            <button
              onClick={() => setActiveTab('news')}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold transition-colors cursor-pointer ${
                activeTab === 'news'
                  ? 'bg-[#70B83A] text-white shadow-xs'
                  : 'text-gray-600 hover:bg-gray-100'
              }`}
            >
              <Newspaper size={15} />
              <span>News &amp; Media ({news.length})</span>
            </button>
            <button
              onClick={() => setActiveTab('employees')}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold transition-colors cursor-pointer ${
                activeTab === 'employees'
                  ? 'bg-[#70B83A] text-white shadow-xs'
                  : 'text-gray-600 hover:bg-gray-100'
              }`}
            >
              <Users size={15} />
              <span>Employee Accounts ({employees.length})</span>
            </button>
          </div>
        )}

        {activeTab === 'employees' && currentUser?.role === 'admin' ? (
          <div className="space-y-8">
            {/* Create Employee Form Card */}
            <div className="bg-white border border-gray-200/90 rounded-2xl p-6 md:p-8 shadow-xs">
              <div className="flex items-center gap-3 mb-6">
                <div className="w-10 h-10 rounded-xl bg-[#F0FDF4] border border-[#DCFCE7] flex items-center justify-center text-[#70B83A]">
                  <UserPlus size={18} />
                </div>
                <div>
                  <h2 className="text-lg font-bold text-[#141C16]">Create Employee Login</h2>
                  <p className="text-xs text-gray-500">
                    Add credentials and profile details for team members. Every article they create will be attributed to them in this admin panel.
                  </p>
                </div>
              </div>

              <form onSubmit={handleCreateEmployee} className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="text-xs font-bold text-gray-700 uppercase tracking-wider block mb-1.5">
                    Employee Full Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={empForm.fullName}
                    onChange={(e) => setEmpForm((p) => ({ ...p, fullName: e.target.value }))}
                    placeholder="e.g. Sarah Jenkins"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-gray-50 border border-gray-200 text-sm focus:outline-none focus:border-[#70B83A] focus:bg-white"
                  />
                </div>

                <div>
                  <label className="text-xs font-bold text-gray-700 uppercase tracking-wider block mb-1.5">
                    Username *
                  </label>
                  <input
                    type="text"
                    required
                    value={empForm.username}
                    onChange={(e) => setEmpForm((p) => ({ ...p, username: e.target.value }))}
                    placeholder="e.g. sarah.jenkins"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-gray-50 border border-gray-200 text-sm font-mono focus:outline-none focus:border-[#70B83A] focus:bg-white"
                  />
                </div>

                <div>
                  <label className="text-xs font-bold text-gray-700 uppercase tracking-wider block mb-1.5">
                    Password * (min 6 chars)
                  </label>
                  <div className="relative">
                    <input
                      type={showEmpPw ? 'text' : 'password'}
                      required
                      minLength={6}
                      value={empForm.password}
                      onChange={(e) => setEmpForm((p) => ({ ...p, password: e.target.value }))}
                      placeholder="Set employee password"
                      className="w-full px-3.5 py-2.5 pr-10 rounded-xl bg-gray-50 border border-gray-200 text-sm focus:outline-none focus:border-[#70B83A] focus:bg-white"
                    />
                    <button
                      type="button"
                      onClick={() => setShowEmpPw(!showEmpPw)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 cursor-pointer"
                    >
                      {showEmpPw ? <EyeOff size={15} /> : <Eye size={15} />}
                    </button>
                  </div>
                </div>

                <div>
                  <label className="text-xs font-bold text-gray-700 uppercase tracking-wider block mb-1.5">
                    Role / Job Title
                  </label>
                  <input
                    type="text"
                    value={empForm.roleTitle}
                    onChange={(e) => setEmpForm((p) => ({ ...p, roleTitle: e.target.value }))}
                    placeholder="e.g. Communications Officer"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-gray-50 border border-gray-200 text-sm focus:outline-none focus:border-[#70B83A] focus:bg-white"
                  />
                </div>

                <div>
                  <label className="text-xs font-bold text-gray-700 uppercase tracking-wider block mb-1.5">
                    Department
                  </label>
                  <input
                    type="text"
                    value={empForm.department}
                    onChange={(e) => setEmpForm((p) => ({ ...p, department: e.target.value }))}
                    placeholder="e.g. Corporate Communications"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-gray-50 border border-gray-200 text-sm focus:outline-none focus:border-[#70B83A] focus:bg-white"
                  />
                </div>

                <div>
                  <label className="text-xs font-bold text-gray-700 uppercase tracking-wider block mb-1.5">
                    Work Email (Optional)
                  </label>
                  <input
                    type="email"
                    value={empForm.email}
                    onChange={(e) => setEmpForm((p) => ({ ...p, email: e.target.value }))}
                    placeholder="e.g. sarah@impactenergies.com"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-gray-50 border border-gray-200 text-sm focus:outline-none focus:border-[#70B83A] focus:bg-white"
                  />
                </div>

                {empFeedback && (
                  <div
                    className={`md:col-span-3 p-3.5 rounded-xl text-sm border ${
                      empFeedback.type === 'success'
                        ? 'bg-[#F0FDF4] border-[#DCFCE7] text-[#2E7D32]'
                        : 'bg-red-50 border-red-200 text-red-700'
                    }`}
                  >
                    {empFeedback.text}
                  </div>
                )}

                <div className="md:col-span-3 flex justify-end pt-1">
                  <button
                    type="submit"
                    disabled={empSubmitting}
                    className="inline-flex items-center gap-2 px-6 py-2.5 bg-[#70B83A] hover:bg-[#5E942D] text-white font-semibold text-sm rounded-xl transition-colors shadow-sm disabled:opacity-60 cursor-pointer"
                  >
                    <UserPlus size={15} />
                    <span>{empSubmitting ? 'Creating Account…' : 'Create Employee Account'}</span>
                  </button>
                </div>
              </form>
            </div>

            {/* Employees List Table */}
            <div className="bg-white border border-gray-200/90 rounded-2xl shadow-xs overflow-hidden">
              <div className="px-6 py-4 border-b border-gray-200/80 flex items-center justify-between">
                <h3 className="font-bold text-[#141C16]">Registered Employee Accounts</h3>
                <button
                  onClick={fetchEmployees}
                  className="text-xs font-semibold text-gray-500 hover:text-[#70B83A] flex items-center gap-1.5 cursor-pointer"
                >
                  <RefreshCw size={13} className={employeesLoading ? 'animate-spin' : ''} />
                  <span>Refresh</span>
                </button>
              </div>

              {employees.length === 0 ? (
                <div className="py-14 text-center text-gray-500 text-sm">
                  No employee accounts created yet. Use the form above to add team members.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead>
                      <tr className="bg-gray-50/80 border-b border-gray-200/90 text-xs text-gray-500 uppercase tracking-wider">
                        <th className="px-6 py-3.5 font-bold">Employee</th>
                        <th className="px-6 py-3.5 font-bold">Username</th>
                        <th className="px-6 py-3.5 font-bold">Role &amp; Department</th>
                        <th className="px-6 py-3.5 font-bold">Status</th>
                        <th className="px-6 py-3.5 font-bold text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                      {employees.map((emp) => (
                        <tr key={emp._id} className="hover:bg-[#F9FBFA] transition-colors">
                          <td className="px-6 py-4">
                            <p className="font-bold text-[#141C16]">{emp.fullName}</p>
                            {emp.email && <p className="text-xs text-gray-500">{emp.email}</p>}
                          </td>
                          <td className="px-6 py-4 font-mono text-xs text-[#007580] font-semibold">
                            @{emp.username}
                          </td>
                          <td className="px-6 py-4">
                            <p className="text-xs font-semibold text-gray-800">{emp.roleTitle}</p>
                            <p className="text-xs text-gray-500">{emp.department}</p>
                          </td>
                          <td className="px-6 py-4">
                            <button
                              onClick={() => toggleEmployeeActive(emp)}
                              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold border cursor-pointer ${
                                emp.isActive
                                  ? 'bg-[#F0FDF4] text-[#2E7D32] border-[#DCFCE7]'
                                  : 'bg-gray-100 text-gray-500 border-gray-200'
                              }`}
                            >
                              {emp.isActive ? <CheckCircle2 size={12} /> : <Ban size={12} />}
                              <span>{emp.isActive ? 'Active' : 'Disabled'}</span>
                            </button>
                          </td>
                          <td className="px-6 py-4 text-right">
                            <div className="inline-flex items-center gap-2">
                              <button
                                onClick={() => openEditEmployeeModal(emp)}
                                className="p-2 rounded-xl bg-gray-50 hover:bg-[#F0FDF4] text-gray-500 hover:text-[#70B83A] border border-gray-200 transition-colors cursor-pointer"
                                title="Edit employee username, password & details"
                              >
                                <Pencil size={14} />
                              </button>
                              <button
                                onClick={() => deleteEmployee(emp)}
                                className="p-2 rounded-xl bg-gray-50 hover:bg-red-50 text-gray-500 hover:text-red-600 border border-gray-200 transition-colors cursor-pointer"
                                title="Remove employee"
                              >
                                <Trash2 size={14} />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        ) : (
        <>
        {/* Stats Row */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 md:gap-6">
          {stats.map((s) => (
            <div
              key={s.label}
              className="bg-white border border-gray-200/90 rounded-2xl p-5 shadow-xs"
            >
              <p className={`text-3xl font-extrabold ${s.color} tracking-tight`}>{s.value}</p>
              <p className="text-xs text-gray-500 font-medium mt-1">{s.label}</p>
            </div>
          ))}
        </div>

        {/* Search & Actions Bar */}
        <div className="bg-white border border-gray-200/90 rounded-2xl p-4 shadow-xs flex flex-wrap items-center justify-between gap-4">
          <div className="relative flex-1 min-w-[260px]">
            <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
            <input
              type="text"
              placeholder="Search published articles by headline or category…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-10 pr-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm text-[#141C16] placeholder-gray-400 focus:outline-none focus:border-[#70B83A] focus:bg-white focus:ring-2 focus:ring-[#70B83A]/15 transition"
            />
          </div>

          <div className="text-xs text-gray-500 font-medium">
            Showing <span className="font-bold text-[#141C16]">{filtered.length}</span> of {news.length} articles
          </div>
        </div>

        {/* Articles Table Card */}
        <div className="bg-white border border-gray-200/90 rounded-2xl shadow-xs overflow-hidden">
          {loading ? (
            <div className="flex flex-col items-center justify-center py-24 text-gray-500 gap-3">
              <RefreshCw className="animate-spin text-[#70B83A]" size={24} />
              <p className="text-sm font-light">Loading published articles…</p>
            </div>
          ) : filtered.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-20 text-center px-6">
              <div className="w-16 h-16 rounded-2xl bg-[#F0FDF4] border border-[#DCFCE7] flex items-center justify-center mb-4">
                <Newspaper size={26} className="text-[#70B83A]" />
              </div>
              <h3 className="text-lg font-bold text-[#141C16] mb-1">
                {search ? 'No matching articles found' : 'No articles published yet'}
              </h3>
              <p className="text-sm text-gray-500 font-light max-w-md mb-6">
                {search
                  ? 'Try searching with different terms or clear the filter.'
                  : 'Start publishing corporate press releases and announcements to the website.'}
              </p>
              {!search && (
                <Link
                  href="/admin/news/new"
                  className="inline-flex items-center gap-2 px-6 py-3 bg-[#70B83A] hover:bg-[#5E942D] text-white font-semibold text-sm rounded-xl transition-colors shadow-sm"
                >
                  <Plus size={16} />
                  <span>Create First Article</span>
                </Link>
              )}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="bg-gray-50/80 border-b border-gray-200/90 text-xs text-gray-500 uppercase tracking-wider">
                    <th className="px-6 py-4 font-bold text-center w-20">Order</th>
                    <th className="px-6 py-4 font-bold">Headline &amp; Slug</th>
                    <th className="px-6 py-4 font-bold">Category</th>
                    <th className="px-6 py-4 font-bold">Created By</th>
                    <th className="px-6 py-4 font-bold">Date</th>
                    <th className="px-6 py-4 font-bold text-center">Featured</th>
                    <th className="px-6 py-4 font-bold text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {filtered.map((item) => {
                    const catStyle =
                      CATEGORY_STYLES[item.category] || {
                        bg: 'bg-gray-100',
                        text: 'text-gray-700',
                        border: 'border-gray-200',
                      };

                    return (
                      <tr key={item._id} className="hover:bg-[#F9FBFA] transition-colors group">
                        {/* Order Column with arrows */}
                        <td className="px-6 py-4 text-center">
                          <div className="inline-flex items-center gap-1.5 justify-center">
                            <span className="font-mono text-xs font-bold text-gray-600 w-5">
                              {item.order}
                            </span>
                            <div className="flex flex-col opacity-40 group-hover:opacity-100 transition">
                              <button
                                onClick={() => changeOrder(item, 'up')}
                                className="text-gray-500 hover:text-[#70B83A] transition cursor-pointer"
                                title="Move up"
                              >
                                <ChevronUp size={12} />
                              </button>
                              <button
                                onClick={() => changeOrder(item, 'down')}
                                className="text-gray-500 hover:text-[#70B83A] transition cursor-pointer"
                                title="Move down"
                              >
                                <ChevronDown size={12} />
                              </button>
                            </div>
                          </div>
                        </td>

                        {/* Title & Slug */}
                        <td className="px-6 py-4 max-w-md">
                          <p className="font-bold text-[#141C16] text-[15px] group-hover:text-[#007580] transition-colors leading-snug">
                            {item.title}
                          </p>
                          <div className="flex items-center gap-2 mt-1">
                            <span className="text-xs text-gray-400 font-mono">/news/{item.slug}</span>
                            <Link
                              href={`/news/${item.slug}`}
                              target="_blank"
                              className="text-gray-400 hover:text-[#70B83A] transition"
                              title="View live public article"
                            >
                              <ExternalLink size={12} />
                            </Link>
                          </div>
                        </td>

                        {/* Category */}
                        <td className="px-6 py-4">
                          <span
                            className={`inline-block px-3 py-1 rounded-full text-xs font-bold border ${catStyle.bg} ${catStyle.text} ${catStyle.border}`}
                          >
                            {item.category}
                          </span>
                        </td>

                        {/* Created By (Admin Audit Attribution) */}
                        <td className="px-6 py-4">
                          {item.createdByUsername ? (
                            <div className="space-y-0.5">
                              <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#F8FAF8] border border-gray-200/90 text-xs">
                                <User size={12} className="text-[#70B83A] shrink-0" />
                                <span className="font-semibold text-[#141C16]">
                                  {item.createdByName || item.createdByUsername}
                                </span>
                                <span className="text-gray-400 font-mono">
                                  @{item.createdByUsername}
                                </span>
                              </div>
                              {item.createdByRole && (
                                <p className="text-[11px] text-gray-400 pl-1">{item.createdByRole}</p>
                              )}
                            </div>
                          ) : (
                            <span className="text-xs text-gray-400 italic">System / Legacy</span>
                          )}
                        </td>

                        {/* Date */}
                        <td className="px-6 py-4 text-gray-500 text-xs font-medium whitespace-nowrap">
                          {item.date}
                        </td>

                        {/* Featured Star */}
                        <td className="px-6 py-4 text-center">
                          <button
                            onClick={() => toggleFeatured(item)}
                            className={`transition p-1.5 rounded-lg hover:bg-gray-100 cursor-pointer ${
                              item.featured
                                ? 'text-[#70B83A]'
                                : 'text-gray-300 hover:text-gray-500'
                            }`}
                            title={item.featured ? 'Unmark featured' : 'Mark as featured article'}
                          >
                            <Star size={16} fill={item.featured ? 'currentColor' : 'none'} />
                          </button>
                        </td>

                        {/* Actions */}
                        <td className="px-6 py-4 text-right">
                          <div className="inline-flex items-center gap-2">
                            <button
                              onClick={() => setPreviewArticle(item)}
                              className="p-2 rounded-xl bg-gray-50 hover:bg-[#EBF7F7] text-gray-600 hover:text-[#007580] border border-gray-200 transition-colors cursor-pointer"
                              title="Live preview article"
                            >
                              <Eye size={14} />
                            </button>
                            <Link
                              href={`/admin/news/${item._id}`}
                              className="p-2 rounded-xl bg-gray-50 hover:bg-[#F0FDF4] text-gray-600 hover:text-[#70B83A] border border-gray-200 transition-colors"
                              title="Edit article"
                            >
                              <Pencil size={14} />
                            </Link>
                            <button
                              onClick={() => handleDelete(item._id, item.title)}
                              disabled={deleting === item._id}
                              className="p-2 rounded-xl bg-gray-50 hover:bg-red-50 text-gray-500 hover:text-red-600 border border-gray-200 transition-colors disabled:opacity-50 cursor-pointer"
                              title="Delete article"
                            >
                              <Trash2 size={14} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
        </>
        )}
      </main>

      {/* Quick Preview Modal Dialog */}
      {previewArticle && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 md:p-6 overflow-y-auto">
          <div className="bg-white rounded-2xl max-w-4xl w-full max-h-[90vh] flex flex-col shadow-2xl overflow-hidden">
            {/* Modal Header */}
            <div className="bg-[#F8FAF8] border-b border-gray-200 px-6 py-4 flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2.5">
                <span className="w-2.5 h-2.5 rounded-full bg-[#70B83A] animate-pulse" />
                <span className="text-xs font-bold uppercase tracking-wider text-[#2E7D32]">
                  Live Article Preview
                </span>
                <span className="text-xs text-gray-400 font-mono hidden sm:inline">
                  /news/{previewArticle.slug}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <Link
                  href={`/news/${previewArticle.slug}`}
                  target="_blank"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-gray-200 bg-white text-gray-700 text-xs font-bold hover:bg-gray-50 transition"
                >
                  <ExternalLink size={12} />
                  <span>Public Link</span>
                </Link>
                <Link
                  href={`/admin/news/${previewArticle._id}`}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#70B83A] text-white text-xs font-bold hover:bg-[#5E942D] transition shadow-xs"
                >
                  <Pencil size={12} />
                  <span>Edit</span>
                </Link>
                <button
                  onClick={() => setPreviewArticle(null)}
                  className="p-1.5 rounded-lg text-gray-400 hover:text-gray-700 hover:bg-gray-200 transition cursor-pointer"
                  title="Close preview"
                >
                  <X size={18} />
                </button>
              </div>
            </div>

            {/* Modal Body */}
            <div className="flex-1 overflow-y-auto">
              {/* Hero Banner */}
              <div className="relative w-full h-64 bg-black overflow-hidden flex items-end p-6 md:p-8">
                <img
                  src={previewArticle.coverImage || '/images/news-hero.jpg'}
                  alt=""
                  className="absolute inset-0 w-full h-full object-cover opacity-65"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/40 to-transparent" />
                <div className="relative z-10 text-white space-y-2 max-w-2xl">
                  <span className="inline-block px-3 py-0.5 rounded-full text-xs font-bold bg-[#10CFC9]/25 text-[#10CFC9] border border-[#10CFC9]/30">
                    {previewArticle.category || 'Press Release'}
                  </span>
                  <h3 className="text-2xl md:text-3xl font-light tracking-tight leading-tight">
                    {previewArticle.title}
                  </h3>
                </div>
              </div>

              {/* Meta Row */}
              <div className="border-b border-gray-100 px-6 md:px-8 py-3 bg-[#FCFDFC] flex flex-wrap items-center justify-between text-xs text-gray-500 gap-3">
                <div className="flex flex-wrap items-center gap-4">
                  <span className="flex items-center gap-1.5">
                    <Calendar size={13} className="text-[#70B83A]" />
                    <span>{previewArticle.date}</span>
                  </span>
                  {previewArticle.readTime && (
                    <span className="flex items-center gap-1.5">
                      <Clock size={13} className="text-[#10CFC9]" />
                      <span>{previewArticle.readTime}</span>
                    </span>
                  )}
                  {previewArticle.author && (
                    <span className="flex items-center gap-1.5">
                      <User size={13} className="text-gray-400" />
                      <span>{previewArticle.author}</span>
                    </span>
                  )}
                </div>
                <span className="font-mono text-gray-400">Order: {previewArticle.order}</span>
              </div>

              {/* Content Body */}
              <div className="p-6 md:p-8 space-y-8">
                {/* Lead Summary */}
                <p className="text-base font-medium text-gray-800 leading-relaxed italic border-l-4 border-[#70B83A] pl-4 bg-[#F8FAF8] py-2 rounded-r-xl">
                  {previewArticle.summary}
                </p>

                {/* Formatted Rich Story */}
                <div
                  className="prose prose-sm md:prose-base max-w-none text-gray-800 leading-relaxed font-light
                    prose-headings:font-bold prose-headings:text-[#141C16] prose-headings:tracking-tight
                    prose-h2:text-xl md:prose-h2:2xl prose-h2:mt-6 prose-h2:mb-3
                    prose-h3:text-lg md:prose-h3:xl prose-h3:mt-5 prose-h3:mb-2
                    prose-p:my-3
                    prose-strong:font-bold prose-strong:text-[#141C16]
                    prose-em:italic
                    prose-blockquote:border-l-4 prose-blockquote:border-[#70B83A] prose-blockquote:pl-4 prose-blockquote:py-1.5 prose-blockquote:my-4 prose-blockquote:italic prose-blockquote:bg-[#F0FDF4]/50 prose-blockquote:rounded-r-xl
                    prose-ul:list-disc prose-ul:pl-6 prose-ul:space-y-1.5 prose-ul:my-4
                    prose-ol:list-decimal prose-ol:pl-6 prose-ol:space-y-1.5 prose-ol:my-4
                    prose-li:text-gray-700
                    prose-a:text-[#007580] prose-a:underline hover:prose-a:text-[#70B83A]
                    prose-img:rounded-xl prose-img:shadow-sm prose-img:my-4"
                  dangerouslySetInnerHTML={{
                    __html: renderRichContent(
                      previewArticle.contentHtml ||
                        (previewArticle.bodyParagraphs && previewArticle.bodyParagraphs.length > 0
                          ? previewArticle.bodyParagraphs.map((p: string) => `<p>${p}</p>`).join('')
                          : '')
                    ),
                  }}
                />

                {/* Milestones if any */}
                {previewArticle.bulletPoints && previewArticle.bulletPoints.length > 0 && (
                  <div className="p-6 rounded-2xl bg-[#F8FAF8] border border-gray-200">
                    <h5 className="text-xs font-bold uppercase tracking-wider text-gray-600 mb-3">
                      Key Highlights &amp; Milestones
                    </h5>
                    <ul className="space-y-2 text-sm text-gray-700">
                      {previewArticle.bulletPoints.map((bp: string, idx: number) => (
                        <li key={idx} className="flex items-start gap-2">
                          <span className="w-2 h-2 rounded-full bg-[#10CFC9] mt-1.5 shrink-0" />
                          <span>{bp}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Account Settings Modal (Self-Service Username & Password Change for Admin & Employees) */}
      {accountModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full shadow-2xl overflow-hidden">
            <div className="bg-[#F8FAF8] border-b border-gray-200 px-6 py-4 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <KeyRound size={16} className="text-[#70B83A]" />
                <span className="text-sm font-bold text-[#141C16]">Account Settings</span>
              </div>
              <button
                onClick={() => setAccountModalOpen(false)}
                className="p-1.5 rounded-lg text-gray-400 hover:text-gray-700 hover:bg-gray-100 cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleUpdateMyAccount} className="p-6 space-y-4">
              <p className="text-xs text-gray-500">
                Update your login username or password. Enter your current password to confirm.
              </p>

              <div>
                <label className="text-xs font-bold text-gray-700 uppercase tracking-wider block mb-1.5">
                  Current Password *
                </label>
                <input
                  type="password"
                  required
                  value={accountForm.currentPassword}
                  onChange={(e) => setAccountForm((p) => ({ ...p, currentPassword: e.target.value }))}
                  placeholder="Enter current password"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-gray-50 border border-gray-200 text-sm focus:outline-none focus:border-[#70B83A] focus:bg-white"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-gray-700 uppercase tracking-wider block mb-1.5">
                  Username
                </label>
                <input
                  type="text"
                  value={accountForm.newUsername}
                  onChange={(e) => setAccountForm((p) => ({ ...p, newUsername: e.target.value }))}
                  placeholder="Enter new username"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-gray-50 border border-gray-200 text-sm font-mono focus:outline-none focus:border-[#70B83A] focus:bg-white"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-gray-700 uppercase tracking-wider block mb-1.5">
                  New Password (Optional)
                </label>
                <input
                  type="password"
                  minLength={6}
                  value={accountForm.newPassword}
                  onChange={(e) => setAccountForm((p) => ({ ...p, newPassword: e.target.value }))}
                  placeholder="Leave blank to keep current password"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-gray-50 border border-gray-200 text-sm focus:outline-none focus:border-[#70B83A] focus:bg-white"
                />
              </div>

              {accountForm.newPassword && (
                <div>
                  <label className="text-xs font-bold text-gray-700 uppercase tracking-wider block mb-1.5">
                    Confirm New Password
                  </label>
                  <input
                    type="password"
                    required
                    value={accountForm.confirmPassword}
                    onChange={(e) => setAccountForm((p) => ({ ...p, confirmPassword: e.target.value }))}
                    placeholder="Re-enter new password"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-gray-50 border border-gray-200 text-sm focus:outline-none focus:border-[#70B83A] focus:bg-white"
                  />
                </div>
              )}

              {accountFeedback && (
                <div
                  className={`p-3 rounded-xl text-xs border ${
                    accountFeedback.type === 'success'
                      ? 'bg-[#F0FDF4] border-[#DCFCE7] text-[#2E7D32]'
                      : 'bg-red-50 border-red-200 text-red-700'
                  }`}
                >
                  {accountFeedback.text}
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setAccountModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-gray-200 text-xs font-semibold text-gray-600 hover:bg-gray-50 cursor-pointer"
                >
                  Close
                </button>
                <button
                  type="submit"
                  disabled={accountSubmitting}
                  className="px-5 py-2 rounded-xl bg-[#70B83A] hover:bg-[#5E942D] text-white text-xs font-semibold transition-colors disabled:opacity-60 cursor-pointer"
                >
                  {accountSubmitting ? 'Saving…' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Employee Modal (Master Admin Only) */}
      {editingEmp && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full shadow-2xl overflow-hidden">
            <div className="bg-[#F8FAF8] border-b border-gray-200 px-6 py-4 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <Pencil size={15} className="text-[#70B83A]" />
                <span className="text-sm font-bold text-[#141C16]">
                  Edit Employee: {editingEmp.fullName}
                </span>
              </div>
              <button
                onClick={() => setEditingEmp(null)}
                className="p-1.5 rounded-lg text-gray-400 hover:text-gray-700 hover:bg-gray-100 cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleUpdateEmployee} className="p-6 grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="text-xs font-bold text-gray-700 uppercase tracking-wider block mb-1.5">
                  Full Name *
                </label>
                <input
                  type="text"
                  required
                  value={editEmpForm.fullName}
                  onChange={(e) => setEditEmpForm((p) => ({ ...p, fullName: e.target.value }))}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-gray-50 border border-gray-200 text-sm focus:outline-none focus:border-[#70B83A] focus:bg-white"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-gray-700 uppercase tracking-wider block mb-1.5">
                  Username *
                </label>
                <input
                  type="text"
                  required
                  value={editEmpForm.username}
                  onChange={(e) => setEditEmpForm((p) => ({ ...p, username: e.target.value }))}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-gray-50 border border-gray-200 text-sm font-mono focus:outline-none focus:border-[#70B83A] focus:bg-white"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="text-xs font-bold text-gray-700 uppercase tracking-wider block mb-1.5">
                  Reset Password (Optional)
                </label>
                <input
                  type="password"
                  minLength={6}
                  value={editEmpForm.password}
                  onChange={(e) => setEditEmpForm((p) => ({ ...p, password: e.target.value }))}
                  placeholder="Leave blank to keep existing password"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-gray-50 border border-gray-200 text-sm focus:outline-none focus:border-[#70B83A] focus:bg-white"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-gray-700 uppercase tracking-wider block mb-1.5">
                  Role / Title
                </label>
                <input
                  type="text"
                  value={editEmpForm.roleTitle}
                  onChange={(e) => setEditEmpForm((p) => ({ ...p, roleTitle: e.target.value }))}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-gray-50 border border-gray-200 text-sm focus:outline-none focus:border-[#70B83A] focus:bg-white"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-gray-700 uppercase tracking-wider block mb-1.5">
                  Department
                </label>
                <input
                  type="text"
                  value={editEmpForm.department}
                  onChange={(e) => setEditEmpForm((p) => ({ ...p, department: e.target.value }))}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-gray-50 border border-gray-200 text-sm focus:outline-none focus:border-[#70B83A] focus:bg-white"
                />
              </div>

              {editEmpFeedback && (
                <div className="sm:col-span-2 p-3 rounded-xl text-xs bg-red-50 border border-red-200 text-red-700">
                  {editEmpFeedback.text}
                </div>
              )}

              <div className="sm:col-span-2 flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingEmp(null)}
                  className="px-4 py-2 rounded-xl border border-gray-200 text-xs font-semibold text-gray-600 hover:bg-gray-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={editEmpSubmitting}
                  className="px-5 py-2 rounded-xl bg-[#70B83A] hover:bg-[#5E942D] text-white text-xs font-semibold transition-colors disabled:opacity-60 cursor-pointer"
                >
                  {editEmpSubmitting ? 'Updating…' : 'Update Employee'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Isolated Admin Footer */}
      <footer className="bg-white border-t border-gray-200/90 py-4 px-6 md:px-10 text-center text-xs text-gray-400 mt-auto">
        Impact Energies CMS &bull; News &amp; Media Administration Panel
      </footer>
    </div>
  );
}
