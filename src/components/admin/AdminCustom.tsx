import { useState } from 'react';
import { Copy, Download, FileText, Mail, Save, Search, Sparkles } from 'lucide-react';
import { CurrencyCode, CustomRequest } from '../../types/store';
import { formatMoney } from '../../data/products';
import {
  AdminFeedback,
  buildMailto,
  copyText,
  CUSTOM_STATUS_OPTIONS,
  exportCustomRequestsCsv,
  formatDateTime,
  formatMoneyXof,
  getStatusTone,
  openPrintableDocument,
  STATUS_TONE_CLASSES,
} from './adminUtils';

interface AdminCustomProps {
  requests: CustomRequest[];
  currency: CurrencyCode;
  onNotify: (feedback: AdminFeedback) => void;
  onUpdateStatus: (requestId: string, status: string) => Promise<void>;
  onUpdateQuote: (requestId: string, quote: { status: string; quoteAmountXof: number; quoteNote: string }) => Promise<void>;
  budgetOptions: string[];
  onSaveBudgetOptions: (options: string[]) => Promise<void>;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function AdminCustom({ requests, currency, onNotify, onUpdateStatus, onUpdateQuote, budgetOptions, onSaveBudgetOptions }: AdminCustomProps) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [drafts, setDrafts] = useState<Record<string, { amount: string; note: string; status: string }>>({});
  const [budgetDraft, setBudgetDraft] = useState('');
  const [savingBudgets, setSavingBudgets] = useState(false);

  const handleAddBudget = async () => {
    const value = budgetDraft.trim();
    if (!value) return;
    if (budgetOptions.includes(value)) {
      onNotify({ type: 'error', message: 'Cette fourchette existe déjà.' });
      return;
    }
    setSavingBudgets(true);
    try {
      await onSaveBudgetOptions([...budgetOptions, value]);
      setBudgetDraft('');
      onNotify({ type: 'success', message: 'Fourchette ajoutée.' });
    } catch {
      onNotify({ type: 'error', message: 'Impossible d’enregistrer les fourchettes.' });
    } finally {
      setSavingBudgets(false);
    }
  };

  const handleRemoveBudget = async (value: string) => {
    if (budgetOptions.length <= 1) {
      onNotify({ type: 'error', message: 'Gardez au moins une fourchette.' });
      return;
    }
    setSavingBudgets(true);
    try {
      await onSaveBudgetOptions(budgetOptions.filter((o) => o !== value));
      onNotify({ type: 'success', message: 'Fourchette supprimée.' });
    } catch {
      onNotify({ type: 'error', message: 'Impossible d’enregistrer les fourchettes.' });
    } finally {
      setSavingBudgets(false);
    }
  };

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

  const getDraft = (req: CustomRequest) =>
    drafts[req.id] ?? {
      amount: req.quoteAmountXof ? String(req.quoteAmountXof) : '',
      note: req.quoteNote ?? '',
      status: req.status,
    };

  const setDraft = (id: string, patch: Partial<{ amount: string; note: string; status: string }>, req: CustomRequest) => {
    setDrafts((prev) => ({ ...prev, [id]: { ...getDraft(req), ...(prev[id] ?? {}), ...patch } }));
  };

  const handleStatusChange = async (req: CustomRequest, status: string) => {
    setUpdatingId(req.id);
    try {
      await onUpdateStatus(req.id, status);
      setDraft(req.id, { status }, req);
      onNotify({ type: 'success', message: `Devis ${req.id} · ${status}` });
    } catch {
      onNotify({ type: 'error', message: `Impossible de mettre à jour ${req.id}.` });
    } finally {
      setUpdatingId(null);
    }
  };

  const handleSaveQuote = async (req: CustomRequest) => {
    const draft = getDraft(req);
    const amount = Number(draft.amount || 0);
    if (Number.isNaN(amount) || amount < 0) {
      onNotify({ type: 'error', message: 'Le montant du devis doit être un nombre valide.' });
      return;
    }
    setUpdatingId(req.id);
    try {
      await onUpdateQuote(req.id, {
        status: draft.status,
        quoteAmountXof: Math.round(amount),
        quoteNote: draft.note.trim(),
      });
      onNotify({ type: 'success', message: `Devis ${req.id} enregistré.` });
    } catch {
      onNotify({ type: 'error', message: `Impossible d’enregistrer le devis ${req.id}.` });
    } finally {
      setUpdatingId(null);
    }
  };

