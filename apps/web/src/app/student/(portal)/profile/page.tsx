'use client';

import React, { useState } from 'react';
import { useStudentPortal } from '../StudentPortalContext';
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
  Lock,
  MapPin,
  Eye,
  EyeOff,
  Armchair,
  Clock
} from 'lucide-react';

export default function StudentProfilePage() {
  const {
    student,
    profileSuccess,
    profileError,
    profileForm,
    setProfileForm,
    handleUpdateProfileSubmit
  } = useStudentPortal();

  const [showOldPassword, setShowOldPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);

  return (
    <div className="space-y-8 animate-fade-in">
      <div>
        <h3 className="text-lg font-bold text-white">My Profile Settings</h3>
        <p className="text-xs text-slate-400">View your registration details and update your personal contact info</p>
      </div>

      {/* Success / Error Alerts */}
      {(profileError || profileSuccess) && (
        <div className="space-y-2 max-w-4xl">
          {profileError && (
            <div className="p-4 rounded-xl bg-red-950/40 border border-red-500/20 text-red-200 text-sm flex items-center gap-3">
              <AlertCircle className="w-5 h-5 text-red-400 shrink-0" />
              <span>{profileError}</span>
            </div>
          )}
          {profileSuccess && (
            <div className="p-4 rounded-xl bg-emerald-950/40 border border-emerald-500/20 text-emerald-200 text-sm flex items-center gap-3">
              <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
              <span>{profileSuccess}</span>
            </div>
          )}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 max-w-4xl">
        {/* Left Column: Info card */}
        <div className="lg:col-span-1 space-y-6">
          <div className="p-6 rounded-3xl bg-slate-900/40 border border-white/5 shadow-xl backdrop-blur-md flex flex-col items-center text-center space-y-4">
            <div className="w-20 h-20 rounded-full bg-gradient-to-tr from-primary to-accent-pink flex items-center justify-center text-white text-3xl font-extrabold shadow-[0_0_20px_rgba(168,85,247,0.35)] border border-white/10">
              {student?.name?.charAt(0).toUpperCase() || 'S'}
            </div>
            
            <div>
              <h4 className="font-bold text-white text-lg">{student?.name}</h4>
              <p className="text-xs font-semibold uppercase tracking-wider text-primary mt-1 font-mono">{student?.student_id_card}</p>
            </div>

            <div className="w-full pt-4 border-t border-white/5 space-y-3.5 text-left text-xs text-slate-300">
              <div className="flex items-center gap-2.5">
                <Mail className="w-4 h-4 text-slate-500 shrink-0" />
                <span className="truncate" title={student?.email}>{student?.email}</span>
              </div>
              <div className="flex items-center gap-2.5">
                <Phone className="w-4 h-4 text-slate-500 shrink-0" />
                <span>{student?.mobile || 'No mobile added'}</span>
              </div>
              <div className="flex items-center gap-2.5">
                <Building className="w-4 h-4 text-slate-500 shrink-0" />
                <span className="truncate">{student?.branch_name || 'Assigned Branch'}</span>
              </div>
              <div className="flex items-center gap-2.5">
                <Armchair className="w-4 h-4 text-slate-500 shrink-0" />
                <span>Seat: {student?.seat_number || 'No seat assigned'}</span>
              </div>
              <div className="flex items-center gap-2.5">
                <Clock className="w-4 h-4 text-slate-500 shrink-0" />
                <span>Shift: {student?.shift_name || 'No shift assigned'}</span>
              </div>
            </div>
          </div>

          {/* Sub-card: Address & Emergency info */}
          <div className="p-5 rounded-3xl bg-slate-900/40 border border-white/5 shadow-md backdrop-blur-md space-y-4">
            <h5 className="text-[10px] font-bold text-white uppercase tracking-wider flex items-center gap-1.5">
              <Info className="w-3.5 h-3.5 text-primary" /> Additional Details
            </h5>
            <div className="space-y-3 text-xs text-slate-350">
              <div className="space-y-1">
                <span className="text-[9px] font-bold text-slate-500 uppercase block">Emergency Contact</span>
                <span className="text-white font-medium">{student?.emergency_contact || 'None registered'}</span>
              </div>
              <div className="space-y-1">
                <span className="text-[9px] font-bold text-slate-500 uppercase block">Home Address</span>
                <span className="text-white font-medium flex items-start gap-1">
                  <MapPin className="w-3.5 h-3.5 text-slate-500 shrink-0 mt-0.5" />
                  <span>{student?.address || 'No address registered'}</span>
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Right Column: Update Form */}
        <div className="lg:col-span-2">
          <div className="p-6 rounded-3xl bg-slate-900/40 border border-white/5 shadow-xl backdrop-blur-md">
            <h4 className="text-sm font-bold text-white uppercase tracking-wider mb-6 pb-3 border-b border-white/5 flex items-center gap-2">
              <User className="w-4 h-4 text-primary" /> Edit Contact Details
            </h4>

            <form onSubmit={handleUpdateProfileSubmit} className="space-y-5">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Mobile Number</label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-500">
                      <Phone className="w-4 h-4" />
                    </div>
                    <input
                      type="text"
                      required
                      value={profileForm.mobile}
                      onChange={(e) => setProfileForm((prev: any) => ({ ...prev, mobile: e.target.value }))}
                      className="w-full bg-slate-950 border border-white/5 rounded-xl pl-9 pr-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-primary/50 transition-colors"
                    />
                  </div>
                </div>
                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Email Address</label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-500">
                      <Mail className="w-4 h-4" />
                    </div>
                    <input
                      type="email"
                      required
                      value={profileForm.email}
                      onChange={(e) => setProfileForm((prev: any) => ({ ...prev, email: e.target.value }))}
                      className="w-full bg-slate-950 border border-white/5 rounded-xl pl-9 pr-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-primary/50 transition-colors"
                    />
                  </div>
                </div>
              </div>

              <div className="pt-4 border-t border-white/5 space-y-5">
                <h5 className="text-[10px] font-bold text-primary uppercase tracking-wider flex items-center gap-1.5">
                  <KeyRound className="w-3.5 h-3.5" /> Security Credentials Change
                </h5>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Current Password</label>
                    <div className="relative">
                      <input
                        type={showOldPassword ? "text" : "password"}
                        value={profileForm.oldPassword}
                        onChange={(e) => setProfileForm((prev: any) => ({ ...prev, oldPassword: e.target.value }))}
                        placeholder="Required for password changes"
                        className="w-full bg-slate-950 border border-white/5 rounded-xl pl-3.5 pr-10 py-2.5 text-xs text-white focus:outline-none focus:border-primary/50 transition-colors font-mono"
                      />
                      <button
                        type="button"
                        onClick={() => setShowOldPassword(!showOldPassword)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white transition-colors cursor-pointer"
                      >
                        {showOldPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">New Password</label>
                    <div className="relative">
                      <input
                        type={showNewPassword ? "text" : "password"}
                        value={profileForm.newPassword}
                        onChange={(e) => setProfileForm((prev: any) => ({ ...prev, newPassword: e.target.value }))}
                        placeholder="Leave blank to keep current"
                        className="w-full bg-slate-950 border border-white/5 rounded-xl pl-3.5 pr-10 py-2.5 text-xs text-white focus:outline-none focus:border-primary/50 transition-colors font-mono"
                      />
                      <button
                        type="button"
                        onClick={() => setShowNewPassword(!showNewPassword)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white transition-colors cursor-pointer"
                      >
                        {showNewPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              <div className="pt-4 border-t border-white/5 flex justify-end">
                <button
                  type="submit"
                  className="px-5 py-3 bg-gradient-to-r from-primary to-accent-pink text-white text-xs font-semibold rounded-xl hover:opacity-95 shadow-[0_4px_12px_rgba(168,85,247,0.2)] flex items-center gap-2 cursor-pointer"
                >
                  <Save className="w-4 h-4" />
                  <span>Update Profile</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
