import { useState } from 'react';
import {
  AlertTriangle,
  Check,
  Copy,
  ExternalLink,
  Loader2,
  LogOut,
  Wallet,
} from 'lucide-react';
import { SEPOLIA_CONFIG } from '../config/contracts';
import { useLanguage } from '../i18n/LanguageContext';
import { getEtherscanUrl, shortenAddress } from '../services/web3Service';

export default function WalletConnect({
  account,
  chainId,
  isConnected,
  isSepolia,
  isConnecting,
  isSwitchingNetwork,
  onConnect,
  onDisconnect,
  onSwitchToSepolia,
}) {
  const [copied, setCopied] = useState(false);
  const { t } = useLanguage();

  const handleCopyAddress = async () => {
    if (!account) return;
    try {
      await navigator.clipboard.writeText(account);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard API unavailable
    }
  };

  return (
    <div className="wallet-controls">
      {/* Sepolia Network Indicator */}
      {isConnected ? (
        isSepolia ? (
          <div
            className="network-pill network-pill--sepolia"
            title={t('wallet.chainIdTooltip', { chainId: SEPOLIA_CONFIG.chainId })}
          >
            <span className="status-dot status-dot--live" />
            <span>{t('wallet.sepoliaTestnet')}</span>
          </div>
        ) : (
          <button
            type="button"
            className="network-pill network-pill--wrong"
            onClick={onSwitchToSepolia}
            disabled={isSwitchingNetwork}
            title={t('wallet.wrongChainTooltip', {
              chainId,
              targetChainId: SEPOLIA_CONFIG.chainId,
            })}
          >
            {isSwitchingNetwork ? (
              <Loader2 size={14} className="spin" />
            ) : (
              <AlertTriangle size={14} />
            )}
            <span>{t('wallet.switchToSepolia')}</span>
          </button>
        )
      ) : (
        <div
          className="network-pill"
          title={t('wallet.targetNetworkTooltip', { chainId: SEPOLIA_CONFIG.chainId })}
        >
          <span className="status-dot status-dot--warn" />
          <span className="ltr-isolate">{t('wallet.sepoliaShort')}</span>
        </div>
      )}

      {/* MetaMask Connect / Connected Pill */}
      {isConnected ? (
        <div className="wallet-pill">
          <span
            className={`status-dot ${isSepolia ? 'status-dot--live' : 'status-dot--warn'}`}
            title={isSepolia ? t('wallet.connectedOnSepolia') : t('wallet.wrongNetwork')}
          />
          <span className="wallet-pill__addr">{shortenAddress(account)}</span>

          <button
            type="button"
            className="icon-btn"
            onClick={handleCopyAddress}
            aria-label={t('wallet.copyAddressAria')}
            title={copied ? t('wallet.copied') : t('wallet.copyAddressTitle')}
          >
            {copied ? <Check size={14} /> : <Copy size={14} />}
          </button>

          <a
            href={getEtherscanUrl('address', account)}
            target="_blank"
            rel="noopener noreferrer"
            className="icon-btn"
            aria-label={t('wallet.viewOnEtherscanAria')}
            title={t('wallet.viewOnEtherscanTitle')}
          >
            <ExternalLink size={14} />
          </a>

          <button
            type="button"
            className="icon-btn icon-btn--danger"
            onClick={onDisconnect}
            aria-label={t('wallet.disconnectAria')}
            title={t('wallet.disconnectTitle')}
          >
            <LogOut size={14} />
          </button>
        </div>
      ) : (
        <button
          type="button"
          className="btn btn--primary btn--sm"
          onClick={onConnect}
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
              <span>{t('wallet.connectWallet')}</span>
            </>
          )}
        </button>
      )}
    </div>
  );
}
