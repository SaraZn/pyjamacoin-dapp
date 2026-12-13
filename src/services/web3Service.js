import {
  BrowserProvider,
  Contract,
  Interface,
  formatEther,
  formatUnits,
  parseEther,
  parseUnits,
} from 'ethers';
import {
  CONTRACT_ADDRESSES,
  ICO_METADATA,
  PYJ_ICO_ABI,
  PYJ_TOKEN_ABI,
  SEPOLIA_CONFIG,
  TOKEN_METADATA,
  isConfiguredAddress,
} from '../config/contracts.js';

const ONE_E18 = 10n ** 18n;
const ICO_INTERFACE = new Interface(PYJ_ICO_ABI);

/**
 * Check if an EIP-1193 wallet provider (MetaMask) is available in the browser.
 */
export function hasMetaMask() {
  return typeof window !== 'undefined' && Boolean(window.ethereum);
}

function createCodedError(code, fallbackMessage) {
  const err = new Error(fallbackMessage);
  err.appCode = code;
  return err;
}

/**
 * Create an Ethers.js v6 BrowserProvider wrapping window.ethereum.
 */
export function getBrowserProvider() {
  if (!hasMetaMask()) {
    throw createCodedError(
      'METAMASK_NOT_INSTALLED',
      'MetaMask is not detected. Please install the MetaMask extension to connect.'
    );
  }
  return new BrowserProvider(window.ethereum);
}

/**
 * Format an Ethereum address into a readable short string (e.g. 0x1234...ABCD).
 */
export function shortenAddress(address, startChars = 6, endChars = 4) {
  if (!address) return '';
  return `${address.slice(0, startChars)}...${address.slice(-endChars)}`;
}

/**
 * Build Sepolia Etherscan links for addresses or transactions.
 */
export function getEtherscanUrl(type, hashOrAddress) {
  if (!hashOrAddress) return SEPOLIA_CONFIG.blockExplorerUrl;
  return `${SEPOLIA_CONFIG.blockExplorerUrl}/${type}/${hashOrAddress}`;
}

/**
 * Safely format a raw canonical decimal string (e.g. "12345.678900") for display
 * without converting through IEEE-754 floats or mutating raw numeric values.
 */
export function formatDecimalDisplay(rawDecimalStr, maxFractionDigits = 4) {
  if (rawDecimalStr === null || rawDecimalStr === undefined) return '—';
  const cleaned = String(rawDecimalStr).trim();
  if (!/^-?\d+(\.\d+)?$/.test(cleaned)) return '—';

  const isNegative = cleaned.startsWith('-');
  const unsigned = isNegative ? cleaned.slice(1) : cleaned;
  const [intPart, fracPart = ''] = unsigned.split('.');

  const formattedInt = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const trimmedFrac = fracPart.slice(0, maxFractionDigits).replace(/0+$/, '');

  const sign = isNegative ? '-' : '';
  return trimmedFrac ? `${sign}${formattedInt}.${trimmedFrac}` : `${sign}${formattedInt}`;
}

/**
 * Pure BigInt purchase calculation matching PyjamaICO.sol exactly:
 *   amount = (msg.value * 1e18) / pricePerTokenWei
 *
 * Returns null if input cannot be parsed as a valid ETH amount (<= 18 decimals)
 * or if pricePerTokenWei is missing/zero.
 */
export function calculateTokenAmountFromEth(ethAmountStr, pricePerTokenWei, decimals = 18) {
  if (typeof ethAmountStr !== 'string' || ethAmountStr.trim() === '') {
    return null;
  }
  if (typeof pricePerTokenWei !== 'bigint' || pricePerTokenWei <= 0n) {
    return null;
  }

  let ethWei;
  try {
    ethWei = parseEther(ethAmountStr.trim());
  } catch {
    return null;
  }

  if (ethWei <= 0n) {
    return {
      ethWei: 0n,
      tokenAmountWei: 0n,
      tokenAmountRaw: '0',
    };
  }

  // Exact Solidity integer division: (msg.value * 1e18) / pricePerTokenWei
  const tokenAmountWei = (ethWei * ONE_E18) / pricePerTokenWei;
  const tokenAmountRaw = formatUnits(tokenAmountWei, decimals);

  return {
    ethWei,
    tokenAmountWei,
    tokenAmountRaw,
  };
}

