import { useEffect, useState } from 'react';
import { Clock, Coins, Layers, Tag } from 'lucide-react';
import { useLanguage } from '../i18n/LanguageContext';
import { calculateTokensPerEthRaw, formatDecimalDisplay } from '../services/web3Service';

function getTimeRemaining(endTimeSeconds, clockOffsetSeconds = 0) {
  if (endTimeSeconds === null || endTimeSeconds === undefined) {
    return null;
  }
  const nowChainSeconds = Math.floor(Date.now() / 1000) + clockOffsetSeconds;
  const diff = Math.max(0, endTimeSeconds - nowChainSeconds);

  const days = Math.floor(diff / 86400);
  const hours = Math.floor((diff % 86400) / 3600);
  const minutes = Math.floor((diff % 3600) / 60);
  const seconds = diff % 60;

  return {
    expired: diff === 0,
    days: String(days).padStart(2, '0'),
    hours: String(hours).padStart(2, '0'),
    minutes: String(minutes).padStart(2, '0'),
    seconds: String(seconds).padStart(2, '0'),
  };
}

function getSourceBadge(source, t, specKey = 'badges.tokenSpec') {
  switch (source) {
    case 'live':
      return { className: 'badge--live', label: t('badges.liveOnChain') };
    case 'error':
      return { className: 'badge--error', label: t('badges.readError') };
    case 'disconnected':
      return { className: 'badge--spec', label: t('badges.connectSepolia') };
    case 'placeholder':
      return { className: 'badge--placeholder', label: t('badges.demoPlaceholder') };
    default:
      return { className: 'badge--spec', label: t(specKey) };
  }
}

