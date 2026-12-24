import { FormEvent, useEffect, useState } from 'react';
import { Eye, EyeOff, Lock, LogOut, X } from 'lucide-react';
import { User } from 'firebase/auth';
import {
  checkAdminAccess,
  signInOwnerWithPassword,
  signOutOwner,
} from '../lib/firebase';

// Accès local de secours (UI). Pour que les sauvegardes Firestore fonctionnent,
// ce même compte doit exister dans Firebase Authentication avec le rôle admin.
const ADMIN_FALLBACK_EMAIL = 'admin@theaelisahouse.com';
const ADMIN_FALLBACK_PASSWORD = 'Theaelisa2026!';

interface AtelierAccessModalProps {
  isOpen: boolean;
  currentUser: User | null;
  onClose: () => void;
  onUnlocked: (localBypass?: boolean) => void;
}

export function AtelierAccessModal({
  isOpen,
  currentUser,
  onClose,
  onUnlocked,
}: AtelierAccessModalProps) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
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

  useEffect(() => {
    if (!isOpen) {
      setPassword('');
      setError('');
      setShowPassword(false);
      setAccessDenied(false);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const normalizedEmail = email.trim().toLowerCase();
    if (!normalizedEmail || !password) {
      setError('Veuillez saisir votre e-mail et votre mot de passe.');
      return;
    }
    setLoading(true);
    setError('');
    setAccessDenied(false);

    const matchesFallback =
      normalizedEmail === ADMIN_FALLBACK_EMAIL.toLowerCase() &&
      password === ADMIN_FALLBACK_PASSWORD;

    try {
      const user = await signInOwnerWithPassword(normalizedEmail, password);
      if (await checkAdminAccess(user)) {
        setPassword('');
        onUnlocked();
        return;
      }
      if (matchesFallback) {
        // Compte reconnu localement, mais droits Firestore non confirmés.
        setPassword('');
        onUnlocked(true);
        return;
      }
      setAccessDenied(true);
      setError('Ce compte n’est pas autorisé à accéder à cet espace.');
    } catch (err) {
      if (matchesFallback) {
        // Fallback local: ouvre l'UI admin même si Firebase Auth n'est pas configuré.
        // Les actions Firestore nécessiteront un compte Firebase admin valide.
        setPassword('');
        onUnlocked(true);
        return;
      }

      const code =
        typeof err === 'object' && err && 'code' in err ? String((err as { code?: string }).code) : '';
      if (
        code === 'auth/invalid-credential' ||
        code === 'auth/wrong-password' ||
        code === 'auth/user-not-found' ||
        code === 'auth/invalid-email'
      ) {
        setError('Identifiants incorrects. Vérifiez votre e-mail et votre mot de passe.');
      } else if (code === 'auth/too-many-requests') {
        setError('Trop de tentatives. Réessayez dans quelques instants.');
      } else if (code === 'auth/network-request-failed') {
        setError('Connexion impossible pour le moment. Vérifiez votre connexion.');
      } else {
        setError('Connexion impossible pour le moment. Réessayez.');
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
      setPassword('');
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
        className="animate-modal-in relative w-full max-w-[420px] bg-[#FDF8F9] border border-[#E8D5DB] rounded-3xl p-6 sm:p-8 shadow-xl shadow-[#35232A]/10"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Fermer"
          className="absolute top-4 right-4 inline-flex items-center justify-center w-9 h-9 btn-lisse text-[#705660] hover:bg-[#F6ECEF] hover:text-[#35232A] transition-tactile cursor-pointer"
        >
          <X className="w-4 h-4" aria-hidden="true" />
        </button>

        <div className="space-y-2 pr-8 mb-6">
          <div className="inline-flex items-center gap-2 text-xs font-medium text-[#9F3E60]">
            <Lock className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Accès sécurisé</span>
          </div>
          <h2 id="atelier-access-title" className="font-display text-2xl font-normal text-[#35232A]">
            Administration
          </h2>
          <p className="text-sm text-[#705660] leading-relaxed">
            Connectez-vous pour gérer la boutique.
          </p>
        </div>

        {accessDenied && currentUser && (
          <div className="mb-4 p-3.5 bg-[#FDF3F1] border border-[#F0CFC9] rounded-2xl text-xs text-[#7A271A] space-y-2">
            <p>
              Ce compte n’a pas les droits d’administration.
            </p>
            <button
              type="button"
              onClick={handleSignOut}
              disabled={loading}
              className="inline-flex items-center gap-1.5 font-medium underline underline-offset-4 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Se déconnecter</span>
            </button>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="admin-email" className="block text-sm font-medium text-[#35232A] mb-1.5">
              E-mail
            </label>
            <input
              id="admin-email"
              type="email"
              autoComplete="username"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full px-3.5 py-3 bg-[#FFFFFF] border border-[#E8D5DB] rounded-xl text-sm text-[#35232A] placeholder:text-[#705660]/60 focus:border-[#9F3E60]"
              placeholder="votre@email.com"
              required
            />
          </div>

          <div>
            <label htmlFor="admin-password" className="block text-sm font-medium text-[#35232A] mb-1.5">
              Mot de passe
            </label>
            <div className="relative">
              <input
                id="admin-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full px-3.5 py-3 pr-11 bg-[#FFFFFF] border border-[#E8D5DB] rounded-xl text-sm text-[#35232A] placeholder:text-[#705660]/60 focus:border-[#9F3E60]"
                placeholder="••••••••"
                required
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                className="absolute right-2 top-1/2 -translate-y-1/2 inline-flex items-center justify-center w-8 h-8 rounded-full text-[#705660] hover:text-[#35232A] hover:bg-[#F6ECEF] transition-tactile cursor-pointer"
                aria-label={showPassword ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {error && !accessDenied && (
            <p role="alert" className="text-xs text-[#7A271A] bg-[#FDF3F1] border border-[#F0CFC9] rounded-xl px-3 py-2.5">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full px-5 py-3 min-h-[44px] bg-[#9F3E60] text-[#FDF8F9] text-sm font-medium btn-lisse hover:bg-[#82314D] transition-tactile cursor-pointer disabled:opacity-60"
          >
            {loading ? 'Connexion…' : 'Se connecter'}
          </button>
        </form>
      </div>
    </div>
  );
}
