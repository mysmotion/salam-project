/*
  SCRIPT DE PAGE : faq.js
  ----------------------------------
  Accordeon simple : au clic sur une question, on bascule son etat
  ouvert/ferme. "max-height" est anime en CSS a partir de la hauteur
  reelle du contenu (scrollHeight), calculee en JS car on ne peut pas
  animer vers "height: auto" en CSS pur.
*/

document.addEventListener('DOMContentLoaded', () => {
  document.querySelectorAll('.faq-item').forEach((item) => {
    const button = item.querySelector('.faq-item__question');
    const answer = item.querySelector('.faq-item__answer');

    button.addEventListener('click', () => {
      const isOpen = item.dataset.open === 'true';

      item.dataset.open = String(!isOpen);
      button.setAttribute('aria-expanded', String(!isOpen));
      answer.style.maxHeight = isOpen ? '0px' : `${answer.scrollHeight}px`;
    });
  });
});