/**
 * Pure BigInt calculation of PYJ tokens received for exactly 1 ETH.
 * Uses the exact same Solidity formula as buyTokens(): (1e18 * 1e18) / pricePerTokenWei.
 */
export function calculateTokensPerEthRaw(pricePerTokenWei, decimals = 18) {
  if (typeof pricePerTokenWei !== 'bigint' || pricePerTokenWei <= 0n) {
    return null;
  }
  const tokensForOneEthWei = (ONE_E18 * ONE_E18) / pricePerTokenWei;
  return formatUnits(tokensForOneEthWei, decimals);
}

/**
 * Request account connection from MetaMask and return address + chainId.
 */
export async function connectMetaMask() {
  const provider = getBrowserProvider();
  const accounts = await provider.send('eth_requestAccounts', []);
  if (!accounts || accounts.length === 0) {
    throw createCodedError('NO_ACCOUNTS', 'No accounts returned by MetaMask.');
  }
  const network = await provider.getNetwork();
  return {
    address: accounts[0],
    chainId: Number(network.chainId),
  };
}

/**
 * Silently check already-authorized MetaMask accounts (no popup).
 */
export async function getConnectedAccount() {
  if (!hasMetaMask()) return { address: null, chainId: null };
  const provider = getBrowserProvider();
  const accounts = await provider.send('eth_accounts', []);
  const network = await provider.getNetwork();
  return {
    address: accounts && accounts.length > 0 ? accounts[0] : null,
    chainId: Number(network.chainId),
  };
}

/**
 * Prompt MetaMask to switch to Ethereum Sepolia Testnet (chain ID 11155111).
 * Adds Sepolia automatically if it is not yet registered in the wallet.
 */
export async function switchToSepolia() {
  if (!hasMetaMask()) {
    throw createCodedError('METAMASK_NOT_INSTALLED', 'MetaMask is not installed.');
  }

  try {
    await window.ethereum.request({
      method: 'wallet_switchEthereumChain',
      params: [{ chainId: SEPOLIA_CONFIG.chainIdHex }],
    });
  } catch (switchError) {
    // Error 4902 indicates the chain has not been added to MetaMask yet
    if (switchError?.code === 4902) {
      await window.ethereum.request({
        method: 'wallet_addEthereumChain',
        params: [
          {
            chainId: SEPOLIA_CONFIG.chainIdHex,
            chainName: SEPOLIA_CONFIG.chainName,
            nativeCurrency: SEPOLIA_CONFIG.nativeCurrency,
            rpcUrls: SEPOLIA_CONFIG.rpcUrls,
            blockExplorerUrls: [SEPOLIA_CONFIG.blockExplorerUrl],
          },
        ],
      });
    } else {
      throw switchError;
    }
  }
}

/**
 * Read live ETH balance (wei + formatted string) for an account on Sepolia.
 */
export async function fetchEthBalance(address) {
  const provider = getBrowserProvider();
  const balanceWei = await provider.getBalance(address);
  return {
    wei: balanceWei,
    formatted: formatEther(balanceWei),
  };
}

/**
 * Read live ERC-20 PyjamaTokenV2 data & user balance from Sepolia.
 * Throws on failure so live read errors are surfaced explicitly rather than masked.
 */
export async function fetchTokenData(userAddress) {
  if (!isConfiguredAddress(CONTRACT_ADDRESSES.PYJ_TOKEN)) {
    return null;
  }

  const provider = getBrowserProvider();
  const tokenContract = new Contract(CONTRACT_ADDRESSES.PYJ_TOKEN, PYJ_TOKEN_ABI, provider);

  const [name, symbol, decimalsRaw, totalSupplyWei, userBalanceWei] = await Promise.all([
    tokenContract.name(),
    tokenContract.symbol(),
    tokenContract.decimals(),
    tokenContract.totalSupply(),
    userAddress ? tokenContract.balanceOf(userAddress) : Promise.resolve(null),
  ]);

  const decimals = Number(decimalsRaw);

  return {
    name,
    symbol,
    decimals,
    totalSupplyWei,
    totalSupply: formatUnits(totalSupplyWei, decimals),
    userBalanceWei,
    userBalance: userBalanceWei !== null ? formatUnits(userBalanceWei, decimals) : null,
  };
}

