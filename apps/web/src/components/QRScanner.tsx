'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Html5Qrcode } from 'html5-qrcode';
import { StopCircle, Camera } from 'lucide-react';

export interface QRScannerProps {
  active: boolean;
  scannerId?: string;
  onScanSuccess: (decodedText: string) => void;
  onScanError?: (errorMessage: string) => void;
  onClose: () => void;
  onStartClick: () => void;
}

export default function QRScanner({
  active,
  scannerId = 'qr-reader-container',
  onScanSuccess,
  onScanError,
  onClose,
  onStartClick,
}: QRScannerProps) {
  const hasScannedRef = useRef(false);
  const qrScannerRef = useRef<Html5Qrcode | null>(null);
  const [isScanning, setIsScanning] = useState(false);

  useEffect(() => {
    const html5QrCode = new Html5Qrcode(scannerId);
    qrScannerRef.current = html5QrCode;

    return () => {
      if (html5QrCode.isScanning) {
        html5QrCode.stop().catch((err: any) => console.error('Cleanup stop error:', err));
      }
    };
  }, [scannerId]);

  useEffect(() => {
    const scanner = qrScannerRef.current;
    if (!scanner) return;

    if (active) {
      hasScannedRef.current = false;
      setIsScanning(true);

      // Clear container to be safe
      const container = document.getElementById(scannerId);
      if (container) {
        container.innerHTML = '';
      }

      scanner
        .start(
          { facingMode: 'environment' },
          {
            fps: 10,
            qrbox: (width: number, height: number) => {
              const size = Math.min(width, height) * 0.8;
              return { width: Math.max(160, size), height: Math.max(160, size) };
            },
            videoConstraints: {
              width: { ideal: 1280 },
              height: { ideal: 720 }
            }
          },
          (decodedText: string) => {
            if (hasScannedRef.current) return;
            hasScannedRef.current = true;
            onScanSuccess(decodedText);
          },
          (errorMessage: string) => {
            if (onScanError) onScanError(errorMessage);
          }
        )
        .catch((err: any) => {
          console.error('Error starting scanner camera:', err);
          setIsScanning(false);
        });
    } else {
      if (scanner.isScanning) {
        scanner
          .stop()
          .then(() => {
            setIsScanning(false);
          })
          .catch((err: any) => {
            console.error('Error stopping scanner:', err);
          });
      } else {
        setIsScanning(false);
      }
    }
  }, [active, scannerId]);

  return (
    <div className="w-full flex flex-col items-center gap-3">
      <style>{`
        #${scannerId} video {
          width: 100% !important;
          height: auto !important;
          max-height: 280px !important;
          object-fit: cover !important;
        }
      `}</style>
      
      {/* Always keep in DOM to prevent removeChild exceptions, hide when inactive */}
      <div 
        id={scannerId} 
        style={{ display: active ? 'block' : 'none' }}
        className="w-full max-w-[280px] overflow-hidden rounded-xl bg-slate-900 border border-white/5" 
      />

      {active ? (
        <button
          type="button"
          onClick={onClose}
          className="flex items-center gap-1.5 text-[10px] font-semibold px-3 py-1.5 rounded-lg border border-red-500/30 text-red-400 hover:bg-red-500/10 cursor-pointer transition"
        >
          <StopCircle className="w-3.5 h-3.5" />
          <span>Stop Camera</span>
        </button>
      ) : (
        <button
          type="button"
          onClick={onStartClick}
          className="flex flex-col items-center gap-2 p-4 text-slate-400 hover:text-white transition cursor-pointer"
        >
          <Camera className="w-8 h-8 text-primary" />
          <span className="text-[10px] font-bold uppercase tracking-wider">Start WebCam Scan</span>
        </button>
      )}
    </div>
  );
}
