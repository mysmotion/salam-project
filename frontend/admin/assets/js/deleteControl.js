import api from './api.js';
import { openConfirmDialog } from './confirmDialog.js';
import { showToast } from '../../../assets/js/modules/toast.js';
export const trashIcon = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7M14 10v7"/></svg>';
export function confirmDelete(endpoint, label, refresh) {
  openConfirmDialog({ title: 'Supprimer', targetLabel: label,
    message: 'Êtes-vous sûr de vouloir supprimer cet élément ?',
    onConfirm: async () => { await api.delete(endpoint); await refresh(); showToast('Supprimé avec succès.'); }
  });
}