/**
 * Read live PyjamaICO contract state, blockchain timestamp, token address verification,
 * and remaining ICO token inventory (`token.balanceOf(icoAddress)`).
 *
 * Throws on failure so failed live reads display clear errors rather than silently
 * falling back to demo placeholders.
 */
export async function fetchIcoData(decimals = TOKEN_METADATA.decimals) {
  if (!isConfiguredAddress(CONTRACT_ADDRESSES.PYJ_ICO)) {
    return null;
  }

  const provider = getBrowserProvider();
  const icoContract = new Contract(CONTRACT_ADDRESSES.PYJ_ICO, PYJ_ICO_ABI, provider);

  const [tokenAddressOnChain, ownerAddress, pricePerTokenWei, endTimeRaw, latestBlock] =
    await Promise.all([
      icoContract.token(),
      icoContract.owner(),
      icoContract.pricePerTokenWei(),
      icoContract.endTime(),
      provider.getBlock('latest'),
    ]);

  if (!latestBlock || latestBlock.timestamp === undefined || latestBlock.timestamp === null) {
    throw createCodedError(
      'LATEST_BLOCK_FAILED',
      'Unable to fetch latest Sepolia block timestamp.'
    );
  }

  const endTime = Number(endTimeRaw);
  const blockTimestamp = Number(latestBlock.timestamp);
  const isActive = blockTimestamp < endTime;

  // Verify ICO contract's token() getter matches configured PYJ_TOKEN address
  const isTokenConfigured = isConfiguredAddress(CONTRACT_ADDRESSES.PYJ_TOKEN);
  const tokenAddressMatches = isTokenConfigured
    ? tokenAddressOnChain.toLowerCase() === CONTRACT_ADDRESSES.PYJ_TOKEN.toLowerCase()
    : null;

  const tokenAddressMismatch =
    tokenAddressMatches === false
      ? {
          onChain: tokenAddressOnChain,
          configured: CONTRACT_ADDRESSES.PYJ_TOKEN,
        }
      : null;

  // Read remaining ICO inventory via token.balanceOf(icoContractAddress)
  const inventoryTokenAddress = isConfiguredAddress(tokenAddressOnChain)
    ? tokenAddressOnChain
    : CONTRACT_ADDRESSES.PYJ_TOKEN;

  let remainingInventoryWei = null;
  let remainingInventory = null;
  if (isConfiguredAddress(inventoryTokenAddress)) {
    const tokenContract = new Contract(inventoryTokenAddress, PYJ_TOKEN_ABI, provider);
    remainingInventoryWei = await tokenContract.balanceOf(CONTRACT_ADDRESSES.PYJ_ICO);
    remainingInventory = formatUnits(remainingInventoryWei, decimals);
  }

  // Only calculate tokensSold if initialFundedInventory is explicitly configured & verified
  let tokensSoldWei = null;
  let tokensSold = null;
  if (
    ICO_METADATA.initialFundedInventory !== null &&
    ICO_METADATA.initialFundedInventory !== undefined &&
    String(ICO_METADATA.initialFundedInventory).trim() !== '' &&
    remainingInventoryWei !== null
  ) {
    try {
      const initialWei = parseUnits(String(ICO_METADATA.initialFundedInventory).trim(), decimals);
      if (initialWei >= remainingInventoryWei) {
        tokensSoldWei = initialWei - remainingInventoryWei;
        tokensSold = formatUnits(tokensSoldWei, decimals);
      }
    } catch {
      // Invalid initialFundedInventory config — do not invent a sold amount
    }
  }

  return {
    tokenAddressOnChain,
    tokenAddressMatches,
    tokenAddressMismatch,
    ownerAddress,
    pricePerTokenWei,
    tokenPriceEth: formatEther(pricePerTokenWei),
    endTime,
    blockTimestamp,
    isActive,
    remainingInventoryWei,
    remainingInventory,
    tokensSoldWei,
    tokensSold,
  };
}