  const handleCopy = async (req: CustomRequest) => {
    const ok = await copyText([
      `Devis ${req.id} — ${formatDateTime(req.createdAt)}`,
      `Statut : ${req.status}`,
      `Nom : ${req.fullName}`,
      `E-mail : ${req.email}`,
      `Type : ${req.creationType}`,
      `Teinte : ${req.preferredColor}`,
      `Budget : ${req.budgetRange}`,
      `Montant devis : ${req.quoteAmountXof ? formatMoneyXof(req.quoteAmountXof) : 'Non défini'}`,
      `Note devis : ${req.quoteNote || '—'}`,
      `Détails : ${req.details}`,
      ...(req.image ? [`Photo de référence : ${req.image.startsWith('data:') ? '[image jointe dans l’administration]' : req.image}`] : []),
    ].join('\n'));
    onNotify({ type: ok ? 'success' : 'error', message: ok ? `Demande ${req.id} copiée.` : 'Copie impossible dans ce navigateur.' });
  };

  const exportQuotePdf = (req: CustomRequest) => {
    const draft = getDraft(req);
    const amount = Number(draft.amount || req.quoteAmountXof || 0);
    const note = draft.note || req.quoteNote || '';
    const body = `
      <div class="grid">
        <div class="card">
          <h2>Client</h2>
          <p style="margin:0;font-weight:700">${escapeHtml(req.fullName)}</p>
          <p class="muted" style="margin:6px 0 0 0">${escapeHtml(req.email)}</p>
          <p class="muted" style="margin:6px 0 0 0">Date : ${escapeHtml(formatDateTime(req.createdAt))}</p>
        </div>
        <div class="card">
          <h2>Devis</h2>
          <p style="margin:0"><span class="badge">${escapeHtml(draft.status || req.status)}</span></p>
          <p class="muted" style="margin:10px 0 0 0">Référence : <strong>${escapeHtml(req.id)}</strong></p>
          <p class="muted" style="margin:6px 0 0 0">Budget estimé : ${escapeHtml(req.budgetRange || '—')}</p>
        </div>
      </div>
      <div class="card">
        <h2>Détail de la demande</h2>
        <table>
          <thead><tr><th>Type</th><th>Couleurs</th><th>Détails</th></tr></thead>
          <tbody>
            <tr>
              <td>${escapeHtml(req.creationType)}</td>
              <td>${escapeHtml(req.preferredColor || 'Non précisée')}</td>
              <td>${escapeHtml(req.details).replace(/\n/g,'<br/>')}</td>
            </tr>
          </tbody>
        </table>
      </div>
      <div class="grid" style="margin-top:20px">
        <div class="card">
          <h2>Note / conditions</h2>
          <p style="margin:0;line-height:1.7">${note ? escapeHtml(note).replace(/\n/g,'<br/>') : 'Devis établi selon la demande. Délais et modalités à confirmer avec l’atelier.'}</p>
        </div>
        <div class="card">
          <h2>Montant</h2>
          <p class="total" style="margin:0">${amount > 0 ? escapeHtml(formatMoneyXof(amount)) : 'À définir'}</p>
          <p class="muted" style="margin:8px 0 0 0">${amount > 0 ? `Équivalent : ${escapeHtml(formatMoney(amount, currency))}` : 'Saisissez un montant dans l’administration.'}</p>
        </div>
      </div>
      ${req.image ? `<div class="card" style="margin-top:20px"><h2>Photo de référence</h2><img src="${req.image}" alt="Référence" style="max-width:260px;max-height:260px;object-fit:cover;border-radius:12px;border:1px solid #E8D5DB" /></div>` : ''}
    `;
    openPrintableDocument(`Devis ${req.id}`, `Theaelisahouse · ${formatDateTime(req.createdAt)}`, body);
  };

