import { useState } from 'react';
import {
  ArrowLeftRight,
  Coins,
  Globe,
  LayoutDashboard,
  Menu,
  X,
} from 'lucide-react';
import { useLanguage } from '../i18n/LanguageContext';
import WalletConnect from './WalletConnect';

const NAV_ITEMS = [
  { id: 'dashboard', labelKey: 'nav.dashboard', icon: LayoutDashboard },
  { id: 'ico', labelKey: 'nav.ico', icon: Coins },
  { id: 'transactions', labelKey: 'nav.transactions', icon: ArrowLeftRight },
];

export default function Navbar({
  activeTab,
  onSelectTab,
  wallet,
}) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const { language, setLanguage, t } = useLanguage();

  const handleNavClick = (tabId) => {
    onSelectTab(tabId);
    setMobileMenuOpen(false);
  };

  return (
    <header className="navbar">
      <div className="navbar__inner">
        {/* PyjamaCoin Brand Logo */}
        <button
          type="button"
          className="brand"
          onClick={() => handleNavClick('dashboard')}
          aria-label={t('nav.brandAria')}
        >
          <span className="brand__logo" aria-hidden="true">
            <svg width="24" height="24" viewBox="0 0 64 64" fill="none">
              <defs>
                <linearGradient id="pyjMoonGrad" x1="10" y1="8" x2="54" y2="56" gradientUnits="userSpaceOnUse">
                  <stop offset="0%" stopColor="#E9D5FF" />
                  <stop offset="50%" stopColor="#A855F7" />
                  <stop offset="100%" stopColor="#6366F1" />
                </linearGradient>
              </defs>
              <path
                d="M40.5 11.5C28.8 11.5 19.3 21 19.3 32.7C19.3 44.4 28.8 53.9 40.5 53.9C45.3 53.9 49.7 52.3 53.2 49.6C44.9 49.1 38.3 42.2 38.3 33.7C38.3 25.1 45 18.1 53.4 17.7C49.9 13.9 45.5 11.5 40.5 11.5Z"
                fill="url(#pyjMoonGrad)"
              />
              <circle cx="48" cy="24" r="4" fill="#DDD6FE" />
              <circle cx="15" cy="20" r="2.5" fill="#A78BFA" opacity="0.8" />
            </svg>
          </span>
          <span className="brand__text">
            <span className="brand__name">PyjamaCoin</span>
            <span className="brand__sub">{t('nav.brandSubtitle')}</span>
          </span>
        </button>

        {/* Desktop Navigation */}
        <nav className="navbar__links" aria-label={t('nav.primaryAria')}>
          {NAV_ITEMS.map(({ id, labelKey, icon: Icon }) => (
            <button
              key={id}
              type="button"
              className={`nav-link ${activeTab === id ? 'nav-link--active' : ''}`}
              onClick={() => handleNavClick(id)}
            >
              <Icon size={16} />
              <span>{t(labelKey)}</span>
            </button>
          ))}
        </nav>

        {/* Language Switcher, Wallet Actions & Mobile Toggle */}
        <div className="navbar__actions">
          <div
            className="lang-switcher ltr-isolate"
            role="group"
            aria-label={t('lang.switcherLabel')}
          >
            <span className="lang-switcher__icon" aria-hidden="true">
              <Globe size={14} />
            </span>
            <button
              type="button"
              className={`lang-switcher__btn ${language === 'fr' ? 'lang-switcher__btn--active' : ''}`}
              onClick={() => setLanguage('fr')}
              aria-pressed={language === 'fr'}
              title={t('lang.frFull')}
            >
              {t('lang.fr')}
            </button>
            <button
              type="button"
              className={`lang-switcher__btn ${language === 'ar' ? 'lang-switcher__btn--active' : ''}`}
              onClick={() => setLanguage('ar')}
              aria-pressed={language === 'ar'}
              title={t('lang.arFull')}
            >
              {t('lang.ar')}
            </button>
          </div>

          <WalletConnect
            account={wallet.account}
            chainId={wallet.chainId}
            isConnected={wallet.isConnected}
            isSepolia={wallet.isSepolia}
            isConnecting={wallet.isConnecting}
            isSwitchingNetwork={wallet.isSwitchingNetwork}
            onConnect={wallet.connect}
            onDisconnect={wallet.disconnect}
            onSwitchToSepolia={wallet.switchToSepolia}
          />

          <button
            type="button"
            className="mobile-menu-btn"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-label={mobileMenuOpen ? t('nav.closeMenu') : t('nav.openMenu')}
            aria-expanded={mobileMenuOpen}
          >
            {mobileMenuOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>
      </div>

      {/* Responsive Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="mobile-drawer">
          <nav className="mobile-drawer__links" aria-label={t('nav.mobileAria')}>
            {NAV_ITEMS.map(({ id, labelKey, icon: Icon }) => (
              <button
                key={id}
                type="button"
                className={`nav-link ${activeTab === id ? 'nav-link--active' : ''}`}
                onClick={() => handleNavClick(id)}
              >
                <Icon size={17} />
                <span>{t(labelKey)}</span>
              </button>
            ))}
          </nav>

          <WalletConnect
            account={wallet.account}
            chainId={wallet.chainId}
            isConnected={wallet.isConnected}
            isSepolia={wallet.isSepolia}
            isConnecting={wallet.isConnecting}
            isSwitchingNetwork={wallet.isSwitchingNetwork}
            onConnect={wallet.connect}
            onDisconnect={wallet.disconnect}
            onSwitchToSepolia={wallet.switchToSepolia}
          />
        </div>
      )}
    </header>
  );
}
