'use client';

import React, { useEffect } from 'react';
import {
  Printer,
  Download
} from 'lucide-react';
import { useStudentPortal } from '../StudentPortalContext';

export default function StudentCardPage() {
  const {
    student,
    qrCardData,
    fetchQRCard
  } = useStudentPortal();

  useEffect(() => {
    fetchQRCard();
    const interval = setInterval(fetchQRCard, 30000);
    return () => clearInterval(interval);
  }, []);

  const qrData = qrCardData?.qrData || `STUDENT:${student?.id}:${student?.student_id_card}`;
  const qrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=150x150&data=${encodeURIComponent(qrData)}`;

  const handlePrintCard = () => {
    const printWindow = window.open('', '_blank');
    if (!printWindow) return;
    const qrDataToPrint = `STUDENT:${student?.id}:${student?.student_id_card}`;
    const qrUrlToPrint = `https://api.qrserver.com/v1/create-qr-code/?size=150x150&data=${encodeURIComponent(qrDataToPrint)}`;

    printWindow.document.write(`
      <html>
        <head>
          <title>Digital Membership Card</title>
          <style>
            body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; display: flex; justify-content: center; align-items: center; height: 100vh; margin: 0; background: #f3f4f6; }
            .card { border: 1px solid #e5e7eb; border-radius: 16px; width: 300px; background: #ffffff; overflow: hidden; box-shadow: 0 10px 25px rgba(0,0,0,0.08); display: flex; flex-direction: column; }
            .card-header { background: linear-gradient(135deg, #6366f1 0%, #a855f7 100%); padding: 15px; text-align: center; color: #ffffff; border-bottom: 1px solid #f3f4f6; }
            .card-header .pass-type { font-size: 9px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.1em; opacity: 0.8; }
            .card-header .branch { font-size: 14px; font-weight: 800; margin-top: 2px; }
            .card-body { padding: 20px; text-align: center; display: flex; flex-direction: column; align-items: center; }
            .avatar { width: 80px; height: 80px; border-radius: 50%; object-fit: cover; border: 3px solid #f3f4f6; margin-bottom: 10px; box-shadow: 0 4px 6px rgba(0,0,0,0.05); }
            .name { font-size: 16px; font-weight: 800; margin-bottom: 2px; color: #111827; }
            .id { font-family: monospace; font-size: 12px; color: #6b7280; margin-bottom: 15px; font-weight: bold; }
            .details-grid { width: 100%; border-top: 1px solid #f3f4f6; padding-top: 12px; display: grid; grid-template-cols: 1fr 1fr; gap: 8px; text-align: left; margin-bottom: 15px; }
            .detail-item { font-size: 11px; }
            .detail-label { font-size: 8px; font-weight: 800; text-transform: uppercase; color: #9ca3af; margin-bottom: 2px; }
            .detail-value { font-weight: 700; color: #374151; }
            .detail-value.status { color: #10b981; }
            .detail-value.seat { color: #d97706; font-family: monospace; }
            .qr-img { width: 110px; height: 110px; margin-top: 5px; }
          </style>
        </head>
        <body>
          <div class="card">
            <div class="card-header">
              <div class="pass-type">Membership Pass</div>
              <div class="branch">${student?.branch_name || 'LibrarySaaS'}</div>
            </div>
            <div class="card-body">
              <img class="avatar" src="${student?.photo_url || 'https://api.dicebear.com/7.x/adventurer/svg?seed=' + encodeURIComponent(student?.name || 'Rahul')}" alt="Student Photo"/>
              <div class="name">${student?.name}</div>
              <div class="id">ID: ${student?.student_id_card}</div>
              <div class="details-grid">
                <div class="detail-item">
                  <div class="detail-label">Status</div>
                  <div class="detail-value status">${student?.status?.toUpperCase()}</div>
                </div>
                <div class="detail-item">
                  <div class="detail-label">Seat No</div>
                  <div class="detail-value seat">${student?.seat_number || 'N/A'}</div>
                </div>
                <div class="detail-item" style="grid-column: span 2;">
                  <div class="detail-label">Shift</div>
                  <div class="detail-value" style="color: #111827;">${student?.shift_name || 'N/A'}</div>
                </div>
              </div>
              <img class="qr-img" src="${qrUrlToPrint}" alt="QR Entry Gate Check-in"/>
            </div>
          </div>
          <script>window.print();</script>
        </body>
      </html>
    `);
    printWindow.document.close();
  };

  return (
    <div className="p-6 rounded-3xl bg-slate-900/40 border border-slate-200 dark:border-white/5 shadow-xl space-y-6">
      <div>
        <h3 className="text-base font-bold text-slate-200">Your Entry Pass</h3>
        <p className="text-xs text-slate-400">Scan at kiosk or gate entry scanners for check-in validation</p>
      </div>

      <div className="flex flex-col md:flex-row items-center gap-8 p-6 bg-slate-900/40 border border-slate-200 dark:bg-slate-950/60 dark:border-white/5 rounded-3xl w-fit mx-auto shadow-sm">
        <div className="w-72 rounded-3xl overflow-hidden border digital-card-container flex flex-col relative group transition-all duration-300 hover:scale-[1.01]">
          {/* Decorative card background accents */}
          <div className="absolute top-0 left-0 w-32 h-32 bg-primary/15 dark:bg-primary/25 rounded-full blur-[40px] pointer-events-none" />
          <div className="absolute bottom-0 right-0 w-32 h-32 bg-accent-pink/10 dark:bg-accent-pink/15 rounded-full blur-[40px] pointer-events-none" />

          {/* Card Header */}
          <div className="digital-card-header p-5 text-center relative overflow-hidden">
            <div className="absolute inset-0 bg-white/5 opacity-5 pointer-events-none" />
            <span className="text-[10px] font-black tracking-widest text-primary uppercase block">Membership Pass</span>
            <span className="font-extrabold text-sm text-slate-200 truncate block mt-1 tracking-tight">{student?.branch_name || 'Downtown Library'}</span>
          </div>

          {/* Card Body */}
          <div className="p-6 flex flex-col items-center gap-5 relative z-10">
            <div className="relative">
              {/* Gradient Ring Frame */}
              <div className="p-1 rounded-full bg-gradient-to-tr from-primary to-accent-pink shadow-[0_0_20px_rgba(168,85,247,0.3)] transition-transform duration-300 group-hover:scale-105">
                <img 
                  className="w-20 h-20 rounded-full object-cover digital-card-profile-img" 
                  src={student?.photo_url || `https://api.dicebear.com/7.x/adventurer/svg?seed=${encodeURIComponent(student?.name || 'Rahul')}`}
                  alt="Photo" 
                />
              </div>
              <span className="absolute bottom-1 right-1 w-4.5 h-4.5 rounded-full bg-emerald-500 digital-card-status-dot shadow-md animate-pulse" />
            </div>

            <div className="text-center">
              <h4 className="font-extrabold text-base text-slate-200 tracking-tight">{student?.name}</h4>
              <p className="text-[10px] text-slate-300 font-mono tracking-wider mt-0.5 uppercase bg-slate-850 px-2.5 py-0.5 rounded-full inline-block border border-slate-800">ID: {student?.student_id_card}</p>
            </div>

            {/* Info Rows */}
            <div className="w-full pt-4 border-t border-slate-800 grid grid-cols-2 gap-x-3 gap-y-3.5 text-xs text-slate-350 bg-transparent">
              <div className="bg-slate-850 p-2.5 rounded-xl border border-slate-800">
                <span className="block text-[8px] text-slate-400 uppercase font-black tracking-wider">Status</span>
                <span className="text-emerald-600 dark:text-emerald-400 font-extrabold block mt-0.5">{student?.status?.toUpperCase()}</span>
              </div>
              <div className="bg-slate-850 p-2.5 rounded-xl border border-slate-800">
                <span className="block text-[8px] text-slate-400 uppercase font-black tracking-wider">Seat No</span>
                <span className="text-amber-600 dark:text-amber-400 font-extrabold font-mono block mt-0.5">{student?.seat_number || 'N/A'}</span>
              </div>
              <div className="col-span-2 bg-slate-850 p-2.5 rounded-xl border border-slate-800 flex items-center justify-between">
                <div>
                  <span className="block text-[8px] text-slate-400 uppercase font-black tracking-wider">Shift Duration</span>
                  <span className="text-slate-200 font-extrabold block mt-0.5">{student?.shift_name || 'N/A'}</span>
                </div>
                <div className="w-2.5 h-2.5 rounded-full bg-primary/40 animate-pulse" />
              </div>
            </div>

            {/* QR Code Container */}
            <div className="mt-2 p-3 bg-white rounded-2xl w-36 h-36 flex flex-col items-center justify-center digital-card-qr-container transition-transform duration-300 group-hover:scale-[1.02]">
              <img src={qrUrl} alt="QR entry checker" className="w-28 h-28" />
              <span className="text-[7px] text-slate-450 font-extrabold tracking-widest mt-1 uppercase">Gate Access Pass</span>
            </div>
          </div>
        </div>

        <div className="space-y-4 max-w-xs text-left">
          <h4 className="font-bold text-slate-200 text-sm">Action Center</h4>
          <p className="text-xs text-slate-400">Print your digital pass or export to device storage.</p>
          
          <button
            onClick={handlePrintCard}
            className="w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-primary to-accent-pink hover:opacity-90 text-white font-bold text-xs flex items-center justify-center gap-2 cursor-pointer shadow-md"
          >
            <Printer className="w-4 h-4" />
            <span>Print Entry Card</span>
          </button>
          
          <a
            href={qrUrl}
            download="membership-card-qr.png"
            target="_blank"
            rel="noreferrer"
            className="w-full py-2.5 px-4 rounded-xl bg-slate-850 border border-slate-800 hover:bg-slate-800 hover:text-slate-200 text-slate-300 font-bold text-xs flex items-center justify-center gap-2 cursor-pointer transition-all"
          >
            <Download className="w-4 h-4" />
            <span>Download QR Code</span>
          </a>
        </div>
      </div>
    </div>
  );
}
