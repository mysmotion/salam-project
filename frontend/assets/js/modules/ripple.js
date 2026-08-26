/*
  MODULE : ripple.js
  ----------------------------------
  Ajoute l'effet "ripple" (onde circulaire) sur les boutons .btn au
  clic, comme sur les interfaces Material Design. Le style de l'onde
  est defini dans components/buttons.css (.btn__ripple) ; ce module ne
  fait que creer l'element au bon endroit et le supprimer une fois
  l'animation terminee, pour ne pas polluer le DOM.
*/

const RIPPLE_DURATION_MS = 600;

function createRipple(event) {
  const button = event.currentTarget;
  const rect = button.getBoundingClientRect();
  const size = Math.max(rect.width, rect.height);

  const ripple = document.createElement('span');
  ripple.className = 'btn__ripple';
  ripple.style.width = ripple.style.height = `${size}px`;
  ripple.style.left = `${event.clientX - rect.left - size / 2}px`;
  ripple.style.top = `${event.clientY - rect.top - size / 2}px`;

  button.appendChild(ripple);
  setTimeout(() => ripple.remove(), RIPPLE_DURATION_MS);
}

export function initRippleEffect() {
  document.querySelectorAll('.btn').forEach((button) => {
    button.addEventListener('click', createRipple);
  });
}
