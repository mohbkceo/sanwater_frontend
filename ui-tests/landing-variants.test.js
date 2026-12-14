import { describe, expect, it } from 'vitest';
import { canChoose, displayPrice, exactVariant, initialSelection, maxQuantityForSelection, optionGroups, selectOption, validQuantity } from '@/components/landing/variants';

const product = {
  prices: { productPrice: 1800 },
  options: [{ name: 'Color', values: ['Ocean', 'Sand'] }, { name: 'Size', values: ['20 cm', '40 cm'] }],
  variantOptions: [{ name: 'Color', type: 'color', values: [{ id: 'o', label: 'Ocean', swatchHex: '#0050a4' }, { id: 's', label: 'Sand' }] }],
  variants: [
    { id: 'o20', sku: 'O20', options: { Color: 'Ocean', Size: '20 cm' }, available: true, maxQuantity: 4, price: 0 },
    { id: 'o40', sku: 'O40', options: { Color: 'Ocean', Size: '40 cm' }, available: true, maxQuantity: 2, price: 2100 },
    { id: 's20', sku: 'S20', options: { Color: 'Sand', Size: '20 cm' }, available: true, maxQuantity: 7, price: null },
    { id: 's40', sku: 'S40', options: { Color: 'Sand', Size: '40 cm' }, available: false, maxQuantity: 0, price: null },
  ],
};
const groups = optionGroups(product);

describe('landing variant selection', () => {
  it('uses the configured swatch and keeps named-only colors legible', () => {
    expect(groups[0].values).toEqual([{ label: 'Ocean', hex: '#0050a4' }, { label: 'Sand', hex: null }]);
  });

  it('resolves a complete selection to its exact stable variant ID', () => {
    expect(exactVariant(groups, product.variants, { Color: 'Ocean' })).toBeNull();
    expect(exactVariant(groups, product.variants, { Color: 'Ocean', Size: '20 cm' }).id).toBe('o20');
    expect(exactVariant(groups, product.variants, { Color: 'Ocean', Size: '20 cm', Extra: 'wrong' })).toBeNull();
  });

  it('prevents unavailable combinations and preserves only compatible downstream selections', () => {
    expect(canChoose(groups, product.variants, { Color: 'Ocean' }, 'Size', '40 cm')).toBe(true);
    expect(canChoose(groups, product.variants, { Color: 'Sand' }, 'Size', '40 cm')).toBe(false);
    expect(selectOption(groups, product.variants, { Color: 'Ocean', Size: '20 cm' }, 'Color', 'Sand')).toEqual({ Color: 'Sand', Size: '20 cm' });
    expect(selectOption(groups, product.variants, { Color: 'Ocean', Size: '40 cm' }, 'Color', 'Sand')).toEqual({ Color: 'Sand' });
  });

  it('shows an explicit zero price, variant price, and configured fallback range', () => {
    expect(displayPrice(product, product.variants[0], {})).toEqual({ value: 0, from: false });
    expect(displayPrice(product, product.variants[2], {})).toEqual({ value: 1800, from: false });
    expect(displayPrice(product, null, { Color: 'Ocean' })).toEqual({ value: 0, from: true });
  });

  it('respects available inventory during and after option selection', () => {
    expect(maxQuantityForSelection(groups, product.variants, {})).toBe(2);
    expect(maxQuantityForSelection(groups, product.variants, { Color: 'Ocean' })).toBe(2);
    expect(maxQuantityForSelection(groups, product.variants, { Color: 'Ocean', Size: '20 cm' })).toBe(4);
    expect(exactVariant(groups, product.variants, { Color: 'Sand', Size: '40 cm' })).toBeNull();
  });

  it('only auto-selects a lone available variant and rejects invalid quantities', () => {
    expect(initialSelection([{ id: 'one', options: {}, available: true }])).toEqual({});
    expect(initialSelection([{ id: 'one', options: {}, available: true }, { id: 'two', options: {}, available: false }])).toEqual({});
    expect(validQuantity('1', 4)).toBe(1);
    expect(validQuantity('4', 4)).toBe(4);
    for (const input of ['', '0', '-1', '1.5', '1001', 'NaN']) expect(validQuantity(input, 1000)).toBeNull();
    expect(validQuantity('5', 4)).toBeNull();
  });
});
