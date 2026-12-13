import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CONTRACT_ADDRESSES,
  CONTRACT_STATUS,
  DEMO_ICO_PLACEHOLDERS,
  SEPOLIA_CONFIG,
  TOKEN_METADATA,
} from '../config/contracts';
import { useLanguage } from '../i18n/LanguageContext';
import {
  connectMetaMask,
  fetchEthBalance,
  fetchIcoData,
  fetchTokenData,
  fetchUserOnChainTransactions,
  formatWeb3Error,
  getConnectedAccount,
  hasMetaMask,
  parseTokensPurchasedFromReceipt,
  purchasePyjTokens,
  switchToSepolia,
} from '../services/web3Service';

export function useWallet() {
  const { t } = useLanguage();

  const [account, setAccount] = useState(null);
  const [chainId, setChainId] = useState(null);
  const [isConnecting, setIsConnecting] = useState(false);
  const [isSwitchingNetwork, setIsSwitchingNetwork] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);

  // Store structured error descriptors so error banners re-translate live when switching language
  const [walletErrorObj, setWalletErrorObj] = useState(null);
  const [tokenReadErrorObj, setTokenReadErrorObj] = useState(null);
  const [icoReadErrorObj, setIcoReadErrorObj] = useState(null);
  const [txHistoryErrorObj, setTxHistoryErrorObj] = useState(null);

  // Live wallet & blockchain state (null means not loaded / not configured — never fabricated)
  const [ethBalanceWei, setEthBalanceWei] = useState(null);
  const [ethBalance, setEthBalance] = useState(null);
  const [tokenData, setTokenData] = useState(null);
  const [icoData, setIcoData] = useState(null);
  const [chainClockOffsetSec, setChainClockOffsetSec] = useState(0);
  const [transactions, setTransactions] = useState([]);
  const [isLoadingTxHistory, setIsLoadingTxHistory] = useState(false);

  // Stable demo placeholder end timestamp (used ONLY when PYJ_ICO is unconfigured)
  const placeholderEndTimeRef = useRef(
    Math.floor(Date.now() / 1000) + DEMO_ICO_PLACEHOLDERS.endTimestampOffsetSeconds
  );

  const metaMaskInstalled = hasMetaMask();
  const isConnected = Boolean(account);
  const isSepolia = chainId === SEPOLIA_CONFIG.chainId;

  const clearWalletError = useCallback(() => setWalletErrorObj(null), []);

  /**
   * Refresh live ETH balance, PyjamaTokenV2 state, PyjamaICO state, and on-chain events.
   * Failed live reads surface explicit error messages rather than falling back to placeholders.
   */
  const refreshBlockchainData = useCallback(
    async (targetAccount = account, targetChainId = chainId) => {
      if (!targetAccount || targetChainId !== SEPOLIA_CONFIG.chainId) {
        setEthBalanceWei(null);
        setEthBalance(null);
        setTokenData(null);
        setIcoData(null);
        setChainClockOffsetSec(0);
        setTransactions([]);
        setTokenReadErrorObj(null);
        setIcoReadErrorObj(null);
        setTxHistoryErrorObj(null);
        return;
      }

      setIsRefreshing(true);
      setIsLoadingTxHistory(true);
      setTokenReadErrorObj(null);
      setIcoReadErrorObj(null);
      setTxHistoryErrorObj(null);

      try {
        const [ethResult, tokenResult] = await Promise.allSettled([
          fetchEthBalance(targetAccount),
          CONTRACT_STATUS.isTokenConfigured ? fetchTokenData(targetAccount) : Promise.resolve(null),
        ]);

        if (ethResult.status === 'fulfilled') {
          setEthBalanceWei(ethResult.value.wei);
          setEthBalance(ethResult.value.formatted);
        } else {
          setEthBalanceWei(null);
          setEthBalance(null);
          setWalletErrorObj({ key: 'errors.ethBalanceFailed', rawError: ethResult.reason });
        }

        let liveToken = null;
        if (tokenResult.status === 'fulfilled') {
          liveToken = tokenResult.value;
          setTokenData(liveToken);
        } else {
          setTokenData(null);
          setTokenReadErrorObj({ key: 'errors.tokenReadFailed', rawError: tokenResult.reason });
        }

        const resolvedDecimals = liveToken?.decimals ?? TOKEN_METADATA.decimals;

        const [icoResult, txResult] = await Promise.allSettled([
          CONTRACT_STATUS.isIcoConfigured ? fetchIcoData(resolvedDecimals) : Promise.resolve(null),
          fetchUserOnChainTransactions(targetAccount, resolvedDecimals),
        ]);

        if (icoResult.status === 'fulfilled') {
          const liveIco = icoResult.value;
          setIcoData(liveIco);
          if (liveIco?.blockTimestamp) {
            setChainClockOffsetSec(liveIco.blockTimestamp - Math.floor(Date.now() / 1000));
          } else {
            setChainClockOffsetSec(0);
          }
        } else {
          setIcoData(null);
          setChainClockOffsetSec(0);
          setIcoReadErrorObj({ key: 'errors.icoReadFailed', rawError: icoResult.reason });
        }

        if (txResult.status === 'fulfilled') {
          setTransactions(txResult.value);
        } else {
          setTransactions([]);
          setTxHistoryErrorObj({ key: 'errors.txLogFailed', rawError: txResult.reason });
        }
      } finally {
        setIsRefreshing(false);
        setIsLoadingTxHistory(false);
      }
    },
    [account, chainId]
  );

  /**
   * Silent hydration if MetaMask already authorized this site previously.
   */
  useEffect(() => {
    let active = true;

    async function hydrate() {
      if (!hasMetaMask()) return;
      try {
        const { address, chainId: currentChainId } = await getConnectedAccount();
        if (!active) return;
        setAccount(address);
        setChainId(currentChainId);
      } catch {
        // Ignore silent hydration errors
      }
    }

    hydrate();
    return () => {
      active = false;
    };
  }, []);

  /**
   * Refresh on-chain balances whenever account or chainId changes.
   */
  useEffect(() => {
    refreshBlockchainData(account, chainId);
  }, [account, chainId, refreshBlockchainData]);

  /**
   * Listen to MetaMask account & network change events.
   */
  useEffect(() => {
    if (!hasMetaMask()) return;

    const handleAccountsChanged = (accounts) => {
      setWalletErrorObj(null);
      if (!accounts || accounts.length === 0) {
        setAccount(null);
        setEthBalanceWei(null);
        setEthBalance(null);
        setTokenData(null);
        setIcoData(null);
        setTransactions([]);
        setTokenReadErrorObj(null);
        setIcoReadErrorObj(null);
        setTxHistoryErrorObj(null);
      } else {
        setAccount(accounts[0]);
      }
    };

    const handleChainChanged = (hexChainId) => {
      setWalletErrorObj(null);
      setChainId(parseInt(hexChainId, 16));
    };

    window.ethereum.on('accountsChanged', handleAccountsChanged);
    window.ethereum.on('chainChanged', handleChainChanged);

    return () => {
      window.ethereum.removeListener?.('accountsChanged', handleAccountsChanged);
      window.ethereum.removeListener?.('chainChanged', handleChainChanged);
    };
  }, []);

  /**
   * Trigger MetaMask connection popup.
   */
  const connect = useCallback(async () => {
    setWalletErrorObj(null);
    if (!hasMetaMask()) {
      setWalletErrorObj({ directKey: 'errors.metamaskNotInstalled' });
      return;
    }

    setIsConnecting(true);
    try {
      const { address, chainId: connectedChainId } = await connectMetaMask();
      setAccount(address);
      setChainId(connectedChainId);
    } catch (error) {
      setWalletErrorObj({ rawError: error });
    } finally {
      setIsConnecting(false);
    }
  }, []);

  /**
   * Disconnect local DApp wallet session cleanly.
   */
  const disconnect = useCallback(() => {
    setAccount(null);
    setEthBalanceWei(null);
    setEthBalance(null);
    setTokenData(null);
    setIcoData(null);
    setChainClockOffsetSec(0);
    setTransactions([]);
    setWalletErrorObj(null);
    setTokenReadErrorObj(null);
    setIcoReadErrorObj(null);
    setTxHistoryErrorObj(null);
  }, []);

  /**
   * Switch MetaMask to Ethereum Sepolia Testnet.
   */
  const handleSwitchToSepolia = useCallback(async () => {
    setWalletErrorObj(null);
    setIsSwitchingNetwork(true);
    try {
      await switchToSepolia();
    } catch (error) {
      setWalletErrorObj({ rawError: error });
    } finally {
      setIsSwitchingNetwork(false);
    }
  }, []);

  /**
   * Submit a live ICO purchase on Sepolia (`buyTokens() payable`) and append
   * the confirmed record using raw canonical numeric strings (never comma-formatted).
   */
  const buyPyj = useCallback(
    async (ethAmountStr, estimatedPyjRaw, onTxSubmitted) => {
      const tx = await purchasePyjTokens(ethAmountStr);
      if (typeof onTxSubmitted === 'function') {
        onTxSubmitted(tx.hash);
      }
      const receipt = await tx.wait();
      const decimals = tokenData?.decimals ?? TOKEN_METADATA.decimals;
      const decodedEvent = parseTokensPurchasedFromReceipt(receipt, decimals);

      const finalEthPaidRaw = decodedEvent?.ethPaidRaw ?? ethAmountStr.trim();
      const finalTokensReceivedRaw = decodedEvent?.tokensReceivedRaw ?? estimatedPyjRaw;

      if (receipt) {
        const confirmedRecord = {
          id: `${tx.hash}-session`,
          typeKey: 'icoPurchase',
          hash: tx.hash,
          blockNumber: receipt.blockNumber,
          timestamp: Date.now(),
          ethAmount: finalEthPaidRaw,
          tokenAmount: finalTokensReceivedRaw,
          statusKey: receipt.status === 1 ? 'confirmed' : 'failed',
          counterparty: CONTRACT_ADDRESSES.PYJ_ICO,
        };

        setTransactions((prev) => {
          const exists = prev.some((item) => item.hash === tx.hash);
          return exists ? prev : [confirmedRecord, ...prev];
        });

        await refreshBlockchainData(account, chainId);
      }

      return {
        tx,
        receipt,
        ethPaidRaw: finalEthPaidRaw,
        tokensReceivedRaw: finalTokensReceivedRaw,
      };
    },
    [account, chainId, refreshBlockchainData, tokenData?.decimals]
  );

  // Translate active error descriptors dynamically with current language
  const resolveErrorMessage = useCallback(
    (errObj) => {
      if (!errObj) return null;
      if (errObj.directKey) return t(errObj.directKey);
      if (errObj.key) {
        return t(errObj.key, { details: formatWeb3Error(errObj.rawError, t) });
      }
      if (errObj.rawError) {
        return formatWeb3Error(errObj.rawError, t);
      }
      return null;
    },
    [t]
  );

  const walletError = useMemo(() => resolveErrorMessage(walletErrorObj), [walletErrorObj, resolveErrorMessage]);
  const tokenReadError = useMemo(() => resolveErrorMessage(tokenReadErrorObj), [tokenReadErrorObj, resolveErrorMessage]);
  const icoReadError = useMemo(() => resolveErrorMessage(icoReadErrorObj), [icoReadErrorObj, resolveErrorMessage]);
  const txHistoryError = useMemo(() => resolveErrorMessage(txHistoryErrorObj), [txHistoryErrorObj, resolveErrorMessage]);

  const resolvedStats = useMemo(() => {
    const isTokenConfigured = CONTRACT_STATUS.isTokenConfigured;
    const isIcoConfigured = CONTRACT_STATUS.isIcoConfigured;

    const tokenLive = Boolean(isTokenConfigured && isConnected && isSepolia && tokenData);
    const icoLive = Boolean(isIcoConfigured && isConnected && isSepolia && icoData);

    let tokenSource = 'spec';
    if (isTokenConfigured) {
      if (tokenLive) tokenSource = 'live';
      else if (tokenReadErrorObj) tokenSource = 'error';
      else tokenSource = 'disconnected';
    }

    let icoSource = 'placeholder';
    if (isIcoConfigured) {
      if (icoLive) icoSource = 'live';
      else if (icoReadErrorObj) icoSource = 'error';
      else icoSource = 'disconnected';
    }

    const useDemoPlaceholders = !isIcoConfigured;

    const tokenAddressMismatchError =
      icoLive && icoData.tokenAddressMismatch
        ? t('errors.tokenAddressMismatch', {
            onChain: icoData.tokenAddressMismatch.onChain,
            configured: icoData.tokenAddressMismatch.configured,
          })
        : null;

    return {
      tokenName: tokenLive ? tokenData.name : TOKEN_METADATA.name,
      tokenSymbol: tokenLive ? tokenData.symbol : TOKEN_METADATA.symbol,
      tokenDecimals: tokenLive ? tokenData.decimals : TOKEN_METADATA.decimals,
      totalSupply: tokenLive
        ? tokenData.totalSupply
        : tokenSource === 'error'
          ? null
          : TOKEN_METADATA.totalSupply,
      totalSupplySource: tokenSource,
      pyjBalance: tokenLive ? tokenData.userBalance : null,

      pricePerTokenWei: icoLive
        ? icoData.pricePerTokenWei
        : useDemoPlaceholders
          ? DEMO_ICO_PLACEHOLDERS.pricePerTokenWei
          : null,
      icoPriceEth: icoLive
        ? icoData.tokenPriceEth
        : useDemoPlaceholders
          ? DEMO_ICO_PLACEHOLDERS.tokenPriceEth
          : null,
      icoPriceSource: icoSource,

      icoEndTime: icoLive
        ? icoData.endTime
        : useDemoPlaceholders
          ? placeholderEndTimeRef.current
          : null,
      icoEndTimeSource: icoSource,
      blockTimestamp: icoLive ? icoData.blockTimestamp : null,
      chainClockOffsetSec: icoLive ? chainClockOffsetSec : 0,
      isIcoActiveAtFetch: icoLive ? icoData.isActive : null,

      icoTokenAddressOnChain: icoLive ? icoData.tokenAddressOnChain : null,
      icoTokenAddressMatches: icoLive ? icoData.tokenAddressMatches : null,
      tokenAddressMismatchError,
      icoOwnerAddress: icoLive ? icoData.ownerAddress : null,

      remainingInventoryWei: icoLive ? icoData.remainingInventoryWei : null,
      remainingInventory: icoLive ? icoData.remainingInventory : null,
      tokensSoldWei: icoLive ? icoData.tokensSoldWei : null,
      tokensSold: icoLive ? icoData.tokensSold : null,

      isTokenConfigured,
      isIcoConfigured,
    };
  }, [
    isConnected,
    isSepolia,
    tokenData,
    icoData,
    tokenReadErrorObj,
    icoReadErrorObj,
    chainClockOffsetSec,
    t,
  ]);

  return {
    account,
    chainId,
    metaMaskInstalled,
    isConnected,
    isSepolia,
    isConnecting,
    isSwitchingNetwork,
    isRefreshing,
    isLoadingTxHistory,
    walletError,
    setWalletError: clearWalletError,
    tokenReadError,
    icoReadError,
    txHistoryError,
    ethBalanceWei,
    ethBalance,
    transactions,
    resolvedStats,
    connect,
    disconnect,
    switchToSepolia: handleSwitchToSepolia,
    refreshBlockchainData,
    buyPyj,
  };
}
