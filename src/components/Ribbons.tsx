/** Cintas de oro de la portada. Siguen la curva de las efes de un violín. */
export const Ribbons = () => <svg class="ribbons" viewBox="0 0 800 520" preserveAspectRatio="xMaxYMin slice" aria-hidden="true">
  <defs>
    <linearGradient id="cinta1" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#7a5218" /><stop offset=".25" stop-color="#e9bf5c" /><stop offset=".42" stop-color="#fff3c6" /><stop offset=".6" stop-color="#d49d37" /><stop offset="1" stop-color="#6d4712" /></linearGradient>
    <linearGradient id="cinta2" x1="1" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5c3c0f" /><stop offset=".35" stop-color="#c08a2c" /><stop offset=".55" stop-color="#ffe9a8" /><stop offset=".8" stop-color="#b17c25" /><stop offset="1" stop-color="#4d320c" /></linearGradient>
  </defs>
  <path d="M590-10C560 60 610 118 676 146S790 196 810 262V214C786 160 742 132 696 108S628 50 648-10Z" fill="url(#cinta1)" />
  <path d="M648-10C628 50 650 84 696 108 660 104 606 84 600 30 598 10 604-4 610-10Z" fill="url(#cinta2)" />
  <path d="M572-10C540 70 592 134 664 164S784 220 806 290" fill="none" stroke="url(#cinta1)" stroke-width="2" />
  <path d="M700-10C696 30 730 66 810 84" fill="none" stroke="url(#cinta2)" stroke-width="1.500" opacity=".7" />
</svg>;
