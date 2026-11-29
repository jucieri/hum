import './styles/tokens.css';
import './styles/base.css';
import './styles/components.css';
import './styles/screens.css';
import './styles/additions.css';
import './styles/credits.css';
import './styles/temple.css';
import { boot } from './app/boot';
import { registerPwa } from './app/pwa';
boot();
registerPwa();
// Optional fonts must not delay startup or the offline installation load event.
window.addEventListener('load', () => {
  const fonts = document.createElement('link');
  fonts.rel = 'stylesheet';
  fonts.href =
    'https://fonts.googleapis.com/css2?family=Figtree:wght@300;400;500;600&family=IBM+Plex+Mono:wght@400;500&family=Noto+Sans+SC:wght@300;400;500&display=swap';
  document.head.append(fonts);
});
