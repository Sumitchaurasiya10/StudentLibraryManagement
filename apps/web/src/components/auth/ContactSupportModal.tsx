'use client';

import React, { useState } from 'react';
import { HelpCircle, Mail, PhoneCall, X, ShieldCheck } from 'lucide-react';
import { BRAND } from '../../config/brand';

export interface ContactSupportProps {
  audience: 'student' | 'management';
}

export function ContactSupportTrigger({ audience }: ContactSupportProps) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <div className="flex items-center justify-between text-xs text-[#526A6D] dark:text-[#9BC3C7]">
        <span>
          {audience === 'student' ? 'Need help with your study pass?' : 'Trouble signing in to your branch?'}
        </span>
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="inline-flex items-center gap-1 font-bold text-[#168B89] dark:text-[#55D0C6] hover:text-[#124F52] dark:hover:text-[#86EAE2] transition-colors cursor-pointer"
        >
          <HelpCircle className="w-3.5 h-3.5" />
          <span>Contact Support</span>
        </button>
      </div>

      {open && (
        <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="support-dialog-title"
            className="w-full max-w-sm bg-white dark:bg-[#162C33] border border-[#DCEBE6] dark:border-[#315057] rounded-3xl p-6 shadow-2xl text-[#172D35] dark:text-[#EDF7F5] space-y-4"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-[#E7F5F1] dark:bg-[#168B89]/25 flex items-center justify-center text-[#168B89] dark:text-[#55D0C6]">
                  <ShieldCheck className="w-4.5 h-4.5" />
                </div>
                <div>
                  <h3 id="support-dialog-title" className="font-extrabold text-sm">
                    {BRAND.name} Support Desk
                  </h3>
                  <p className="text-[11px] text-[#526A6D] dark:text-[#B4CAC7]">
                    {audience === 'student' ? 'Student Account Assistance' : 'Study Centre Operations Help'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close support dialog"
                className="p-1.5 rounded-lg text-[#526A6D] hover:bg-[#E7F5F1] dark:hover:bg-white/10 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2.5 text-xs">
              <p className="text-[#526A6D] dark:text-[#B4CAC7] leading-relaxed">
                {audience === 'student'
                  ? 'If your Student ID or password is not active, please contact your branch front desk or message StudyNest support below.'
                  : 'For tenant access, branch admin permissions, or login troubleshooting, contact StudyNest Operations Support.'}
              </p>

              <div className="p-3 rounded-xl bg-[#F2F9F6] dark:bg-[#101F25] border border-[#DCEBE6] dark:border-[#315057] space-y-2">
                <a
                  href={`mailto:support@${BRAND.supportDomain}?subject=StudyNest%20Login%20Support`}
                  className="flex items-center gap-2 font-bold text-[#168B89] dark:text-[#55D0C6] hover:underline"
                >
                  <Mail className="w-3.5 h-3.5 shrink-0" />
                  <span>support@{BRAND.supportDomain}</span>
                </a>
                <div className="flex items-center gap-2 text-[#526A6D] dark:text-[#B4CAC7] font-medium">
                  <PhoneCall className="w-3.5 h-3.5 text-[#168B89] dark:text-[#55D0C6] shrink-0" />
                  <span>Branch Desk Hours: 8:00 AM – 9:00 PM</span>
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setOpen(false)}
              className="w-full py-2.5 rounded-xl bg-[#124F52] hover:bg-[#168B89] text-white font-bold text-xs transition-colors cursor-pointer"
            >
              Got it
            </button>
          </div>
        </div>
      )}
    </>
  );
}
