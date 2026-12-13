/**
 * PyjamaCoin (PYJ) — Sepolia Smart Contract Configuration
 *
 * Replace ZERO_ADDRESS with your verified Sepolia deployment addresses.
 * Do NOT store private keys or seed phrases here.
 */

export const SEPOLIA_CONFIG = {
  chainId: 11155111,
  chainIdHex: '0xaa36a7',
  chainName: 'Sepolia Testnet',
  nativeCurrency: {
    name: 'Sepolia ETH',
    symbol: 'ETH',
    decimals: 18,
  },
  rpcUrls: ['https://rpc.sepolia.org'],
  blockExplorerUrl: 'https://sepolia.etherscan.io',
};

/**
 * Placeholder zero address used to detect unconfigured contracts cleanly.
 */
export const ZERO_ADDRESS = '0x0000000000000000000000000000000000000000';

/**
 * Deployed Contract Addresses on Ethereum Sepolia
 * Replace ZERO_ADDRESS with your actual deployed PyjamaTokenV2 and PyjamaICO addresses.
 */
export const CONTRACT_ADDRESSES = {
  PYJ_TOKEN: '0x86BeFf5a18AA5F54D0b0609BfA945538Af98bcD0', // Deployed PyjamaTokenV2 on Sepolia
  PYJ_ICO: '0xd0136b19BB57A7fd2001d7e2dfe5802ca4B009c7',   // Deployed PyjamaICO on Sepolia
};

/**
 * Static Token Metadata (PyjamaTokenV2)
 */
export const TOKEN_METADATA = {
  name: 'PyjamaCoin',
  symbol: 'PYJ',
  decimals: 18,
  totalSupply: '100000', // 100,000 PYJ
};

/**
 * Optional Verified ICO Funding Metadata
 * Set `initialFundedInventory` to a verified decimal string in whole PYJ (e.g. '50000')
 * ONLY if you want the UI to compute `tokensSold = initialFundedInventory - remainingInventory`.
 * Leave `null` to display remaining ICO inventory only without inventing a sold amount.
 */
export const ICO_METADATA = {
  initialFundedInventory: null,
};

/**
 * Demo Placeholders
 * Used ONLY when PYJ_ICO is NOT configured (ZERO_ADDRESS).
 * Failed live contract reads NEVER silently fall back to these values.
 */
export const DEMO_ICO_PLACEHOLDERS = {
  // Demo placeholder price: 0.001 ETH (1e15 wei) per 1 whole PYJ token
  pricePerTokenWei: 1000000000000000n,
  tokenPriceEth: '0.001',
  // Demo placeholder sale end offset (14 days from initial load)
  endTimestampOffsetSeconds: 14 * 24 * 60 * 60,
};

/**
 * PyjamaTokenV2 ABI (OpenZeppelin ERC-20)
 */
export const PYJ_TOKEN_ABI = [
  'function name() view returns (string)',
  'function symbol() view returns (string)',
  'function decimals() view returns (uint8)',
  'function totalSupply() view returns (uint256)',
  'function balanceOf(address account) view returns (uint256)',
  'function transfer(address to, uint256 value) returns (bool)',
  'event Transfer(address indexed from, address indexed to, uint256 value)',
];

/**
 * PyjamaICO ABI — Matches deployed Sepolia contract interface
 * Purchase formula in Solidity: amount = (msg.value * 1e18) / pricePerTokenWei
 */
export const PYJ_ICO_ABI = [
  'function token() view returns (address)',
  'function owner() view returns (address)',
  'function pricePerTokenWei() view returns (uint256)',
  'function endTime() view returns (uint256)',
  'function buyTokens() payable',
  'function withdrawFunds()',
  'function withdrawUnsoldTokens()',
  'event TokensPurchased(address indexed buyer, uint256 ethPaid, uint256 tokensReceived)',
];

/**
 * Helper to check whether a contract address has been configured with a
 * real non-zero Ethereum address.
 */
export function isConfiguredAddress(address) {
  if (!address || typeof address !== 'string') return false;
  const normalized = address.trim();
  return /^0x[a-fA-F0-9]{40}$/.test(normalized) && normalized !== ZERO_ADDRESS;
}

export const CONTRACT_STATUS = {
  isTokenConfigured: isConfiguredAddress(CONTRACT_ADDRESSES.PYJ_TOKEN),
  isIcoConfigured: isConfiguredAddress(CONTRACT_ADDRESSES.PYJ_ICO),
};
