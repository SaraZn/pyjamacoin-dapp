import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowUpRight,
  ExternalLink,
  FileCode2,
  History,
  Loader2,
  RefreshCw,
  Wallet,
} from 'lucide-react';
import { useLanguage } from '../i18n/LanguageContext';
import {
  formatDecimalDisplay,
  getEtherscanUrl,
  shortenAddress,
} from '../services/web3Service';

function formatTimestamp(ms, locale) {
  if (!ms) return '—';
  return new Date(ms).toLocaleString(locale, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function getTxTypeLabel(typeKey, t) {
  if (typeKey === 'icoPurchase') return t('transactions.typeIcoPurchase');
  if (typeKey === 'sendPyj') return t('transactions.typeSendPyj');
  return t('transactions.typeReceivePyj');
}

export default function TransactionHistory({ wallet }) {
  const { t, locale } = useLanguage();
  const {
    account,
    isConnected,
    isSepolia,
    isLoadingTxHistory,
    txHistoryError,
    transactions,
    resolvedStats,
    connect,
    switchToSepolia,
    refreshBlockchainData,
  } = wallet;

  const hasAnyContract = resolvedStats.isTokenConfigured || resolvedStats.isIcoConfigured;

  const feedBadge = (() => {
    if (txHistoryError) return { className: 'badge--error', label: t('badges.queryError') };
    if (hasAnyContract && isConnected && isSepolia) {
      return { className: 'badge--live', label: t('badges.liveFeed') };
    }
    return { className: 'badge--placeholder', label: t('badges.awaitingFeed') };
  })();

  return (
    <section className="glass-card tx-card" aria-label={t('transactions.ariaLabel')}>
      <div className="tx-card__header">
        <div>
          <h2 className="section-title">{t('transactions.title')}</h2>
          <p className="section-subtitle">{t('transactions.subtitle')}</p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <span className={`badge ${feedBadge.className}`}>
            {feedBadge.label}
          </span>

          {isConnected && isSepolia && (
            <button
              type="button"
              className="btn btn--ghost btn--sm"
              onClick={() => refreshBlockchainData()}
              disabled={isLoadingTxHistory}
            >
              <RefreshCw size={14} className={isLoadingTxHistory ? 'spin' : ''} />
              <span>{t('transactions.refresh')}</span>
            </button>
          )}
        </div>
      </div>

      {/* State 1: Wallet not connected */}
      {!isConnected ? (
        <div className="empty-state">
          <span className="empty-state__icon">
            <Wallet size={22} />
          </span>
          <h3 className="empty-state__title">{t('transactions.connectTitle')}</h3>
          <p className="empty-state__desc">{t('transactions.connectDesc')}</p>
          <button
            type="button"
            className="btn btn--secondary btn--sm"
            onClick={connect}
            style={{ marginTop: 6 }}
          >
            {t('transactions.connectBtn')}
          </button>
        </div>
      ) : !isSepolia ? (
        /* State 2: Wrong network */
        <div className="empty-state">
          <span className="empty-state__icon">
            <History size={22} />
          </span>
          <h3 className="empty-state__title">{t('transactions.wrongNetworkTitle')}</h3>
          <p className="empty-state__desc">{t('transactions.wrongNetworkDesc')}</p>
          <button
            type="button"
            className="btn btn--warning btn--sm"
            onClick={switchToSepolia}
            style={{ marginTop: 6 }}
          >
            {t('transactions.switchBtn')}
          </button>
        </div>
      ) : !hasAnyContract ? (
        /* State 3: Placeholder contract addresses not replaced yet */
        <div className="empty-state">
          <span className="empty-state__icon">
            <FileCode2 size={22} />
          </span>
          <h3 className="empty-state__title">{t('transactions.awaitingContractsTitle')}</h3>
          <p className="empty-state__desc">
            {t('transactions.awaitingContractsBefore')}
            <span className="mono ltr-isolate">{shortenAddress(account)}</span>
            {t('transactions.awaitingContractsMiddle')}
            <code className="ltr-isolate">PYJ_TOKEN</code>
            {t('transactions.awaitingContractsAnd')}
            <code className="ltr-isolate">PYJ_ICO</code>
            {t('transactions.awaitingContractsAfter')}
          </p>
          <a
            href={getEtherscanUrl('address', account)}
            target="_blank"
            rel="noopener noreferrer"
            className="btn btn--ghost btn--sm"
            style={{ marginTop: 6 }}
          >
            <span>{t('transactions.inspectWalletEtherscan')}</span>
            <ExternalLink size={14} />
          </a>
        </div>
      ) : isLoadingTxHistory ? (
        /* State 4: Loading live logs */
        <div className="empty-state">
          <span className="empty-state__icon">
            <Loader2 size={22} className="spin" />
          </span>
          <h3 className="empty-state__title">{t('transactions.loadingTitle')}</h3>
          <p className="empty-state__desc">
            {t('transactions.loadingDescPrefix')}
            <span className="mono ltr-isolate">{shortenAddress(account)}</span>.
          </p>
        </div>
      ) : txHistoryError ? (
        /* State 5: Explicit RPC / log query error */
        <div className="empty-state" style={{ borderColor: 'var(--rose-border)' }}>
          <span className="empty-state__icon" style={{ color: 'var(--rose-400)' }}>
            <AlertTriangle size={22} />
          </span>
          <h3 className="empty-state__title">{t('transactions.queryErrorTitle')}</h3>
          <p className="empty-state__desc">{txHistoryError}</p>
          <button
            type="button"
            className="btn btn--ghost btn--sm"
            onClick={() => refreshBlockchainData()}
            style={{ marginTop: 6 }}
          >
            <RefreshCw size={14} />
            <span>{t('transactions.retryQuery')}</span>
          </button>
        </div>
      ) : transactions.length === 0 ? (
        /* State 6: Connected & configured, zero events yet */
        <div className="empty-state">
          <span className="empty-state__icon">
            <History size={22} />
          </span>
          <h3 className="empty-state__title">{t('transactions.emptyTitle')}</h3>
          <p className="empty-state__desc">
            {t('transactions.emptyDescPrefix')}
            <span className="mono ltr-isolate">{shortenAddress(account)}</span>
            {t('transactions.emptyDescSuffix')}
          </p>
        </div>
      ) : (
        /* State 7: Authentic On-Chain Records */
        <div className="tx-table-wrap">
          <table className="tx-table">
            <thead>
              <tr>
                <th>{t('transactions.colType')}</th>
                <th>{t('transactions.colPyjAmount')}</th>
                <th>{t('transactions.colEthPaid')}</th>
                <th>{t('transactions.colStatus')}</th>
                <th>{t('transactions.colTime')}</th>
                <th>{t('transactions.colHash')}</th>
              </tr>
            </thead>
            <tbody>
              {transactions.map((tx) => {
                const isConfirmed = tx.statusKey === 'confirmed';
                return (
                  <tr key={tx.id}>
                    <td>
                      <span
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 8,
                          color: 'var(--text-primary)',
                          fontWeight: 500,
                        }}
                      >
                        {tx.typeKey === 'sendPyj' ? (
                          <ArrowUpRight size={15} style={{ color: 'var(--amber-400)' }} />
                        ) : (
                          <ArrowDownLeft size={15} style={{ color: 'var(--emerald-400)' }} />
                        )}
                        {getTxTypeLabel(tx.typeKey, t)}
                      </span>
                    </td>
                    <td
                      className="mono"
                      style={{ color: 'var(--text-primary)', fontWeight: 600 }}
                    >
                      <span className="ltr-isolate">
                        {tx.tokenAmount !== null
                          ? `${formatDecimalDisplay(tx.tokenAmount, 4)} ${resolvedStats.tokenSymbol}`
                          : '—'}
                      </span>
                    </td>
                    <td className="mono">
                      <span className="ltr-isolate">
                        {tx.ethAmount !== null
                          ? `${formatDecimalDisplay(tx.ethAmount, 6)} ETH`
                          : '—'}
                      </span>
                    </td>
                    <td>
                      <span className={`badge ${isConfirmed ? 'badge--live' : 'badge--error'}`}>
                        {isConfirmed ? t('badges.confirmed') : t('badges.failed')}
                      </span>
                    </td>
                    <td>{formatTimestamp(tx.timestamp, locale)}</td>
                    <td>
                      <a
                        href={getEtherscanUrl('tx', tx.hash)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="tx-hash-link"
                      >
                        <span>{shortenAddress(tx.hash, 8, 6)}</span>
                        <ExternalLink size={13} />
                      </a>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
