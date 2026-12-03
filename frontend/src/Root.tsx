import { App } from './App';
import { LandingPage } from './components/landing/LandingPage';
import { useRoute } from './lib/router';

/** Top-level page switch: marketing landing page or the case reviewer application. */
export function Root() {
  return useRoute() === 'app' ? <App /> : <LandingPage />;
}
