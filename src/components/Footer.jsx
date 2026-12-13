import { ExternalLink, ShieldCheck } from 'lucide-react';
import { SEPOLIA_CONFIG } from '../config/contracts';
import { useLanguage } from '../i18n/LanguageContext';

export default function Footer({ onSelectTab }) {
  const { t } = useLanguage();

  return (
    <footer className="footer">
      <div className="footer__inner">
        <div className="footer__meta">
          <span className="footer__title">{t('footer.title')}</span>
          <span className="footer__copy">{t('footer.copy')}</span>
        </div>

        <div className="footer__links">
          <button type="button" onClick={() => onSelectTab('dashboard')}>
            {t('footer.dashboard')}
          </button>
          <button type="button" onClick={() => onSelectTab('ico')}>
            {t('footer.icoPortal')}
          </button>
          <button type="button" onClick={() => onSelectTab('transactions')}>
            {t('footer.transactions')}
          </button>
          <a
            href={SEPOLIA_CONFIG.blockExplorerUrl}
            target="_blank"
            rel="noopener noreferrer"
          >
            <span>{t('footer.sepoliaEtherscan')}</span>
            <ExternalLink size={13} />
          </a>
          <span title={t('footer.metamaskOnlyTooltip')}>
            <ShieldCheck size={14} style={{ color: 'var(--emerald-400)' }} />
            <span>{t('footer.metamaskOnly')}</span>
          </span>
        </div>
      </div>
    </footer>
  );
}
