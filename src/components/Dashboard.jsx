import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ExternalLink,
  Info,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Wallet,
} from 'lucide-react';
import { CONTRACT_ADDRESSES, SEPOLIA_CONFIG } from '../config/contracts';
import { useLanguage } from '../i18n/LanguageContext';
import {
  formatDecimalDisplay,
  getEtherscanUrl,
  shortenAddress,
} from '../services/web3Service';
import TokenStats from './TokenStats';
import ICOPurchase from './ICOPurchase';
import TransactionHistory from './TransactionHistory';

function ContractStatusPanel({ resolvedStats }) {
  const { t } = useLanguage();

  return (
    <aside className="glass-card info-card" aria-label={t('contractPanel.ariaLabel')}>
      <div>
        <h3 className="section-title" style={{ fontSize: '1.15rem' }}>
          {t('contractPanel.title')}
        </h3>
        <p className="section-subtitle">{t('contractPanel.subtitle')}</p>
      </div>

      {/* PyjamaTokenV2 Row */}
      <div className="contract-row">
        <div className="contract-row__head">
          <span>{t('contractPanel.tokenRowTitle')}</span>
          <span
            className={`badge ${
              resolvedStats.totalSupplySource === 'error'
                ? 'badge--error'
                : resolvedStats.isTokenConfigured
                  ? 'badge--live'
                  : 'badge--placeholder'
            }`}
          >
            {resolvedStats.totalSupplySource === 'error'
              ? t('badges.readError')
              : resolvedStats.isTokenConfigured
                ? t('badges.configured')
                : t('badges.placeholder')}
          </span>
        </div>
        <span className="contract-row__addr">
          {resolvedStats.isTokenConfigured ? (
            <a
              href={getEtherscanUrl('address', CONTRACT_ADDRESSES.PYJ_TOKEN)}
              target="_blank"
              rel="noopener noreferrer"
              className="tx-hash-link"
            >
              <span>{CONTRACT_ADDRESSES.PYJ_TOKEN}</span>
              <ExternalLink size={12} />
            </a>
          ) : (
            t('contractPanel.setTokenHint')
          )}
        </span>
      </div>

      {/* PyjamaICO Row */}
      <div className="contract-row">
        <div className="contract-row__head">
          <span>{t('contractPanel.icoRowTitle')}</span>
          <span
            className={`badge ${
              resolvedStats.icoPriceSource === 'error'
                ? 'badge--error'
                : resolvedStats.isIcoConfigured
                  ? 'badge--live'
                  : 'badge--placeholder'
            }`}
          >
            {resolvedStats.icoPriceSource === 'error'
              ? t('badges.readError')
              : resolvedStats.isIcoConfigured
                ? t('badges.configured')
                : t('badges.placeholder')}
          </span>
        </div>
        <span className="contract-row__addr">
          {resolvedStats.isIcoConfigured ? (
            <a
              href={getEtherscanUrl('address', CONTRACT_ADDRESSES.PYJ_ICO)}
              target="_blank"
              rel="noopener noreferrer"
              className="tx-hash-link"
            >
              <span>{CONTRACT_ADDRESSES.PYJ_ICO}</span>
              <ExternalLink size={12} />
            </a>
          ) : (
            t('contractPanel.setIcoHint')
          )}
        </span>
      </div>

      {/* Live On-Chain PyjamaICO.token() Verification & Owner */}
      {resolvedStats.icoTokenAddressOnChain && (
        <div className="contract-row">
          <div className="contract-row__head">
            <span>{t('contractPanel.linkedTokenTitle')}</span>
            <span
              className={`badge ${
                resolvedStats.icoTokenAddressMatches === false
                  ? 'badge--error'
                  : resolvedStats.icoTokenAddressMatches === true
                    ? 'badge--live'
                    : 'badge--spec'
              }`}
            >
              {resolvedStats.icoTokenAddressMatches === false
                ? t('badges.mismatch')
                : resolvedStats.icoTokenAddressMatches === true
                  ? t('badges.verifiedMatch')
                  : t('badges.onChain')}
            </span>
          </div>
          <span className="contract-row__addr">{resolvedStats.icoTokenAddressOnChain}</span>
          {resolvedStats.icoOwnerAddress && (
            <span
              style={{
                marginTop: 4,
                fontSize: '0.78rem',
                color: 'var(--text-muted)',
                display: 'flex',
                alignItems: 'center',
                gap: 6,
                flexWrap: 'wrap',
              }}
            >
              <span>{t('contractPanel.icoOwnerLabel')}</span>
              <span className="mono ltr-isolate">{shortenAddress(resolvedStats.icoOwnerAddress)}</span>
            </span>
          )}
        </div>
      )}

      <ul className="checklist">
        <li>
          <ShieldCheck size={16} className="checklist__dot" />
          <span>{t('contractPanel.checkSepolia', { chainId: SEPOLIA_CONFIG.chainId })}</span>
        </li>
        <li>
          <CheckCircle2 size={16} className="checklist__dot" />
          <span>
            {t('contractPanel.checkFormulaLabel')}{' '}
            <code className="mono ltr-isolate">(msg.value * 1e18) / pricePerTokenWei</code>.
          </span>
        </li>
        <li>
          <CheckCircle2 size={16} className="checklist__dot" />
          <span>
            {t('contractPanel.checkInventoryBefore')}
            <code className="mono ltr-isolate">token.balanceOf(icoAddress)</code>
            {t('contractPanel.checkInventoryMiddle')}
            <code className="mono ltr-isolate">endTime()</code>.
          </span>
        </li>
        <li>
          <CheckCircle2 size={16} className="checklist__dot" />
          <span>{t('contractPanel.checkNonCustodial')}</span>
        </li>
      </ul>
    </aside>
  );
}

