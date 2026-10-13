import './styles/tokens.css';
import './styles/base.css';
import './styles/components.css';
import './styles/screens.css';
import './styles/additions.css';
import { boot } from './app/boot';
import { registerPwa } from './app/pwa';
boot();
registerPwa();