/**
 * Execute an ICO purchase on Sepolia via MetaMask signer (`buyTokens() payable`).
 * Never handles private keys — MetaMask signs and broadcasts the transaction.
 */
export async function purchasePyjTokens(ethAmountStr) {
  if (!isConfiguredAddress(CONTRACT_ADDRESSES.PYJ_ICO)) {
    throw createCodedError(
      'ICO_PLACEHOLDER',
      'ICO contract address is still a placeholder. Add your verified Sepolia PyjamaICO address in src/config/contracts.js.'
    );
  }

  const provider = getBrowserProvider();
  const network = await provider.getNetwork();
  if (Number(network.chainId) !== SEPOLIA_CONFIG.chainId) {
    throw createCodedError(
      'WRONG_NETWORK',
      'Please switch MetaMask to the Sepolia Testnet before purchasing PYJ.'
    );
  }

  const signer = await provider.getSigner();
  const icoContract = new Contract(CONTRACT_ADDRESSES.PYJ_ICO, PYJ_ICO_ABI, signer);
  const valueWei = parseEther(ethAmountStr.trim());

  const tx = await icoContract.buyTokens({ value: valueWei });
  return tx;
}

/**
 * Decode exact TokensPurchased(buyer, ethPaid, tokensReceived) args from a tx receipt.
 * Returns raw canonical decimal strings (never comma-formatted).
 */
export function parseTokensPurchasedFromReceipt(receipt, decimals = TOKEN_METADATA.decimals) {
  if (!receipt?.logs) return null;
  const icoAddrLower = CONTRACT_ADDRESSES.PYJ_ICO.toLowerCase();

  for (const log of receipt.logs) {
    if (log.address?.toLowerCase() !== icoAddrLower) continue;
    try {
      const parsed = ICO_INTERFACE.parseLog({
        topics: [...log.topics],
        data: log.data,
      });
      if (parsed?.name === 'TokensPurchased') {
        return {
          buyer: parsed.args.buyer,
          ethPaidRaw: formatEther(parsed.args.ethPaid),
          tokensReceivedRaw: formatUnits(parsed.args.tokensReceived, decimals),
        };
      }
    } catch {
      // Ignore unrelated logs
    }
  }
  return null;
}

/**
 * Fetch real on-chain events for the connected user on Sepolia.
 * Parses PyjamaICO TokensPurchased(buyer, ethPaid, tokensReceived) and
 * PyjamaTokenV2 Transfer(from, to, value).
 * Never fabricates or mocks transaction entries.
 */
