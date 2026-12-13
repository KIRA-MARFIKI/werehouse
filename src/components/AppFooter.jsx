import marfikiLogo from '../assets/img/marfiki.webp';
import BrandWordmark from './BrandWordmark';

export default function AppFooter() {
  return (
    <footer className="app-footer">
      <div className="app-footer-inner">
        <div className="footer-brand">
          <img
            src={marfikiLogo}
            alt="kira project dev watermark"
            width="18"
            height="18"
            className="footer-watermark"
          />
          <span>kira project dev</span>
        </div>
        <BrandWordmark className="brand-wordmark-sm" />
      </div>
    </footer>
  );
}