  return (
    <div className="space-y-6">
      <div className="bg-[#FFFFFF] border border-[#E8D5DB] rounded-2xl p-5 space-y-4">
        <div>
          <p className="text-sm font-medium text-[#35232A]">Fourchettes de budget (formulaire sur mesure)</p>
          <p className="text-xs text-[#705660] mt-1">Ces options s’affichent aux clientes dans le formulaire “Sur mesure”.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {budgetOptions.map((opt) => (
            <span key={opt} className="inline-flex items-center gap-2 px-3 py-1.5 bg-[#FBE9EF] border border-[#E2BCC9] rounded-full text-xs text-[#35232A]">
              {opt}
              <button type="button" onClick={() => void handleRemoveBudget(opt)} disabled={savingBudgets} className="text-[#9F3E60] hover:text-[#7A2E48] disabled:opacity-50" aria-label={`Supprimer ${opt}`}>×</button>
            </span>
          ))}
        </div>
        <div className="flex flex-col sm:flex-row gap-2">
          <input value={budgetDraft} onChange={(e) => setBudgetDraft(e.target.value)} placeholder="Ex. 25 000 - 45 000 FCFA" className="flex-1 px-3 py-2.5 bg-white border border-[#E8D5DB] rounded-xl text-sm" />
          <button type="button" onClick={() => void handleAddBudget()} disabled={savingBudgets || !budgetDraft.trim()} className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 bg-[#9F3E60] text-[#FDF8F9] text-xs font-medium btn-lisse hover:bg-[#82314D] disabled:opacity-60 cursor-pointer">
            Ajouter
          </button>
        </div>
      </div>

      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-col sm:flex-row flex-wrap gap-2.5">
          <div className="relative">
            <Search className="w-4 h-4 text-[#705660] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
            <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Référence, nom, type de pièce…" aria-label="Rechercher une demande sur mesure" className="w-full sm:w-72 pl-9 pr-3 py-2 min-h-[40px] bg-[#FFFFFF] border border-[#E8D5DB] rounded-xl text-sm focus:border-[#9F3E60]" />
          </div>
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} aria-label="Filtrer par statut de devis" className="px-3 py-2 min-h-[40px] bg-[#FFFFFF] border border-[#E8D5DB] rounded-xl text-sm cursor-pointer">
            <option value="all">Tous les statuts</option>
            {CUSTOM_STATUS_OPTIONS.map((status) => <option key={status} value={status}>{status}</option>)}
          </select>
        </div>
        <button type="button" onClick={() => { exportCustomRequestsCsv(filtered); onNotify({ type: 'success', message: `${filtered.length} demande(s) exportée(s) en CSV.` }); }} disabled={filtered.length === 0} className="inline-flex items-center justify-center gap-1.5 px-4 py-2 min-h-[40px] border border-[#E8D5DB] bg-[#FFFFFF] text-[#35232A] text-xs font-medium btn-lisse hover:bg-[#F6ECEF] transition-tactile cursor-pointer disabled:opacity-50">
          <Download className="w-3.5 h-3.5" aria-hidden="true" />Exporter CSV
        </button>
      </div>

      <p className="text-xs text-[#705660] tabular-nums">{filtered.length} demande{filtered.length > 1 ? 's' : ''} affichée{filtered.length > 1 ? 's' : ''} sur {requests.length}</p>

      {filtered.length === 0 ? (
        <div className="py-16 text-center bg-[#FFFFFF] border border-[#E8D5DB] rounded-2xl space-y-2">
          <Sparkles className="w-7 h-7 text-[#9F3E60]/60 mx-auto" aria-hidden="true" />
          <p className="font-display text-xl text-[#35232A]">{requests.length === 0 ? 'Aucune demande sur mesure' : 'Aucune demande ne correspond'}</p>
          <p className="text-xs text-[#705660]">{requests.length === 0 ? 'Les demandes envoyées depuis le formulaire Sur mesure s’afficheront ici en direct.' : 'Essayez un autre mot-clé ou statut.'}</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
          {filtered.map((req) => {
            const draft = getDraft(req);
            return (
              <article key={req.id} className="bg-[#FFFFFF] border border-[#E8D5DB] rounded-2xl overflow-hidden flex flex-col">
                <div className="px-5 py-4 bg-[#F6ECEF]/60 border-b border-[#E8D5DB] flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-semibold text-[#35232A] tabular-nums">{req.id} · {req.fullName}</h3>
                    <p className="text-xs text-[#705660] mt-0.5">{formatDateTime(req.createdAt)} · {req.budgetRange}</p>
                  </div>
                  <span className={`px-2.5 py-1 text-[11px] font-medium pill-round border ${STATUS_TONE_CLASSES[getStatusTone(req.status)]}`}>{req.status}</span>
                </div>

                <div className="p-5 flex-1 flex flex-col gap-3">
                  <dl className="grid grid-cols-2 gap-3 text-xs">
                    <div><dt className="text-[#705660]">Type de création</dt><dd className="font-medium text-[#35232A] mt-0.5">{req.creationType}</dd></div>
                    <div><dt className="text-[#705660]">Palette souhaitée</dt><dd className="font-medium text-[#35232A] mt-0.5">{req.preferredColor || 'Non précisée'}</dd></div>
                  </dl>

                  <p className="p-3 bg-[#FDF8F9] border border-[#E8D5DB] rounded-xl text-sm text-[#35232A] leading-relaxed whitespace-pre-wrap">{req.details}</p>

                  {req.image && (
                    <div className="space-y-1.5">
                      <p className="text-xs text-[#705660]">Photo de référence</p>
                      <a href={req.image} target="_blank" rel="noopener noreferrer" className="block w-28 h-28 rounded-xl overflow-hidden border border-[#E8D5DB] bg-[#F6ECEF]">
                        <img src={req.image} alt={`Référence pour ${req.id}`} className="w-full h-full object-cover" loading="lazy" />
                      </a>
                    </div>
                  )}

                  <div className="mt-2 p-4 bg-[#FDF8F9] border border-[#E8D5DB] rounded-2xl space-y-3">
                    <div className="flex items-center justify-between gap-3">
                      <p className="text-sm font-medium text-[#35232A]">Devis</p>
                      <span className="text-[11px] text-[#705660]">Montant en FCFA</span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <input type="number" min={0} value={draft.amount} onChange={(e) => setDraft(req.id, { amount: e.target.value }, req)} placeholder="Montant du devis" className="w-full px-3 py-2.5 bg-white border border-[#E8D5DB] rounded-xl text-sm" />
                      <select aria-label={`Statut du devis ${req.id}`} value={draft.status} disabled={updatingId === req.id} onChange={(e) => { setDraft(req.id, { status: e.target.value }, req); void handleStatusChange(req, e.target.value); }} className="px-3 py-2.5 bg-[#FBE9EF] border border-[#E2BCC9] rounded-xl text-sm font-medium text-[#35232A] cursor-pointer disabled:opacity-60">
                        {CUSTOM_STATUS_OPTIONS.map((status) => <option key={status} value={status}>{status}</option>)}
                      </select>
                    </div>
                    <textarea value={draft.note} onChange={(e) => setDraft(req.id, { note: e.target.value }, req)} rows={2} placeholder="Note du devis (délais, acompte, conditions…)" className="w-full px-3 py-2.5 bg-white border border-[#E8D5DB] rounded-xl text-sm resize-none" />
                    <div className="flex flex-wrap gap-2">
                      <button type="button" onClick={() => void handleSaveQuote(req)} disabled={updatingId === req.id} className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[38px] bg-[#9F3E60] text-[#FDF8F9] text-xs font-medium btn-lisse hover:bg-[#82314D] disabled:opacity-60 cursor-pointer">
                        <Save className="w-3.5 h-3.5" aria-hidden="true" />Enregistrer le devis
                      </button>
                      <button type="button" onClick={() => exportQuotePdf(req)} className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[38px] border border-[#E8D5DB] bg-white text-[#35232A] text-xs font-medium btn-lisse hover:bg-[#F6ECEF] cursor-pointer">
                        <FileText className="w-3.5 h-3.5" aria-hidden="true" />Exporter PDF
                      </button>
                    </div>
                  </div>

                  <div className="mt-auto pt-3 border-t border-[#E8D5DB] space-y-3">
                    <a href={buildMailto(req.email, `Votre demande sur mesure ${req.id} — Theaelisahouse`, `Bonjour ${req.fullName},\n\nMerci pour votre demande de ${req.creationType.toLowerCase()} (${req.preferredColor || 'couleurs à préciser'}).\n\n${draft.amount ? `Nous vous proposons un devis de ${formatMoneyXof(Number(draft.amount))}.\n` : ''}${draft.note ? `\n${draft.note}\n` : ''}\nN'hésitez pas à nous répondre pour confirmer.\n\nÀ très vite,\nL’atelier Theaelisahouse`)} className="inline-flex items-center gap-1.5 text-xs font-medium text-[#9F3E60] hover:underline underline-offset-4">
                      <Mail className="w-3.5 h-3.5" aria-hidden="true" />{req.email}
                    </a>
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <button type="button" onClick={() => void handleCopy(req)} className="inline-flex items-center gap-1.5 text-xs font-medium text-[#705660] hover:text-[#35232A] cursor-pointer">
                        <Copy className="w-3.5 h-3.5" aria-hidden="true" />Copier
                      </button>
                      <span className="text-[11px] text-[#705660]">{req.quoteAmountXof ? `Devis enregistré : ${formatMoneyXof(req.quoteAmountXof)}` : 'Aucun montant enregistré'}</span>
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
