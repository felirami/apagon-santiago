import { skyline } from './skyline.js';
import './express-demo.css';

const symbols = [
  { id: 'star', name: 'Estrella', mark: '✦', color: '#f9bd67' },
  { id: 'triangle', name: 'Triángulo', mark: '▲', color: '#6ee2b6' },
  { id: 'circle', name: 'Círculo', mark: '●', color: '#86bffd' },
];

function terminals(side, ordered) {
  return ordered.map(({ id, name, mark, color }) => `<button class="terminal" type="button" data-side="${side}"
    data-symbol="${id}" style="--terminal:${color}" aria-pressed="false" aria-label="${side}: ${name}">${mark}</button>`).join('');
}

export function mountExpressDemo(main) {
  main.innerHTML = `<section class="projector-stage express-stage" aria-label="Santiago de noche">${skyline()}<div class="stage-shade"></div></section>
    <section class="express-console">
      <h1>Demo exprés</h1>
      <p>Toca un símbolo en origen y luego su pareja en destino.</p>
      <div class="express-pairs">
        <div><span class="eyebrow">ORIGEN</span>${terminals('Origen', symbols)}</div>
        <div><span class="eyebrow">DESTINO</span>${terminals('Destino', [symbols[2], symbols[0], symbols[1]])}</div>
      </div>
      <p class="express-message" role="status">Tres pares para encender Santiago Centro.</p>
      <div class="express-finish" hidden><h2>¡Volvió la luz!</h2><a class="button primary" href="/?solo">Jugar la ronda completa</a></div>
    </section>`;
  const pairs = main.querySelector('.express-pairs');
  const message = main.querySelector('.express-message');
  let source;
  const matched = new Set();
  pairs.addEventListener('click', (event) => {
    const button = event.target.closest('[data-symbol]');
    if (!button || button.disabled) return;
    if (button.dataset.side === 'Origen') {
      source?.setAttribute('aria-pressed', 'false');
      source = button;
      source.setAttribute('aria-pressed', 'true');
      return;
    }
    if (!source || source.dataset.symbol !== button.dataset.symbol) {
      message.textContent = source ? 'Busca el mismo símbolo en destino.' : 'Elige primero un origen.';
      return;
    }
    matched.add(button.dataset.symbol);
    source.setAttribute('aria-pressed', 'false');
    source.classList.add('connected');
    button.classList.add('connected');
    source.disabled = true;
    button.disabled = true;
    source = undefined;
    message.textContent = `${matched.size} / 3 pares conectados`;
    if (matched.size === symbols.length) {
      main.querySelector('[data-light="1"]').classList.add('lit');
      main.querySelector('.express-finish').hidden = false;
    }
  });
}