export async function fetchUserOnChainTransactions(userAddress, decimals = TOKEN_METADATA.decimals) {
  if (!userAddress) return [];

  const hasToken = isConfiguredAddress(CONTRACT_ADDRESSES.PYJ_TOKEN);
  const hasIco = isConfiguredAddress(CONTRACT_ADDRESSES.PYJ_ICO);
  if (!hasToken && !hasIco) {
    return [];
  }

  const provider = getBrowserProvider();
  const latestBlock = await provider.getBlockNumber();
  const fromBlock = Math.max(0, latestBlock - 10000);

  const blockTimestampCache = new Map();
  const getBlockTimestampMs = async (blockNumber) => {
    if (blockTimestampCache.has(blockNumber)) {
      return blockTimestampCache.get(blockNumber);
    }
    const block = await provider.getBlock(blockNumber).catch(() => null);
    const ts = block ? Number(block.timestamp) * 1000 : null;
    blockTimestampCache.set(blockNumber, ts);
    return ts;
  };

  const records = [];

  if (hasIco) {
    const icoContract = new Contract(CONTRACT_ADDRESSES.PYJ_ICO, PYJ_ICO_ABI, provider);
    const purchaseFilter = icoContract.filters.TokensPurchased(userAddress);
    const logs = await icoContract.queryFilter(purchaseFilter, fromBlock, latestBlock);

    for (const log of logs) {
      const timestamp = await getBlockTimestampMs(log.blockNumber);
      const ethPaid = log.args?.ethPaid;
      const tokensReceived = log.args?.tokensReceived;

      records.push({
        id: `${log.transactionHash}-${log.index}`,
        typeKey: 'icoPurchase',
        hash: log.transactionHash,
        blockNumber: log.blockNumber,
        timestamp,
        ethAmount: ethPaid !== undefined && ethPaid !== null ? formatEther(ethPaid) : null,
        tokenAmount:
          tokensReceived !== undefined && tokensReceived !== null
            ? formatUnits(tokensReceived, decimals)
            : null,
        statusKey: 'confirmed',
        counterparty: CONTRACT_ADDRESSES.PYJ_ICO,
      });
    }
  }

  if (hasToken) {
    const tokenContract = new Contract(CONTRACT_ADDRESSES.PYJ_TOKEN, PYJ_TOKEN_ABI, provider);
    const [incomingLogs, outgoingLogs] = await Promise.all([
      tokenContract.queryFilter(tokenContract.filters.Transfer(null, userAddress), fromBlock, latestBlock),
      tokenContract.queryFilter(tokenContract.filters.Transfer(userAddress, null), fromBlock, latestBlock),
    ]);

    const seenHashes = new Set(records.map((r) => r.hash));
    const allTransferLogs = [...incomingLogs, ...outgoingLogs];

    for (const log of allTransferLogs) {
      if (seenHashes.has(log.transactionHash)) continue;
      seenHashes.add(log.transactionHash);

      const timestamp = await getBlockTimestampMs(log.blockNumber);
      const isIncoming = log.args?.to?.toLowerCase() === userAddress.toLowerCase();
      const transferValue = log.args?.value;

      records.push({
        id: `${log.transactionHash}-${log.index}`,
        typeKey: isIncoming ? 'receivePyj' : 'sendPyj',
        hash: log.transactionHash,
        blockNumber: log.blockNumber,
        timestamp,
        ethAmount: null,
        tokenAmount:
          transferValue !== undefined && transferValue !== null
            ? formatUnits(transferValue, decimals)
            : null,
        statusKey: 'confirmed',
        counterparty: isIncoming ? log.args?.from : log.args?.to,
      });
    }
  }

  return records.sort((a, b) => (b.blockNumber || 0) - (a.blockNumber || 0));
}

/**
 * Translate raw Ethers.js v6 / MetaMask errors into crisp localized user-facing messages.
 */
export function formatWeb3Error(error, t) {
  const translate =
    typeof t === 'function'
      ? t
      : (key, params) => {
          const fallback = {
            'errors.unexpected': 'An unexpected Web3 error occurred.',
            'errors.metamaskNotInstalled': 'MetaMask is not installed.',
            'errors.noAccounts': 'No accounts returned by MetaMask.',
            'errors.icoPlaceholderGuard': 'ICO contract address is still a placeholder.',
            'errors.switchNetworkBeforeBuy': 'Please switch MetaMask to Sepolia Testnet.',
            'errors.latestBlockFailed': 'Unable to fetch latest Sepolia block timestamp.',
            'errors.rejected': 'Transaction or request was rejected in MetaMask.',
            'errors.insufficientFunds':
              'Insufficient Sepolia ETH balance to cover the purchase and gas fees.',
            'errors.reverted': `Smart contract reverted: ${params?.reason || ''}`,
          };
          return fallback[key] || key;
        };

  if (!error) return translate('errors.unexpected');
  if (error.appCode === 'METAMASK_NOT_INSTALLED') return translate('errors.metamaskNotInstalled');
  if (error.appCode === 'NO_ACCOUNTS') return translate('errors.noAccounts');
  if (error.appCode === 'ICO_PLACEHOLDER') return translate('errors.icoPlaceholderGuard');
  if (error.appCode === 'WRONG_NETWORK') return translate('errors.switchNetworkBeforeBuy');
  if (error.appCode === 'LATEST_BLOCK_FAILED') return translate('errors.latestBlockFailed');

  if (error.code === 'ACTION_REJECTED' || error.code === 4001) {
    return translate('errors.rejected');
  }
  if (error.code === 'INSUFFICIENT_FUNDS') {
    return translate('errors.insufficientFunds');
  }
  if (error.reason) {
    return translate('errors.reverted', { reason: error.reason });
  }
  if (error.shortMessage) {
    return error.shortMessage;
  }
  return error.message || translate('errors.unexpected');
}
