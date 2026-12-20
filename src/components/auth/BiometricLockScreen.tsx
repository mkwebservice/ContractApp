import React, { useState } from 'react';
import { Fingerprint, ShieldCheck, LogOut } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { verifyBiometricUnlock } from '../../lib/biometrics';

export const BiometricLockScreen: React.FC = () => {
  const { t, unlockApp, signOutUser } = useApp();
  const [error, setError] = useState('');
  const [verifying, setVerifying] = useState(false);

  const handleUnlock = async () => {
    setError('');
    setVerifying(true);
    try {
      const ok = await verifyBiometricUnlock();
      if (ok) {
        unlockApp();
      } else {
        setError(t.auth.biometricFailed);
      }
    } catch {
      setError(t.auth.biometricFailed);
    } finally {
      setVerifying(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-gradient-to-br from-slate-950 via-slate-900 to-indigo-950 text-white">
      <div className="w-full max-w-sm bg-slate-900/90 border border-slate-800 rounded-3xl p-8 text-center shadow-2xl">
        <div className="w-16 h-16 mx-auto rounded-2xl bg-brand-500/15 border border-brand-400/30 flex items-center justify-center text-brand-400 mb-5">
          <ShieldCheck className="w-8 h-8" />
        </div>
        <h2 className="text-xl font-bold">{t.auth.unlockTitle}</h2>
        <p className="text-sm text-slate-400 mt-1.5 mb-6">{t.auth.unlockSubtitle}</p>

        {error && (
          <p className="text-xs text-rose-400 bg-rose-950/60 border border-rose-800/60 rounded-xl p-3 mb-4">
            {error}
          </p>
        )}

        <button
          onClick={handleUnlock}
          disabled={verifying}
          className="btn-primary w-full py-3.5 text-base mb-3"
        >
          <Fingerprint className="w-5 h-5" />
          {t.auth.unlockWithBiometrics}
        </button>

        <button
          onClick={signOutUser}
          className="inline-flex items-center justify-center gap-1.5 text-xs text-slate-400 hover:text-slate-200 mt-2 transition-colors"
        >
          <LogOut className="w-3.5 h-3.5" />
          {t.auth.unlockFallback}
        </button>
      </div>
    </div>
  );
};
