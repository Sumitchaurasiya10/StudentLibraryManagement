'use client';

import React, { useState, useEffect } from 'react';
import { useAuth } from '../../providers';
import { apiClient } from '../../../lib/api-client';
import {
  User,
  Mail,
  Phone,
  Building,
  ShieldCheck,
  KeyRound,
  AlertCircle,
  CheckCircle2,
  Save,
  Info,
  Eye,
  EyeOff,
  Coins,
  Printer
} from 'lucide-react';

export default function ProfilePage() {
  const { user, refreshUserSession } = useAuth();
  
  // Profile details state (fetched from backend)
  const [profile, setProfile] = useState<{
    name: string;
    email: string;
    mobile: string;
    roleName: string;
    branchName: string | null;
  } | null>(null);

  // Form states
  const [name, setName] = useState('');
  const [mobile, setMobile] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  // UI States
  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState(false);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [payslips, setPayslips] = useState<any[]>([]);

  useEffect(() => {
    fetchProfile();
    if (user && user.role !== 'Student') {
      fetchSelfPayslips();
    }
  }, [user]);

  const fetchSelfPayslips = async () => {
    try {
      const res = await apiClient.get('/admin/payroll/payslips');
      if (res.data.success) {
        setPayslips(res.data.payslips || []);
      }
    } catch (err) {
      console.error('Failed to fetch self payslips:', err);
    }
  };

  const fetchProfile = async () => {
    try {
      setLoading(true);
      setErrorMsg(null);
      const res = await apiClient.get('/auth/profile');
      if (res.data.success) {
        const data = res.data.profile;
        setProfile(data);
        setName(data.name);
        setMobile(data.mobile || '');
      }
    } catch (err: any) {
      setErrorMsg(err.response?.data?.message || 'Failed to fetch profile settings from API.');
    } finally {
      setLoading(false);
    }
  };

  const handleUpdateProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    // Validate passwords if user wants to change it
    if (password) {
      if (password.length < 6) {
        setErrorMsg('Password must be at least 6 characters long.');
        return;
      }
      if (password !== confirmPassword) {
        setErrorMsg('New password and confirm password do not match.');
        return;
      }
    }

    try {
      setUpdating(true);
      const payload: any = { name, mobile };
      if (password) {
        payload.password = password;
      }

      const res = await apiClient.put('/auth/profile', payload);
      
      if (res.data.success) {
        setSuccessMsg('Your profile details have been updated successfully.');
        setPassword('');
        setConfirmPassword('');
        
        // Refresh local user context
        if (refreshUserSession) {
          await refreshUserSession();
        }
        
        // Refresh component state
        await fetchProfile();
      }
    } catch (err: any) {
      setErrorMsg(err.response?.data?.message || 'Failed to update profile details.');
    } finally {
      setUpdating(false);
    }
  };

  if (loading) {
    return (
      <div className="py-12 text-center text-slate-400 text-xs flex flex-col items-center justify-center gap-3">
        <div className="w-6 h-6 border-2 border-primary border-t-transparent rounded-full animate-spin"></div>
        <span>Retrieving profile credentials...</span>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div>
        <h3 className="text-lg font-bold text-white">My Profile Settings</h3>
        <p className="text-xs text-slate-400">View your scopes and update personal profile identity values</p>
      </div>

      {/* Success / Error Alerts */}
      {(errorMsg || successMsg) && (
        <div className="space-y-2 max-w-4xl">
          {errorMsg && (
            <div className="p-4 rounded-xl bg-red-950/40 border border-red-500/20 text-red-200 text-sm flex items-center gap-3 animate-fadeIn">
              <AlertCircle className="w-5 h-5 text-red-400 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}
          {successMsg && (
            <div className="p-4 rounded-xl bg-emerald-950/40 border border-emerald-500/20 text-emerald-200 text-sm flex items-center gap-3 animate-fadeIn">
              <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
              <span>{successMsg}</span>
            </div>
          )}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 max-w-4xl">
        {/* Left Column: Info Specifications card */}
        <div className="lg:col-span-1 space-y-6">
          <div className="p-6 rounded-3xl bg-slate-900/40 border border-white/5 shadow-xl backdrop-blur-md flex flex-col items-center text-center space-y-4">
            <div className="w-20 h-20 rounded-full bg-gradient-to-tr from-primary to-accent-pink flex items-center justify-center text-white text-3xl font-extrabold shadow-[0_0_20px_rgba(168,85,247,0.35)] border border-white/10">
              {profile?.name.charAt(0).toUpperCase()}
            </div>
            
            <div>
              <h4 className="font-bold text-white text-lg">{profile?.name}</h4>
              <p className="text-xs font-semibold uppercase tracking-wider text-primary mt-1 font-mono">{profile?.roleName}</p>
            </div>

            <div className="w-full pt-4 border-t border-white/5 space-y-3.5 text-left text-xs text-slate-300">
              <div className="flex items-center gap-2.5">
                <Mail className="w-4 h-4 text-slate-500 shrink-0" />
                <span className="truncate" title={profile?.email}>{profile?.email}</span>
              </div>
              <div className="flex items-center gap-2.5">
                <Phone className="w-4 h-4 text-slate-500 shrink-0" />
                <span>{profile?.mobile || 'No mobile added'}</span>
              </div>
              <div className="flex items-center gap-2.5">
                <Building className="w-4 h-4 text-slate-500 shrink-0" />
                <span className="truncate">{profile?.branchName || 'Global / Super Admin'}</span>
              </div>
            </div>
          </div>

          {/* Scoping Information box */}
          <div className="p-5 rounded-2xl bg-white/3 border border-white/5 text-xs text-slate-400 space-y-2">
            <h5 className="font-bold text-white flex items-center gap-1.5 uppercase tracking-wider text-[10px]">
              <Info className="w-3.5 h-3.5 text-primary" /> RBAC & Scoping Info
            </h5>
            <p className="leading-relaxed">
              Your account is assigned the <strong className="text-slate-200">{profile?.roleName}</strong> role. 
              {profile?.branchName ? (
                <span> You are restricted to viewing and managing resources under the <strong className="text-slate-200">{profile?.branchName}</strong> branch scope only.</span>
              ) : (
                <span> You have global scope permissions across all branches.</span>
              )}
            </p>
          </div>
        </div>

        {/* Right Column: Update Settings form */}
        <div className="lg:col-span-2">
          <div className="p-6 rounded-3xl bg-slate-900/40 border border-white/5 shadow-xl backdrop-blur-md">
            <h4 className="text-sm font-bold text-white uppercase tracking-wider mb-6 pb-3 border-b border-white/5 flex items-center gap-2">
              <User className="w-4 h-4 text-primary" /> Edit Profile Details
            </h4>

            <form onSubmit={handleUpdateProfile} className="space-y-5">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Full Display Name</label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full bg-slate-950 border border-white/5 rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-primary/50 transition-colors"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Contact Number</label>
                  <input
                    type="text"
                    value={mobile}
                    onChange={(e) => setMobile(e.target.value)}
                    placeholder="+919898989898"
                    className="w-full bg-slate-950 border border-white/5 rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-primary/50 transition-colors"
                  />
                </div>
              </div>

              <div className="pt-4 border-t border-white/5 space-y-5">
                <h5 className="text-[10px] font-bold text-primary uppercase tracking-wider flex items-center gap-1.5">
                  <KeyRound className="w-3.5 h-3.5" /> Security Credentials Change
                </h5>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">New Password</label>
                    <div className="relative">
                      <input
                        type={showPassword ? "text" : "password"}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Leave blank to keep current"
                        className="w-full bg-slate-950 border border-white/5 rounded-xl pl-3.5 pr-10 py-2.5 text-xs text-white focus:outline-none focus:border-primary/50 transition-colors font-mono"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white transition-colors cursor-pointer"
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Confirm New Password</label>
                    <div className="relative">
                      <input
                        type={showConfirmPassword ? "text" : "password"}
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        placeholder="Confirm new password"
                        className="w-full bg-slate-950 border border-white/5 rounded-xl pl-3.5 pr-10 py-2.5 text-xs text-white focus:outline-none focus:border-primary/50 transition-colors font-mono"
                      />
                      <button
                        type="button"
                        onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white transition-colors cursor-pointer"
                      >
                        {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              <div className="pt-4 border-t border-white/5 flex justify-end">
                <button
                  type="submit"
                  disabled={updating}
                  className="px-5 py-3 bg-gradient-to-r from-primary to-accent-pink text-white text-xs font-semibold rounded-xl hover:opacity-95 shadow-[0_4px_12px_rgba(168,85,247,0.2)] flex items-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  <Save className="w-4 h-4" />
                  <span>{updating ? 'Saving Profile...' : 'Save Settings'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      </div>

      {/* Payslips Section (Visible to Employees, Branch Admins, and Super Admins) */}
      {user && user.role !== 'Student' && payslips.length > 0 && (
        <div className="max-w-4xl p-6 rounded-3xl bg-slate-900/40 border border-white/5 shadow-xl backdrop-blur-md space-y-6">
          <h4 className="text-sm font-bold text-white uppercase tracking-wider pb-3 border-b border-white/5 flex items-center gap-2">
            <Coins className="w-4 h-4 text-primary" /> My Payouts & Payslips History
          </h4>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[700px]">
              <thead>
                <tr className="border-b border-white/5 text-[10px] uppercase font-bold tracking-widest text-slate-400">
                  <th className="pb-3">Month</th>
                  <th className="pb-3">Base Salary</th>
                  <th className="pb-3">Allowances & Bonus</th>
                  <th className="pb-3">Deductions (Leaves/Advances)</th>
                  <th className="pb-3">Net Take-Home</th>
                  <th className="pb-3">Status</th>
                  <th className="pb-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5 text-xs text-slate-300 font-medium">
                {payslips.map((p) => {
                  const totalDeds = Number(p.deductions) + Number(p.leave_deduction) + Number(p.advance_deduction);
                  return (
                    <tr key={p.id} className="hover:bg-white/2 transition-colors">
                      <td className="py-3.5 font-bold text-white">{p.month_year}</td>
                      <td className="py-3.5 font-mono">₹{Number(p.base_salary).toLocaleString('en-IN')}</td>
                      <td className="py-3.5 font-mono text-emerald-400">+₹{(Number(p.allowances) + Number(p.bonus)).toLocaleString('en-IN')}</td>
                      <td className="py-3.5 font-mono text-red-400">-₹{totalDeds.toLocaleString('en-IN')}</td>
                      <td className="py-3.5 font-mono font-bold text-emerald-400 text-sm">₹{Number(p.net_salary).toLocaleString('en-IN')}</td>
                      <td className="py-3.5">
                        <span className={`px-2.5 py-0.5 rounded-full text-[9px] font-bold uppercase border ${
                          p.status === 'paid'
                            ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
                            : p.status === 'approved'
                            ? 'bg-blue-500/10 text-blue-400 border-blue-500/20'
                            : p.status === 'pending'
                            ? 'bg-amber-500/10 text-amber-400 border-amber-500/20'
                            : 'bg-red-500/10 text-red-400 border-red-500/20'
                        }`}>
                          {p.status}
                        </span>
                      </td>
                      <td className="py-3.5 text-right">
                        <a
                          href={`/admin/payroll/payslip/${p.id}`}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/5 border border-white/10 text-slate-300 hover:text-white hover:border-primary transition-all cursor-pointer"
                        >
                          <Printer className="w-3.5 h-3.5" />
                          <span>View / Print</span>
                        </a>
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
  );
}

