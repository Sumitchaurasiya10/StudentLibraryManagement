'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

export default function StudentReceiptsRedirect() {
  const router = useRouter();

  useEffect(() => {
    router.replace('/student/payments?tab=receipts');
  }, [router]);

  return (
    <div className="p-12 text-center text-xs text-[#526A6D] dark:text-[#B4CAC7] flex items-center justify-center">
      Redirecting to Receipts & Payment History...
    </div>
  );
}