export default function TokenStats({ stats }) {
  const { t } = useLanguage();
  const [countdown, setCountdown] = useState(() =>
    getTimeRemaining(stats.icoEndTime, stats.chainClockOffsetSec)
  );

  useEffect(() => {
    setCountdown(getTimeRemaining(stats.icoEndTime, stats.chainClockOffsetSec));
    if (stats.icoEndTime === null || stats.icoEndTime === undefined) return undefined;

    const timer = setInterval(() => {
      setCountdown(getTimeRemaining(stats.icoEndTime, stats.chainClockOffsetSec));
    }, 1000);
    return () => clearInterval(timer);
  }, [stats.icoEndTime, stats.chainClockOffsetSec]);

  const tokensPerEthRaw = calculateTokensPerEthRaw(stats.pricePerTokenWei, stats.tokenDecimals);
  const tokensPerEthDisplay =
    tokensPerEthRaw !== null ? formatDecimalDisplay(tokensPerEthRaw, 4) : '—';

  const tokenBadge = getSourceBadge(stats.totalSupplySource, t, 'badges.tokenSpec');
  const supplyBadge = getSourceBadge(stats.totalSupplySource, t, 'badges.fixedSupply');
  const priceBadge = getSourceBadge(stats.icoPriceSource, t, 'badges.demoPlaceholder');
  const timeBadge =
    stats.icoEndTimeSource === 'live' && countdown?.expired
      ? { className: 'badge--error', label: t('badges.icoEnded') }
      : getSourceBadge(stats.icoEndTimeSource, t, 'badges.demoPlaceholder');

  return (
    <section aria-label={t('stats.ariaLabel')}>
      <div className="section-header">
        <div>
          <h2 className="section-title">{t('stats.title')}</h2>
          <p className="section-subtitle">{t('stats.subtitle')}</p>
        </div>
      </div>

      <div className="stats-grid">
        {/* Card 1: Token Identity */}
        <article className="glass-card glass-card--interactive stat-card">
          <div className="stat-card__top">
            <span className="stat-card__icon">
              <Coins size={19} />
            </span>
            <span className={`badge ${tokenBadge.className}`}>
              {tokenBadge.label}
            </span>
          </div>
          <div>
            <p className="stat-card__label">{t('stats.tokenIdentity')}</p>
            <p className="stat-card__value">{stats.tokenName}</p>
          </div>
          <div className="stat-card__meta">
            <span>
              {t('stats.symbolLabel')}{' '}
              <strong className="mono ltr-isolate">{stats.tokenSymbol}</strong>
            </span>
            <span>
              ERC-20 ({t('stats.decimalsSuffix', { decimals: stats.tokenDecimals })})
            </span>
          </div>
        </article>

        {/* Card 2: Total Supply & ICO Inventory */}
        <article className="glass-card glass-card--interactive stat-card">
          <div className="stat-card__top">
            <span className="stat-card__icon">
              <Layers size={19} />
            </span>
            <span className={`badge ${supplyBadge.className}`}>
              {supplyBadge.label}
            </span>
          </div>
          <div>
            <p className="stat-card__label">{t('stats.totalSupply')}</p>
            <p className="stat-card__value mono ltr-isolate">
              {stats.totalSupply !== null
                ? `${formatDecimalDisplay(stats.totalSupply, 4)} ${stats.tokenSymbol}`
                : t('stats.unavailable')}
            </p>
          </div>
          <div className="stat-card__meta">
            {stats.remainingInventory !== null ? (
              <span>
                {t('stats.icoInventoryLabel')}{' '}
                <strong className="mono ltr-isolate">
                  {formatDecimalDisplay(stats.remainingInventory, 4)} {stats.tokenSymbol}
                </strong>
                {stats.tokensSold !== null && (
                  <>
                    {' '}· {t('stats.soldLabel')}{' '}
                    <strong className="mono ltr-isolate">
                      {formatDecimalDisplay(stats.tokensSold, 4)}
                    </strong>
                  </>
                )}
              </span>
            ) : stats.icoPriceSource === 'error' ? (
              <span style={{ color: 'var(--rose-400)' }}>{t('stats.inventoryReadFailed')}</span>
            ) : stats.icoPriceSource === 'disconnected' ? (
              <span>{t('stats.connectForInventory')}</span>
            ) : (
              <span>{t('stats.awaitingLiveIco')}</span>
            )}
          </div>
        </article>

        {/* Card 3: ICO Price */}
        <article className="glass-card glass-card--interactive stat-card">
          <div className="stat-card__top">
            <span className="stat-card__icon">
              <Tag size={19} />
            </span>
            <span className={`badge ${priceBadge.className}`}>
              {priceBadge.label}
            </span>
          </div>
          <div>
            <p className="stat-card__label">{t('stats.icoTokenPrice')}</p>
            <p className="stat-card__value mono ltr-isolate">
              {stats.icoPriceEth !== null
                ? `${formatDecimalDisplay(stats.icoPriceEth, 8)} ETH`
                : stats.icoPriceSource === 'error'
                  ? t('stats.readErrorValue')
                  : '—'}
            </p>
          </div>
          <div className="stat-card__meta">
            <span>{t('stats.rateLabel')}</span>
            <span className="mono ltr-isolate">
              1 ETH = {tokensPerEthDisplay} {stats.tokenSymbol}
            </span>
          </div>
        </article>

        {/* Card 4: ICO Remaining Time */}
        <article className="glass-card glass-card--interactive stat-card">
          <div className="stat-card__top">
            <span className="stat-card__icon">
              <Clock size={19} />
            </span>
            <span className={`badge ${timeBadge.className}`}>
              {timeBadge.label}
            </span>
          </div>
          <div>
            <p className="stat-card__label">{t('stats.icoRemainingTime')}</p>
            {stats.icoEndTimeSource === 'error' ? (
              <p className="stat-card__value" style={{ color: 'var(--rose-400)' }}>
                {t('stats.readErrorValue')}
              </p>
            ) : countdown === null ? (
              <p className="stat-card__value mono">—</p>
            ) : countdown.expired ? (
              <p className="stat-card__value">{t('stats.icoEnded')}</p>
            ) : (
              <div className="countdown-row" aria-label={t('stats.countdownAria')}>
                <div className="countdown-box">
                  <span className="countdown-box__num">{countdown.days}</span>
                  <span className="countdown-box__unit">{t('stats.days')}</span>
                </div>
                <div className="countdown-box">
                  <span className="countdown-box__num">{countdown.hours}</span>
                  <span className="countdown-box__unit">{t('stats.hours')}</span>
                </div>
                <div className="countdown-box">
                  <span className="countdown-box__num">{countdown.minutes}</span>
                  <span className="countdown-box__unit">{t('stats.minutes')}</span>
                </div>
                <div className="countdown-box">
                  <span className="countdown-box__num">{countdown.seconds}</span>
                  <span className="countdown-box__unit">{t('stats.seconds')}</span>
                </div>
              </div>
            )}
          </div>
        </article>
      </div>
    </section>
  );
}
