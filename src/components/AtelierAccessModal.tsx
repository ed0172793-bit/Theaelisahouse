import { useEffect, useState } from 'react';
import { Lock, LogOut, X } from 'lucide-react';
import { User } from 'firebase/auth';
import {
  checkAdminAccess,
  signInOwnerWithGoogle,
  signOutOwner,
} from '../lib/firebase';

interface AtelierAccessModalProps {
  isOpen: boolean;
  currentUser: User | null;
  onClose: () => void;
  onUnlocked: () => void;
}

export function AtelierAccessModal({
  isOpen,
  currentUser,
  onClose,
  onUnlocked,
}: AtelierAccessModalProps) {
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [accessDenied, setAccessDenied] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;
    setError('');
    setAccessDenied(false);
    void checkAdminAccess(currentUser).then((allowed) => {
      if (cancelled) return;
      if (allowed) onUnlocked();
      else if (currentUser) setAccessDenied(true);
    });
    return () => {
      cancelled = true;
    };
  }, [isOpen, currentUser, onUnlocked]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleGoogleSignIn = async () => {
    setLoading(true);
    setError('');
    setAccessDenied(false);
    try {
      const user = await signInOwnerWithGoogle();
      if (await checkAdminAccess(user)) {
        onUnlocked();
      } else {
        setAccessDenied(true);
        setError(
          'Ce compte Google n’est pas autorisé à gérer la boutique Theaelisahouse.'
        );
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (!msg.includes('popup-closed-by-user')) {
        setError('Connexion Google impossible pour le moment. Réessayez.');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleSignOut = async () => {
    setLoading(true);
    try {
      await signOutOwner();
      setError('');
      setAccessDenied(false);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-5 bg-[#35232A]/45 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="atelier-access-title"
      onClick={onClose}
    >
      <div
        className="animate-modal-in relative w-full max-w-[420px] bg-[#FDF8F9] border border-[#E8D5DB] rounded-sm p-6 sm:p-8 space-y-6 shadow-xl shadow-[#35232A]/10"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Fermer"
          className="absolute top-4 right-4 inline-flex items-center justify-center w-9 h-9 rounded-sm text-[#705660] hover:bg-[#F6ECEF] hover:text-[#35232A] transition-tactile cursor-pointer"
        >
          <X className="w-4 h-4" aria-hidden="true" />
        </button>

        <div className="space-y-2 pr-8">
          <div className="inline-flex items-center gap-2 text-xs font-medium text-[#9F3E60]">
            <Lock className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Accès propriétaire sécurisé</span>
          </div>
          <h2
            id="atelier-access-title"
            className="font-display text-2xl font-normal text-[#35232A]"
          >
            Ouvrir l’Espace Atelier
          </h2>
          <p className="text-sm text-[#705660] leading-relaxed">
            Connectez-vous avec votre compte Google autorisé pour gérer le catalogue,
            les prix et suivre les commandes reçues en temps réel sur tous vos appareils.
          </p>
        </div>

        {accessDenied && currentUser && (
          <div className="p-3.5 bg-[#FDF3F1] border border-[#F0CFC9] rounded-sm text-xs text-[#7A271A] space-y-2">
            <p>
              Connecté en tant que <strong>{currentUser.email}</strong> — ce compte
              n’a pas les droits d’administration.
            </p>
            <button
              type="button"
              onClick={handleSignOut}
              disabled={loading}
              className="inline-flex items-center gap-1.5 font-medium underline underline-offset-4 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Changer de compte</span>
            </button>
          </div>
        )}

        {error && !accessDenied && (
          <p
            role="alert"
            className="text-xs text-[#7A271A] bg-[#FDF3F1] border border-[#F0CFC9] rounded-sm px-3 py-2"
          >
            {error}
          </p>
        )}

        <button
          type="button"
          onClick={handleGoogleSignIn}
          disabled={loading}
          className="w-full px-5 py-3 min-h-[44px] bg-[#9F3E60] text-[#FDF8F9] text-sm font-medium rounded-sm hover:bg-[#82314D] transition-tactile cursor-pointer disabled:opacity-60"
        >
          {loading ? 'Connexion en cours…' : 'Continuer avec Google'}
        </button>
      </div>
    </div>
  );
}
