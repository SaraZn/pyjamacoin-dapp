import { Interface } from 'ethers';
import { describe, expect, it } from 'vitest';
import {
  CONTRACT_ADDRESSES,
  CONTRACT_STATUS,
  ICO_METADATA,
  PYJ_ICO_ABI,
  PYJ_TOKEN_ABI,
  SEPOLIA_CONFIG,
  TOKEN_METADATA,
  ZERO_ADDRESS,
  isConfiguredAddress,
} from '../src/config/contracts.js';

describe('Sepolia contract configuration and ABIs', () => {
  it('targets Ethereum Sepolia Testnet (chainId 11155111)', () => {
    expect(SEPOLIA_CONFIG.chainId).toBe(11155111);
    expect(SEPOLIA_CONFIG.chainIdHex).toBe('0xaa36a7');
    expect(TOKEN_METADATA.decimals).toBe(18);
  });

  it('configures valid, distinct, non-zero Sepolia contract addresses', () => {
    expect(isConfiguredAddress(CONTRACT_ADDRESSES.PYJ_TOKEN)).toBe(true);
    expect(isConfiguredAddress(CONTRACT_ADDRESSES.PYJ_ICO)).toBe(true);
    expect(CONTRACT_ADDRESSES.PYJ_TOKEN.toLowerCase()).not.toBe(
      CONTRACT_ADDRESSES.PYJ_ICO.toLowerCase()
    );
    expect(CONTRACT_STATUS.isTokenConfigured).toBe(true);
    expect(CONTRACT_STATUS.isIcoConfigured).toBe(true);
  });

  it('keeps initialFundedInventory null until independently verified on-chain', () => {
    expect(ICO_METADATA.initialFundedInventory).toBeNull();
  });

  it('validates Ethereum addresses strictly via isConfiguredAddress()', () => {
    expect(isConfiguredAddress(ZERO_ADDRESS)).toBe(false);
    expect(isConfiguredAddress('0x1234')).toBe(false);
    expect(isConfiguredAddress('not-an-address')).toBe(false);
    expect(isConfiguredAddress('')).toBe(false);
    expect(isConfiguredAddress(null)).toBe(false);
    expect(isConfiguredAddress(undefined)).toBe(false);
  });

  it('exposes exact PyjamaICO functions and TokensPurchased event, without legacy mismatched getters', () => {
    const icoIface = new Interface(PYJ_ICO_ABI);
    const fnNames = icoIface.fragments
      .filter((f) => f.type === 'function')
      .map((f) => f.name);

    expect(fnNames).toEqual(
      expect.arrayContaining([
        'token',
        'owner',
        'pricePerTokenWei',
        'endTime',
        'buyTokens',
        'withdrawFunds',
        'withdrawUnsoldTokens',
      ])
    );

    // Ensure previously mismatched placeholder getters remain removed
    for (const removed of ['tokenPrice', 'tokensSold', 'icoEndTime', 'isActive']) {
      expect(fnNames).not.toContain(removed);
    }

    const event = icoIface.getEvent('TokensPurchased');
    expect(event).not.toBeNull();
    expect(event.inputs.map((i) => i.name)).toEqual(['buyer', 'ethPaid', 'tokensReceived']);
    expect(event.inputs[0].indexed).toBe(true);
  });

  it('exposes standard ERC-20 PyjamaTokenV2 functions and Transfer event', () => {
    const tokenIface = new Interface(PYJ_TOKEN_ABI);
    const fnNames = tokenIface.fragments
      .filter((f) => f.type === 'function')
      .map((f) => f.name);

    expect(fnNames).toEqual(
      expect.arrayContaining([
        'name',
        'symbol',
        'decimals',
        'totalSupply',
        'balanceOf',
        'transfer',
      ])
    );

    const transferEvent = tokenIface.getEvent('Transfer');
    expect(transferEvent).not.toBeNull();
    expect(transferEvent.inputs.map((i) => i.name)).toEqual(['from', 'to', 'value']);
  });
});
