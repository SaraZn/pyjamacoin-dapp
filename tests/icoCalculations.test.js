import { describe, expect, it } from 'vitest';
import {
  calculateTokenAmountFromEth,
  calculateTokensPerEthRaw,
} from '../src/services/web3Service.js';

describe('ICO purchase calculations (BigInt Solidity parity)', () => {
  const PRICE_0_001_ETH = 1000000000000000n; // 0.001 ETH = 1e15 wei
  const PRICE_0_0003_ETH = 300000000000000n; // 0.0003 ETH = 3e14 wei

  it('computes exact token amounts matching (msg.value * 1e18) / pricePerTokenWei', () => {
    const result = calculateTokenAmountFromEth('0.1', PRICE_0_001_ETH);
    expect(result).not.toBeNull();
    expect(result.ethWei).toBe(100000000000000000n);
    expect(result.tokenAmountWei).toBe(100000000000000000000n);
    expect(result.tokenAmountRaw).toBe('100.0');
  });

  it('avoids IEEE-754 floating-point drift on decimal ETH inputs', () => {
    // In JS floats: 0.14 / 0.001 === 140.00000000000003, 0.03 / 0.0003 === 99.99999999999999
    const r1 = calculateTokenAmountFromEth('0.14', PRICE_0_001_ETH);
    const r2 = calculateTokenAmountFromEth('0.03', PRICE_0_0003_ETH);

    expect(r1.tokenAmountRaw).toBe('140.0');
    expect(r2.tokenAmountRaw).toBe('100.0');
  });

  it('matches Solidity integer division truncation toward zero for repeating decimals', () => {
    // (1e18 * 1e18) / 3e14 = 3333333333333333333333n (exact integer truncation)
    const result = calculateTokenAmountFromEth('1', PRICE_0_0003_ETH);
    expect(result.tokenAmountWei).toBe(3333333333333333333333n);
    expect(result.tokenAmountRaw).toBe('3333.333333333333333333');
  });

  it('keeps calculateTokensPerEthRaw 100% consistent with a 1 ETH purchase calculation', () => {
    for (const price of [PRICE_0_001_ETH, PRICE_0_0003_ETH, 2500000000000000n]) {
      const fromPurchase = calculateTokenAmountFromEth('1', price);
      const fromRate = calculateTokensPerEthRaw(price);
      expect(fromRate).toBe(fromPurchase.tokenAmountRaw);
    }
  });

  it('returns zero tokens for dust ETH inputs smaller than 1 wei of token output', () => {
    // 1 wei ETH * 1e18 / 10e18 wei price = 0n
    const result = calculateTokenAmountFromEth('0.000000000000000001', 10000000000000000000n);
    expect(result).not.toBeNull();
    expect(result.ethWei).toBe(1n);
    expect(result.tokenAmountWei).toBe(0n);
    expect(result.tokenAmountRaw).toBe('0.0');
  });

  it('handles zero ETH input cleanly without throwing', () => {
    const result = calculateTokenAmountFromEth('0', PRICE_0_001_ETH);
    expect(result).toEqual({
      ethWei: 0n,
      tokenAmountWei: 0n,
      tokenAmountRaw: '0',
    });
  });

  it('returns null for invalid inputs, >18 decimals, or invalid prices', () => {
    expect(calculateTokenAmountFromEth('', PRICE_0_001_ETH)).toBeNull();
    expect(calculateTokenAmountFromEth('   ', PRICE_0_001_ETH)).toBeNull();
    expect(calculateTokenAmountFromEth('abc', PRICE_0_001_ETH)).toBeNull();
    expect(calculateTokenAmountFromEth('0.0000000000000000001', PRICE_0_001_ETH)).toBeNull();
    expect(calculateTokenAmountFromEth('1', 0n)).toBeNull();
    expect(calculateTokenAmountFromEth('1', -1n)).toBeNull();
    expect(calculateTokenAmountFromEth('1', null)).toBeNull();
    expect(calculateTokensPerEthRaw(0n)).toBeNull();
    expect(calculateTokensPerEthRaw(null)).toBeNull();
  });
});
