import { useEffect, useMemo, useState } from 'react';
import { formatEther } from 'ethers';
import {
  AlertCircle,
  ArrowDown,
  CheckCircle2,
  ExternalLink,
  Info,
  Loader2,
  Sparkles,
  Wallet,
} from 'lucide-react';
import { useLanguage } from '../i18n/LanguageContext';
import {
  calculateTokenAmountFromEth,
  calculateTokensPerEthRaw,
  formatDecimalDisplay,
  formatWeb3Error,
  getEtherscanUrl,
} from '../services/web3Service';

const QUICK_ETH_PRESETS = ['0.01', '0.05', '0.1', '0.25'];
const GAS_RESERVE_WEI = 2000000000000000n; // 0.002 ETH gas buffer for MAX fill

function getIcoSourceBadge(source, isIcoEnded, t) {
  if (source === 'live' && isIcoEnded) {
    return { className: 'badge--error', label: t('badges.icoEnded') };
  }
  switch (source) {
    case 'live':
      return { className: 'badge--live', label: t('badges.liveOnChain') };
    case 'error':
      return { className: 'badge--error', label: t('badges.readError') };
    case 'disconnected':
      return { className: 'badge--spec', label: t('badges.connectSepolia') };
    default:
      return { className: 'badge--placeholder', label: t('badges.demoPlaceholder') };
  }
}

