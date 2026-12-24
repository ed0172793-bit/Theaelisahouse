import { useState } from 'react';
import { Copy, Download, Mail, Search, Sparkles } from 'lucide-react';
import { CustomRequest } from '../../types/store';
import {
  AdminFeedback,
  buildMailto,
  copyText,
  CUSTOM_STATUS_OPTIONS,
  exportCustomRequestsCsv,
  formatDateTime,
  getStatusTone,
  STATUS_TONE_CLASSES,
} from './adminUtils';

interface AdminCustomProps {
  requests: CustomRequest[];
  onNotify: (feedback: AdminFeedback) => void;
  onUpdateStatus: (requestId: string, status: string) => Promise<void>;
}

export function AdminCustom({
  requests,
  onNotify,
  onUpdateStatus,
}: AdminCustomProps) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  const filtered = requests.filter((req) => {
    const query = search.trim().toLowerCase();
    const matchesQuery =
      !query ||
      req.id.toLowerCase().includes(query) ||
      req.fullName.toLowerCase().includes(query) ||
      req.email.toLowerCase().includes(query) ||
      req.creationType.toLowerCase().includes(query) ||
      req.details.toLowerCase().includes(query);
    return matchesQuery && (statusFilter === 'all' || req.status === statusFilter);
  });

  const handleStatusChange = async (req: CustomRequest, status: string) => {
    setUpdatingId(req.id);
    try {
      await onUpdateStatus(req.id, status);
      onNotify({ type: 'success', message: `Devis ${req.id} · ${status}` });
    } catch {
      onNotify({ type: 'error', message: `Impossible de mettre à jour ${req.id}.` });
    } finally {
      setUpdatingId(null);
    }
  };

  const handleCopy = async (req: CustomRequest) => {
    const ok = await copyText(
      [
        `Devis ${req.id} — ${formatDateTime(req.createdAt)}`,
        `Statut : ${req.status}`,
        `Nom : ${req.fullName}`,
        `E-mail : ${req.email}`,
        `Type : ${req.creationType}`,
        `Teinte : ${req.preferredColor}`,
        `Budget : ${req.budgetRange}`,
        `Détails : ${req.details}`,
        ...(req.image ? [`Photo de référence : ${req.image.startsWith('data:') ? '[image jointe dans l’administration]' : req.image}`] : []),
      ].join('\n')
    );
    onNotify({
      type: ok ? 'success' : 'error',
      message: ok ? `Demande ${req.id} copiée.` : 'Copie impossible dans ce navigateur.',
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-col sm:flex-row flex-wrap gap-2.5">
          <div className="relative">
            <Search
              className="w-4 h-4 text-[#705660] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Référence, nom, type de pièce…"
              aria-label="Rechercher une demande sur mesure"
              className="w-full sm:w-72 pl-9 pr-3 py-2 min-h-[40px] bg-[#FFFFFF] border border-[#E8D5DB] rounded-sm text-sm focus:border-[#9F3E60]"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            aria-label="Filtrer par statut de devis"
            className="px-3 py-2 min-h-[40px] bg-[#FFFFFF] border border-[#E8D5DB] rounded-sm text-sm cursor-pointer"
          >
            <option value="all">Tous les statuts</option>
            {CUSTOM_STATUS_OPTIONS.map((status) => (
              <option key={status} value={status}>
                {status}
              </option>
            ))}
          </select>
        </div>

        <button
          type="button"
          onClick={() => {
            exportCustomRequestsCsv(filtered);
            onNotify({
              type: 'success',
              message: `${filtered.length} demande(s) exportée(s) en CSV.`,
            });
          }}
          disabled={filtered.length === 0}
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2 min-h-[40px] border border-[#E8D5DB] bg-[#FFFFFF] text-[#35232A] text-xs font-medium rounded-sm hover:bg-[#F6ECEF] transition-tactile cursor-pointer disabled:opacity-50"
        >
          <Download className="w-3.5 h-3.5" aria-hidden="true" />
          Exporter CSV
        </button>
      </div>

      <p className="text-xs text-[#705660] tabular-nums">
        {filtered.length} demande{filtered.length > 1 ? 's' : ''} affichée
        {filtered.length > 1 ? 's' : ''} sur {requests.length}
      </p>

      {filtered.length === 0 ? (
        <div className="py-16 text-center bg-[#FFFFFF] border border-[#E8D5DB] rounded-sm space-y-2">
          <Sparkles className="w-7 h-7 text-[#9F3E60]/60 mx-auto" aria-hidden="true" />
          <p className="font-display text-xl text-[#35232A]">
            {requests.length === 0
              ? 'Aucune demande sur mesure'
              : 'Aucune demande ne correspond'}
          </p>
          <p className="text-xs text-[#705660]">
            {requests.length === 0
              ? 'Les demandes envoyées depuis le formulaire Sur mesure s’afficheront ici en direct.'
              : 'Essayez un autre mot-clé ou statut.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
          {filtered.map((req) => (
            <article
              key={req.id}
              className="bg-[#FFFFFF] border border-[#E8D5DB] rounded-sm overflow-hidden flex flex-col"
            >
              <div className="px-5 py-4 bg-[#F6ECEF]/60 border-b border-[#E8D5DB] flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h3 className="text-sm font-semibold text-[#35232A] tabular-nums">
                    {req.id} · {req.fullName}
                  </h3>
                  <p className="text-xs text-[#705660] mt-0.5">
                    {formatDateTime(req.createdAt)} · {req.budgetRange}
                  </p>
                </div>
                <span
                  className={`px-2.5 py-1 text-[11px] font-medium pill-round border ${STATUS_TONE_CLASSES[getStatusTone(req.status)]}`}
                >
                  {req.status}
                </span>
              </div>

              <div className="p-5 flex-1 flex flex-col gap-3">
                <dl className="grid grid-cols-2 gap-3 text-xs">
                  <div>
                    <dt className="text-[#705660]">Type de création</dt>
                    <dd className="font-medium text-[#35232A] mt-0.5">{req.creationType}</dd>
                  </div>
                  <div>
                    <dt className="text-[#705660]">Palette souhaitée</dt>
                    <dd className="font-medium text-[#35232A] mt-0.5">
                      {req.preferredColor || 'Non précisée'}
                    </dd>
                  </div>
                </dl>

                <p className="p-3 bg-[#FDF8F9] border border-[#E8D5DB] rounded-sm text-sm text-[#35232A] leading-relaxed whitespace-pre-wrap">
                  {req.details}
                </p>

                {req.image && (
                  <div className="space-y-1.5">
                    <p className="text-xs text-[#705660]">Photo de référence</p>
                    <a href={req.image} target="_blank" rel="noopener noreferrer" className="block w-28 h-28 rounded-xl overflow-hidden border border-[#E8D5DB] bg-[#F6ECEF]">
                      <img src={req.image} alt={`Référence pour ${req.id}`} className="w-full h-full object-cover" loading="lazy" />
                    </a>
                  </div>
                )}

                <div className="mt-auto pt-3 border-t border-[#E8D5DB] space-y-3">
                  <a
                    href={buildMailto(
                      req.email,
                      `Votre demande sur mesure ${req.id} — Theaelisahouse`,
                      `Bonjour ${req.fullName},\n\nMerci pour votre demande de ${req.creationType.toLowerCase()} (${req.preferredColor}).\n\nNous revenons vers vous avec une proposition et un délai de confection.\n\nÀ très vite,\nL’atelier Theaelisahouse`
                    )}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-[#9F3E60] hover:underline underline-offset-4"
                  >
                    <Mail className="w-3.5 h-3.5" aria-hidden="true" />
                    {req.email}
                  </a>

                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <button
                      type="button"
                      onClick={() => void handleCopy(req)}
                      className="inline-flex items-center gap-1.5 text-xs font-medium text-[#705660] hover:text-[#35232A] cursor-pointer"
                    >
                      <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                      Copier
                    </button>
                    <label className="flex items-center gap-2 text-xs text-[#705660]">
                      <span>Statut</span>
                      <select
                        aria-label={`Statut du devis ${req.id}`}
                        value={req.status}
                        disabled={updatingId === req.id}
                        onChange={(e) => void handleStatusChange(req, e.target.value)}
                        className="px-3 py-2 bg-[#FBE9EF] border border-[#E2BCC9] rounded-sm text-xs font-medium text-[#35232A] cursor-pointer disabled:opacity-60"
                      >
                        {CUSTOM_STATUS_OPTIONS.map((status) => (
                          <option key={status} value={status}>
                            {status}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
