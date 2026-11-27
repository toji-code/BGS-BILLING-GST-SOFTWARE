import React, { useState } from 'react';
import { Lock, Unlock, ShieldAlert } from 'lucide-react';
import { useAuthStore } from '../../store/auth.store';
import { Button } from '../ui/button';

export const LockScreenOverlay: React.FC = () => {
  const { isLocked, currentUser, unlockScreen } = useAuthStore();
  const [pin, setPin] = useState('');
  const [error, setError] = useState(false);
  const [isVerifying, setIsVerifying] = useState(false);

  if (!isLocked) return null;

  const handleUnlock = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setIsVerifying(true);
    setError(false);

    const success = await unlockScreen(pin);
    if (!success) {
      setError(true);
      setPin('');
    }
    setIsVerifying(false);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-background/95 backdrop-blur-xl animate-in fade-in-50 duration-200">
      <div className="w-full max-w-sm p-8 bg-card border border-border shadow-2xl rounded-3xl text-center space-y-6 animate-in zoom-in-95 duration-150">
        <div className="w-16 h-16 rounded-2xl bg-primary/10 text-primary flex items-center justify-center mx-auto shadow-inner">
          <Lock className="w-8 h-8" />
        </div>

        <div>
          <h2 className="text-xl font-bold tracking-tight text-foreground">Terminal Locked</h2>
          <p className="text-xs text-muted-foreground mt-1">
            Session active for <span className="font-semibold text-foreground">{currentUser?.username}</span> (
            <span className="font-mono text-primary font-semibold">{currentUser?.role}</span>)
          </p>
        </div>

        <form onSubmit={handleUnlock} className="space-y-4">
          <div className="space-y-2">
            <input
              type="password"
              maxLength={8}
              autoFocus
              value={pin}
              onChange={(e) => {
                setPin(e.target.value);
                setError(false);
              }}
              placeholder="Enter PIN to unlock"
              className="w-full h-12 text-center text-xl tracking-widest font-mono bg-secondary/50 border border-border rounded-xl text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
            />
            {error && (
              <p className="text-xs text-destructive flex items-center justify-center gap-1.5 font-medium">
                <ShieldAlert className="w-3.5 h-3.5" />
                Incorrect PIN. Please try again.
              </p>
            )}
          </div>

          <Button
            type="submit"
            disabled={isVerifying || (currentUser?.has_pin && !pin)}
            className="w-full h-11 text-sm font-semibold flex items-center justify-center gap-2 rounded-xl"
          >
            <Unlock className="w-4 h-4" />
            {isVerifying ? 'Verifying...' : 'Unlock Terminal'}
          </Button>
        </form>

        <p className="text-[11px] text-muted-foreground font-mono">
          Security policy enforced by BGS Billing Engine
        </p>
      </div>
    </div>
  );
};
