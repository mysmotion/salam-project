/*
  SCRIPT DE PAGE : parametres.js (admin)
  ----------------------------------
  Formulaire unique lie a la table "settings" (une seule ligne en
  base, id=1 — voir settingsModel.js). Modifier le seuil de livraison
  gratuite ici change immediatement le comportement du calcul de
  livraison cote API (orderController, cartController).
*/

import api from '../api.js';
import { requireAuth } from '../authGuard.js';

document.addEventListener('DOMContentLoaded', async () => {
  await requireAuth();

  const form = document.getElementById('settingsForm');
  const feedback = document.getElementById('settingsFeedback');

  // Le listener submit est attache AVANT le chargement des parametres
  // existants : si ce chargement echoue, le formulaire reste utilisable
  // (l'admin peut quand meme ressaisir/enregistrer de nouvelles valeurs).
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const formData = new FormData(form);

    try {
      await api.put('/settings', {
        siteName: formData.get('siteName'),
        contactEmail: formData.get('contactEmail'),
        contactPhone: formData.get('contactPhone'),
        address: formData.get('address'),
        freeShippingThreshold: Number(formData.get('freeShippingThreshold')),
        flatShippingCost: Number(formData.get('flatShippingCost')),
      });
      feedback.textContent = 'Paramètres enregistrés avec succès.';
      feedback.hidden = false;
    } catch (error) {
      feedback.textContent = error.message;
      feedback.hidden = false;
    }
  });

  try {
    const settings = await api.get('/settings');
    form.siteName.value = settings.site_name;
    form.contactEmail.value = settings.contact_email;
    form.contactPhone.value = settings.contact_phone;
    form.address.value = settings.address;
    form.freeShippingThreshold.value = settings.free_shipping_threshold;
    form.flatShippingCost.value = settings.flat_shipping_cost;
  } catch (error) {
    feedback.textContent = `Erreur de chargement des paramètres : ${error.message}`;
    feedback.hidden = false;
  }
});