export default function Dashboard({ activeTab, onSelectTab, wallet }) {
  const { t } = useLanguage();
  const {
    account,
    chainId,
    isConnected,
    isSepolia,
    isRefreshing,
    walletError,
    setWalletError,
    tokenReadError,
    icoReadError,
    ethBalance,
    resolvedStats,
    connect,
    switchToSepolia,
    refreshBlockchainData,
  } = wallet;

  const contractsPending = !resolvedStats.isTokenConfigured || !resolvedStats.isIcoConfigured;

  return (
    <div className="dashboard-stack">
      {/* Global Wallet Error Banner */}
      {walletError && (
        <div className="banner banner--error" role="alert">
          <div className="banner__content">
            <AlertTriangle size={18} className="banner__icon" />
            <div>
              <p className="banner__title">{t('dashboard.walletNotification')}</p>
              <p className="banner__text">{walletError}</p>
            </div>
          </div>
          <button
            type="button"
            className="btn btn--ghost btn--sm"
            onClick={() => setWalletError(null)}
          >
            {t('dashboard.dismiss')}
          </button>
        </div>
      )}

      {/* Explicit Live Contract Read Error Banner */}
      {(tokenReadError || icoReadError) && (
        <div className="banner banner--error" role="alert">
          <div className="banner__content">
            <AlertTriangle size={18} className="banner__icon" />
            <div>
              <p className="banner__title">{t('dashboard.liveReadErrorTitle')}</p>
              {tokenReadError && <p className="banner__text">{tokenReadError}</p>}
              {icoReadError && <p className="banner__text">{icoReadError}</p>}
            </div>
          </div>
          <button
            type="button"
            className="btn btn--ghost btn--sm"
            onClick={() => refreshBlockchainData()}
            disabled={isRefreshing}
          >
            <RefreshCw size={14} className={isRefreshing ? 'spin' : ''} />
            <span>{t('dashboard.retry')}</span>
          </button>
        </div>
      )}

      {/* PyjamaICO.token() vs PYJ_TOKEN Mismatch Alert */}
      {resolvedStats.tokenAddressMismatchError && (
        <div className="banner banner--error" role="alert">
          <div className="banner__content">
            <AlertTriangle size={18} className="banner__icon" />
            <div>
              <p className="banner__title">{t('dashboard.tokenMismatchTitle')}</p>
              <p className="banner__text">{resolvedStats.tokenAddressMismatchError}</p>
            </div>
          </div>
        </div>
      )}

      {/* Wrong Network Guard Banner */}
      {isConnected && !isSepolia && (
        <div className="banner banner--warning" role="alert">
          <div className="banner__content">
            <AlertTriangle size={18} className="banner__icon" />
            <div>
              <p className="banner__title">
                {t('dashboard.unsupportedNetworkTitle', { chainId })}
              </p>
              <p className="banner__text">{t('dashboard.unsupportedNetworkDesc')}</p>
            </div>
          </div>
          <button
            type="button"
            className="btn btn--warning btn--sm"
            onClick={switchToSepolia}
          >
            {t('wallet.switchToSepolia')}
          </button>
        </div>
      )}

      {/* Explicit Placeholder vs Live Data Banner */}
      {contractsPending && (
        <div className="banner banner--info">
          <div className="banner__content">
            <Info size={18} className="banner__icon" />
            <div>
              <p className="banner__title">{t('dashboard.placeholderBannerTitle')}</p>
              <p className="banner__text">
                {t('dashboard.placeholderBannerBefore')}
                <strong>{t('dashboard.placeholderBannerHighlight')}</strong>
                {t('dashboard.placeholderBannerMiddle')}
                <code className="ltr-isolate">PYJ_TOKEN</code>
                {t('dashboard.placeholderBannerAnd')}
                <code className="ltr-isolate">PYJ_ICO</code>
                {t('dashboard.placeholderBannerAfter')}
                <code className="ltr-isolate">src/config/contracts.js</code>.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* DASHBOARD VIEW */}
      {activeTab === 'dashboard' && (
        <>
          {/* Hero + Live Wallet Overview */}
          <section className="glass-card hero-card" aria-label={t('dashboard.overviewAria')}>
            <div className="hero-grid">
              <div>
                <div className="hero__eyebrow">
                  <Sparkles size={13} />
                  <span>{t('dashboard.heroEyebrow')}</span>
                </div>
                <h1 className="hero__title text-gradient">
                  {t('dashboard.heroTitle')}
                </h1>
                <p className="hero__desc">{t('dashboard.heroDesc')}</p>

                <div className="hero__cta-row">
                  <button
                    type="button"
                    className="btn btn--primary"
                    onClick={() => onSelectTab('ico')}
                  >
                    <span>{t('dashboard.buyPyjCta')}</span>
                    <ArrowRight size={16} className="rtl-flip" />
                  </button>

                  {!isConnected ? (
                    <button
                      type="button"
                      className="btn btn--secondary"
                      onClick={connect}
                    >
                      <Wallet size={16} />
                      <span>{t('dashboard.connectMetaMaskCta')}</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="btn btn--ghost"
                      onClick={() => onSelectTab('transactions')}
                    >
                      <span>{t('dashboard.viewTransactionsCta')}</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Live Wallet Balances Box */}
              <div className="wallet-overview">
                <div className="wallet-overview__header">
                  <span className="wallet-overview__title">
                    {t('dashboard.walletBalancesTitle')}
                  </span>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span
                      className={`badge ${
                        isConnected && isSepolia ? 'badge--live' : 'badge--placeholder'
                      }`}
                    >
                      {isConnected
                        ? isSepolia
                          ? t('badges.liveSepolia')
                          : t('badges.wrongNetwork')
                        : t('badges.disconnected')}
                    </span>

                    {isConnected && isSepolia && (
                      <button
                        type="button"
                        className="icon-btn"
                        onClick={() => refreshBlockchainData()}
                        disabled={isRefreshing}
                        title={t('dashboard.refreshBalancesTitle')}
                        aria-label={t('dashboard.refreshBalancesAria')}
                      >
                        <RefreshCw size={13} className={isRefreshing ? 'spin' : ''} />
                      </button>
                    )}
                  </div>
                </div>

                <div className="balance-tiles">
                  {/* PYJ Token Balance */}
                  <div className="balance-tile balance-tile--accent">
                    <div className="balance-tile__label">
                      <span>{t('dashboard.pyjBalanceLabel')}</span>
                      <span className="mono ltr-isolate">{resolvedStats.tokenSymbol}</span>
                    </div>
                    <div className="balance-tile__value">
                      {!isConnected || !isSepolia || !resolvedStats.isTokenConfigured
                        ? '—'
                        : tokenReadError
                          ? t('dashboard.errorShort')
                          : resolvedStats.pyjBalance !== null
                            ? formatDecimalDisplay(resolvedStats.pyjBalance, 4)
                            : '—'}
                    </div>
                    <span className="balance-tile__sub">
                      {!isConnected
                        ? t('dashboard.connectWalletToQuery')
                        : !isSepolia
                          ? t('dashboard.switchToSepoliaShort')
                          : !resolvedStats.isTokenConfigured
                            ? t('dashboard.awaitingPyjAddress')
                            : tokenReadError
                              ? t('dashboard.tokenReadFailed')
                              : t('dashboard.liveErc20Balance')}
                    </span>
                  </div>

                  {/* Live Sepolia ETH Balance */}
                  <div className="balance-tile">
                    <div className="balance-tile__label">
                      <span>{t('dashboard.ethBalanceLabel')}</span>
                      <span className="mono ltr-isolate">ETH</span>
                    </div>
                    <div className="balance-tile__value">
                      {isConnected && isSepolia && ethBalance !== null
                        ? formatDecimalDisplay(ethBalance, 4)
                        : '—'}
                    </div>
                    <span className="balance-tile__sub">
                      {isConnected && isSepolia
                        ? t('dashboard.liveSepoliaRpcBalance')
                        : isConnected
                          ? t('dashboard.switchToSepoliaShort')
                          : t('dashboard.connectWalletToQuery')}
                    </span>
                  </div>
                </div>

                <div className="wallet-overview__footer">
                  <span>
                    {isConnected ? (
                      <>
                        {t('dashboard.accountLabel')}{' '}
                        <strong
                          className="mono ltr-isolate"
                          style={{ color: 'var(--text-primary)' }}
                        >
                          {shortenAddress(account)}
                        </strong>
                      </>
                    ) : (
                      t('dashboard.noWalletConnected')
                    )}
                  </span>
                  <span>
                    {t('dashboard.chainIdLabel')}{' '}
                    <span className="mono ltr-isolate">
                      {isConnected ? chainId : SEPOLIA_CONFIG.chainId}
                    </span>
                  </span>
                </div>
              </div>
            </div>
          </section>

          {/* Token & ICO Metrics */}
          <TokenStats stats={resolvedStats} />

          {/* ICO Purchase + Contract Verification Split */}
          <div className="content-split">
            <ICOPurchase wallet={wallet} />
            <ContractStatusPanel resolvedStats={resolvedStats} />
          </div>

          {/* On-Chain Activity */}
          <TransactionHistory wallet={wallet} />
        </>
      )}

      {/* DEDICATED ICO VIEW */}
      {activeTab === 'ico' && (
        <>
          <TokenStats stats={resolvedStats} />
          <div className="content-split">
            <ICOPurchase wallet={wallet} />
            <ContractStatusPanel resolvedStats={resolvedStats} />
          </div>
        </>
      )}

      {/* DEDICATED TRANSACTIONS VIEW */}
      {activeTab === 'transactions' && (
        <TransactionHistory wallet={wallet} />
      )}
    </div>
  );
}
