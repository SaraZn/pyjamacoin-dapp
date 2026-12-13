import { Interface, parseEther, parseUnits } from 'ethers';
import { describe, expect, it } from 'vitest';
import { CONTRACT_ADDRESSES, PYJ_ICO_ABI, SEPOLIA_CONFIG } from '../src/config/contracts.js';
import { translations } from '../src/i18n/translations.js';
import {
  formatDecimalDisplay,
  formatWeb3Error,
  getEtherscanUrl,
  parseTokensPurchasedFromReceipt,
  shortenAddress,
} from '../src/services/web3Service.js';

function createTranslator(lang) {
  return (path, params) => {
    let cur = translations[lang];
    for (const part of path.split('.')) {
      cur = cur?.[part];
    }
    if (typeof cur !== 'string') return path;
    if (!params) return cur;
    return cur.replace(/\{(\w+)\}/g, (_, k) =>
      params[k] !== undefined ? String(params[k]) : `{${k}}`
    );
  };
}

describe('Decimal formatting and UI helpers', () => {
  it('formats canonical decimal strings with thousands separators and trims trailing zeros', () => {
    expect(formatDecimalDisplay('100000.0')).toBe('100,000');
    expect(formatDecimalDisplay('9990.0')).toBe('9,990');
    expect(formatDecimalDisplay('0.001000', 8)).toBe('0.001');
    expect(formatDecimalDisplay('1234567.890199', 4)).toBe('1,234,567.8901');
    expect(formatDecimalDisplay('-1234.5600', 4)).toBe('-1,234.56');
  });

  it('returns an em-dash for invalid, empty, or already comma-formatted inputs instead of NaN', () => {
    expect(formatDecimalDisplay(null)).toBe('—');
    expect(formatDecimalDisplay(undefined)).toBe('—');
    expect(formatDecimalDisplay('')).toBe('—');
    expect(formatDecimalDisplay('NaN')).toBe('—');
    expect(formatDecimalDisplay('1,000')).toBe('—');
  });

  it('shortens Ethereum addresses and builds Sepolia Etherscan links', () => {
    expect(shortenAddress('0x86BeFf5a18AA5F54D0b0609BfA945538Af98bcD0')).toBe('0x86Be...bcD0');
    expect(shortenAddress('')).toBe('');
    expect(getEtherscanUrl('address', '0x1234')).toBe(
      `${SEPOLIA_CONFIG.blockExplorerUrl}/address/0x1234`
    );
    expect(getEtherscanUrl('tx', '')).toBe(SEPOLIA_CONFIG.blockExplorerUrl);
  });

  it('decodes TokensPurchased(buyer, ethPaid, tokensReceived) logs into raw unformatted strings', () => {
    const iface = new Interface(PYJ_ICO_ABI);
    const buyer = '0xce909A1A96eDc7f940de82AB90A4bB4160163Cf6';
    const encoded = iface.encodeEventLog('TokensPurchased', [
      buyer,
      parseEther('1.5'),
      parseUnits('1500', 18),
    ]);

    const receipt = {
      logs: [
        {
          address: '0x0000000000000000000000000000000000000001',
          topics: encoded.topics,
          data: encoded.data,
        },
        {
          address: CONTRACT_ADDRESSES.PYJ_ICO,
          topics: encoded.topics,
          data: encoded.data,
        },
      ],
    };

    const decoded = parseTokensPurchasedFromReceipt(receipt, 18);
    expect(decoded).toEqual({
      buyer,
      ethPaidRaw: '1.5',
      tokensReceivedRaw: '1500.0',
    });
    // Ensure decoded token string is raw (no commas) and formats cleanly
    expect(formatDecimalDisplay(decoded.tokensReceivedRaw)).toBe('1,500');
  });
});

describe('Localized Web3 error formatting (FR & AR)', () => {
  const tFr = createTranslator('fr');
  const tAr = createTranslator('ar');

  it('translates MetaMask user rejection in French and Arabic', () => {
    expect(formatWeb3Error({ code: 'ACTION_REJECTED' }, tFr)).toBe(translations.fr.errors.rejected);
    expect(formatWeb3Error({ code: 4001 }, tAr)).toBe(translations.ar.errors.rejected);
  });

  it('translates insufficient funds and contract revert reasons', () => {
    expect(formatWeb3Error({ code: 'INSUFFICIENT_FUNDS' }, tFr)).toBe(
      translations.fr.errors.insufficientFunds
    );
    expect(formatWeb3Error({ reason: 'ICO ended' }, tFr)).toContain('ICO ended');
    expect(formatWeb3Error({ reason: 'ICO ended' }, tAr)).toContain('ICO ended');
  });

  it('translates coded application Web3 errors and null fallback cleanly', () => {
    expect(formatWeb3Error({ appCode: 'METAMASK_NOT_INSTALLED' }, tFr)).toBe(
      translations.fr.errors.metamaskNotInstalled
    );
    expect(formatWeb3Error({ appCode: 'WRONG_NETWORK' }, tAr)).toBe(
      translations.ar.errors.switchNetworkBeforeBuy
    );
    expect(formatWeb3Error(null, tFr)).toBe(translations.fr.errors.unexpected);
    expect(formatWeb3Error({ shortMessage: 'RPC timeout' }, tFr)).toBe('RPC timeout');
  });
});