export default function ICOPurchase({ wallet }) {
  const { t } = useLanguage();
  const {
    isConnected,
    isSepolia,
    isConnecting,
    isSwitchingNetwork,
    ethBalanceWei,
    ethBalance,
    icoReadError,
    resolvedStats,
    connect,
    switchToSepolia,
    buyPyj,
  } = wallet;

  const [ethInput, setEthInput] = useState('');
  const [nowSeconds, setNowSeconds] = useState(() => Math.floor(Date.now() / 1000));
  const [txState, setTxState] = useState({
    status: 'idle', // idle | signing | pending | success | error
    hash: null,
    messageKey: null,
    messageParams: null,
    rawError: null,
  });

  // Keep blockchain-adjusted clock ticking to enforce endTime accurately
  useEffect(() => {
    const timer = setInterval(() => {
      setNowSeconds(Math.floor(Date.now() / 1000));
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const currentChainSeconds = nowSeconds + (resolvedStats.chainClockOffsetSec || 0);
  const isIcoEnded =
    resolvedStats.icoEndTime !== null &&
    resolvedStats.icoEndTime !== undefined &&
    currentChainSeconds >= resolvedStats.icoEndTime;

  const hasTokenAddressMismatch = resolvedStats.icoTokenAddressMatches === false;
  const isInventoryDepleted =
    resolvedStats.remainingInventoryWei !== null && resolvedStats.remainingInventoryWei === 0n;

  // Exact BigInt purchase preview matching Solidity: (msg.value * 1e18) / pricePerTokenWei
  const calculation = useMemo(() => {
    if (ethInput.trim() === '') return null;
    return calculateTokenAmountFromEth(
      ethInput,
      resolvedStats.pricePerTokenWei,
      resolvedStats.tokenDecimals
    );
  }, [ethInput, resolvedStats.pricePerTokenWei, resolvedStats.tokenDecimals]);

  const calculatedPyjRaw = calculation ? calculation.tokenAmountRaw : '0';
  const calculatedPyjDisplay = calculation
    ? formatDecimalDisplay(calculation.tokenAmountRaw, 4)
    : '0';

  // Exact BigInt rate for 1 ETH (consistent with buy preview & TokenStats)
  const tokensPerEthRaw = useMemo(
    () => calculateTokensPerEthRaw(resolvedStats.pricePerTokenWei, resolvedStats.tokenDecimals),
    [resolvedStats.pricePerTokenWei, resolvedStats.tokenDecimals]
  );
  const tokensPerEthDisplay =
    tokensPerEthRaw !== null ? formatDecimalDisplay(tokensPerEthRaw, 4) : '—';

  const hasInsufficientInventory = Boolean(
    isInventoryDepleted ||
      (calculation &&
        resolvedStats.remainingInventoryWei !== null &&
        calculation.tokenAmountWei > resolvedStats.remainingInventoryWei)
  );

  // Real-time BigInt-safe validation (localized)
  const validation = useMemo(() => {
    if (icoReadError) {
      return { valid: false, message: t('ico.valReadError'), severity: 'error' };
    }

    if (hasTokenAddressMismatch) {
      return { valid: false, message: t('ico.valTokenMismatch'), severity: 'error' };
    }

    if (isIcoEnded) {
      return { valid: false, message: t('ico.valIcoEnded'), severity: 'error' };
    }

    if (isInventoryDepleted) {
      return { valid: false, message: t('ico.valInventoryDepleted'), severity: 'error' };
    }

    if (ethInput.trim() === '') {
      return { valid: false, message: '', severity: 'none' };
    }

    if (resolvedStats.pricePerTokenWei === null) {
      return { valid: false, message: t('ico.valConnectForPrice'), severity: 'warning' };
    }

    if (!calculation) {
      return { valid: false, message: t('ico.valInvalidDecimals'), severity: 'error' };
    }

    if (calculation.ethWei <= 0n) {
      return { valid: false, message: t('ico.valPositiveAmount'), severity: 'error' };
    }

    if (calculation.tokenAmountWei === 0n) {
      return { valid: false, message: t('ico.valTooSmall'), severity: 'warning' };
    }

    if (
      isConnected &&
      isSepolia &&
      ethBalanceWei !== null &&
      calculation.ethWei > ethBalanceWei
    ) {
      return {
        valid: false,
        message: t('ico.valInsufficientEth', {
          balance: formatDecimalDisplay(ethBalance, 4),
        }),
        severity: 'error',
      };
    }

    if (
      resolvedStats.remainingInventoryWei !== null &&
      calculation.tokenAmountWei > resolvedStats.remainingInventoryWei
    ) {
      return {
        valid: false,
        message: t('ico.valExceedsInventory', {
          requested: calculatedPyjDisplay,
          remaining: formatDecimalDisplay(resolvedStats.remainingInventory, 4),
          symbol: resolvedStats.tokenSymbol,
        }),
        severity: 'error',
      };
    }

    return { valid: true, message: '', severity: 'none' };
  }, [
    icoReadError,
    hasTokenAddressMismatch,
    isIcoEnded,
    isInventoryDepleted,
    ethInput,
    resolvedStats.pricePerTokenWei,
    resolvedStats.remainingInventoryWei,
    resolvedStats.remainingInventory,
    resolvedStats.tokenSymbol,
    calculation,
    isConnected,
    isSepolia,
    ethBalanceWei,
    ethBalance,
    calculatedPyjDisplay,
    t,
  ]);

  const handleInputChange = (e) => {
    const raw = e.target.value;
    if (raw === '' || /^\d*(\.\d{0,18})?$/.test(raw)) {
      setEthInput(raw);
      if (txState.status === 'error' || txState.status === 'success') {
        setTxState({
          status: 'idle',
          hash: null,
          messageKey: null,
          messageParams: null,
          rawError: null,
        });
      }
    }
  };

  const handleMaxFill = () => {
    if (ethBalanceWei === null || ethBalanceWei <= GAS_RESERVE_WEI) return;
    const spendableWei = ethBalanceWei - GAS_RESERVE_WEI;
    const formatted = formatEther(spendableWei);
    const [intPart, fracPart = ''] = formatted.split('.');
    const truncated = fracPart ? `${intPart}.${fracPart.slice(0, 6).replace(/0+$/, '')}` : intPart;
    setEthInput(truncated.endsWith('.') ? intPart : truncated);
  };

  const isSubmitting = txState.status === 'signing' || txState.status === 'pending';

  const canBuy =
    isConnected &&
    isSepolia &&
    resolvedStats.isIcoConfigured &&
    !icoReadError &&
    !hasTokenAddressMismatch &&
    !isIcoEnded &&
    !hasInsufficientInventory &&
    validation.valid &&
    !isSubmitting;

  const handlePurchase = async (e) => {
    e.preventDefault();
    if (!canBuy) return;

    setTxState({
      status: 'signing',
      hash: null,
      messageKey: 'ico.txSigningMsg',
      messageParams: null,
      rawError: null,
    });

    try {
      const { tx, ethPaidRaw, tokensReceivedRaw } = await buyPyj(
        ethInput.trim(),
        calculatedPyjRaw,
        (txHash) => {
          setTxState({
            status: 'pending',
            hash: txHash,
            messageKey: 'ico.txPendingMsg',
            messageParams: null,
            rawError: null,
          });
        }
      );

      setTxState({
        status: 'success',
        hash: tx.hash,
        messageKey: 'ico.txSuccessMsg',
        messageParams: {
          tokens: formatDecimalDisplay(tokensReceivedRaw, 4),
          symbol: resolvedStats.tokenSymbol,
          eth: formatDecimalDisplay(ethPaidRaw, 6),
        },
        rawError: null,
      });
      setEthInput('');
    } catch (error) {
      setTxState({
        status: 'error',
        hash: null,
        messageKey: null,
        messageParams: null,
        rawError: error,
      });
    }
  };

  const sourceBadge = getIcoSourceBadge(resolvedStats.icoPriceSource, isIcoEnded, t);

  const buyButtonLabel = (() => {
    if (isSubmitting) {
      return txState.status === 'signing' ? t('ico.btnSigning') : t('ico.btnPending');
    }
    if (!isConnected) return t('ico.btnDisconnected');
    if (!isSepolia) return t('ico.btnWrongNetwork');
    if (!resolvedStats.isIcoConfigured) return t('ico.btnAwaitingIco');
    if (icoReadError) return t('ico.btnReadError');
    if (hasTokenAddressMismatch) return t('ico.btnMismatch');
    if (isIcoEnded) return t('ico.btnEnded');
    if (hasInsufficientInventory) return t('ico.btnInsufficientInventory');
    return t('ico.btnBuy');
  })();

  const txNoticeMessage =
    txState.status === 'error' && txState.rawError
      ? formatWeb3Error(txState.rawError, t)
      : txState.messageKey
        ? t(txState.messageKey, txState.messageParams)
        : '';

  return (
    <section className="glass-card ico-card" aria-label={t('ico.ariaLabel')}>
      <div className="ico-card__header">
        <div>
          <h2 className="section-title">{t('ico.title')}</h2>
          <p className="section-subtitle">{t('ico.subtitle')}</p>
        </div>
        <span className={`badge ${sourceBadge.className}`}>
          {sourceBadge.label}
        </span>
      </div>

      {/* Current Token Price Strip */}
      <div className="ico-price-strip">
        <span className="ico-price-strip__label">{t('ico.currentPriceLabel')}</span>
        <span className="ico-price-strip__value">
          {resolvedStats.icoPriceEth !== null
            ? `1 ${resolvedStats.tokenSymbol} = ${formatDecimalDisplay(resolvedStats.icoPriceEth, 8)} ETH`
            : resolvedStats.icoPriceSource === 'error'
              ? t('ico.priceReadFailed')
              : t('ico.connectOnSepolia')}
        </span>
      </div>

      <form onSubmit={handlePurchase} noValidate>
        {/* ETH Input Box */}
        <div
          className={`input-box ${
            validation.severity === 'error' ? 'input-box--error' : ''
          }`}
        >
          <div className="input-box__top">
            <span>{t('ico.youPay')}</span>
            <span>
              {t('ico.balanceLabel')}{' '}
              <strong className="mono ltr-isolate">
                {isConnected && isSepolia && ethBalance !== null
                  ? `${formatDecimalDisplay(ethBalance, 4)} ETH`
                  : isConnected && !isSepolia
                    ? t('dashboard.switchToSepoliaShort')
                    : t('ico.notConnected')}
              </strong>
            </span>
          </div>

          <div className="input-box__row">
            <input
              id="eth-amount-input"
              type="text"
              inputMode="decimal"
              className="amount-input"
              placeholder="0.00"
              value={ethInput}
              onChange={handleInputChange}
              disabled={isSubmitting || isIcoEnded || isInventoryDepleted}
              aria-label={t('ico.ethInputAria')}
            />
            <span className="token-chip token-chip--eth ltr-isolate">ETH</span>
          </div>

          <div className="preset-row">
            {QUICK_ETH_PRESETS.map((preset) => (
              <button
                key={preset}
                type="button"
                className="preset-chip"
                onClick={() => setEthInput(preset)}
                disabled={isSubmitting || isIcoEnded || isInventoryDepleted}
              >
                {preset} ETH
              </button>
            ))}
            {isConnected &&
              isSepolia &&
              ethBalanceWei !== null &&
              ethBalanceWei > GAS_RESERVE_WEI && (
                <button
                  type="button"
                  className="preset-chip"
                  onClick={handleMaxFill}
                  disabled={isSubmitting || isIcoEnded || isInventoryDepleted}
                >
                  {t('ico.max')}
                </button>
              )}
          </div>
        </div>

        <div className="swap-divider" aria-hidden="true">
          <span className="swap-divider__badge">
            <ArrowDown size={16} />
          </span>
        </div>

        {/* Auto-calculated PYJ Output (Exact BigInt Solidity Math) */}
        <div className="output-box">
          <div className="input-box__top">
            <span>{t('ico.youReceive')}</span>
            <span>
              {resolvedStats.icoPriceSource === 'live'
                ? t('ico.sourceLive')
                : resolvedStats.icoPriceSource === 'error'
                  ? t('ico.sourceError')
                  : resolvedStats.icoPriceSource === 'disconnected'
                    ? t('ico.sourceDisconnected')
                    : t('ico.sourcePlaceholder')}
            </span>
          </div>
          <div className="input-box__row">
            <span className="output-value" aria-live="polite">
              {calculatedPyjDisplay}
            </span>
            <span className="token-chip ltr-isolate">
              <Sparkles size={14} />
              <span>{resolvedStats.tokenSymbol}</span>
            </span>
          </div>
        </div>

        {/* Inline Validation Message */}
        {validation.message && (
          <p
            className={`validation-msg ${
              validation.severity === 'error' ? 'validation-msg--error' : ''
            }`}
            role="alert"
          >
            <AlertCircle size={15} />
            <span>{validation.message}</span>
          </p>
        )}

        {/* Placeholder Contract Readiness Notice */}
        {!resolvedStats.isIcoConfigured && (
          <p className="validation-msg" style={{ color: 'var(--violet-300)' }}>
            <Info size={15} />
            <span>
              {t('ico.previewNoticeBefore')}
              <code className="ltr-isolate">PYJ_ICO</code>
              {t('ico.previewNoticeMiddle')}
              <code className="ltr-isolate">src/config/contracts.js</code>
              {t('ico.previewNoticeAfter')}
            </span>
          </p>
        )}

        {/* Order Summary */}
        <div className="ico-summary">
          <div className="ico-summary__row">
            <span>{t('ico.summaryNetwork')}</span>
            <strong className="ltr-isolate">{t('ico.summaryNetworkValue')}</strong>
          </div>
          <div className="ico-summary__row">
            <span>{t('ico.summaryRate')}</span>
            <strong className="mono ltr-isolate">
              1 ETH = {tokensPerEthDisplay} {resolvedStats.tokenSymbol}
            </strong>
          </div>
          <div className="ico-summary__row">
            <span>{t('ico.summaryInventory')}</span>
            <strong className="mono ltr-isolate">
              {resolvedStats.remainingInventory !== null
                ? `${formatDecimalDisplay(resolvedStats.remainingInventory, 4)} ${resolvedStats.tokenSymbol}`
                : resolvedStats.icoPriceSource === 'error'
                  ? t('stats.readErrorValue')
                  : '—'}
            </strong>
          </div>
          <div className="ico-summary__row">
            <span>{t('ico.summaryMethod')}</span>
            <strong>{t('ico.summaryMethodValue')}</strong>
          </div>
        </div>

        {/* Primary Buy PYJ CTA */}
        <button
          type="submit"
          className="btn btn--primary btn--lg btn--full"
          disabled={!canBuy}
        >
          {isSubmitting ? (
            <Loader2 size={18} className="spin" />
          ) : (
            <Sparkles size={18} />
          )}
          <span>{buyButtonLabel}</span>
        </button>

        {/* Secondary Convenience Action for Disconnected / Wrong Network */}
        {!isConnected && (
          <button
            type="button"
            className="btn btn--secondary btn--full"
            style={{ marginTop: 10 }}
            onClick={connect}
            disabled={isConnecting}
          >
            {isConnecting ? (
              <>
                <Loader2 size={16} className="spin" />
                <span>{t('wallet.connecting')}</span>
              </>
            ) : (
              <>
                <Wallet size={16} />
                <span>{t('ico.connectMetaMaskBtn')}</span>
              </>
            )}
          </button>
        )}

        {isConnected && !isSepolia && (
          <button
            type="button"
            className="btn btn--warning btn--full"
            style={{ marginTop: 10 }}
            onClick={switchToSepolia}
            disabled={isSwitchingNetwork}
          >
            {isSwitchingNetwork ? (
              <>
                <Loader2 size={16} className="spin" />
                <span>{t('wallet.switchingToSepolia')}</span>
              </>
            ) : (
              <span>{t('ico.switchNetworkBtn')}</span>
            )}
          </button>
        )}
      </form>

      {/* Transaction Lifecycle Notification */}
      {txState.status !== 'idle' && (
        <div
          className={`tx-notice ${
            txState.status === 'success'
              ? 'tx-notice--success'
              : txState.status === 'error'
                ? 'tx-notice--error'
                : 'tx-notice--pending'
          }`}
          role="status"
        >
          {txState.status === 'success' ? (
            <CheckCircle2
              size={18}
              style={{ color: 'var(--emerald-400)', flexShrink: 0, marginTop: 2 }}
            />
          ) : txState.status === 'error' ? (
            <AlertCircle
              size={18}
              style={{ color: 'var(--rose-400)', flexShrink: 0, marginTop: 2 }}
            />
          ) : (
            <Loader2
              size={18}
              className="spin"
              style={{ color: 'var(--violet-300)', flexShrink: 0, marginTop: 2 }}
            />
          )}

          <div>
            <p>{txNoticeMessage}</p>
            {txState.hash && (
              <a
                href={getEtherscanUrl('tx', txState.hash)}
                target="_blank"
                rel="noopener noreferrer"
                className="tx-notice__link"
              >
                <span>{t('ico.viewTxEtherscan')}</span>
                <ExternalLink size={13} />
              </a>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
