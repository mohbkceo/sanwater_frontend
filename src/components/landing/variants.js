// Commerce owns names, labels, SKU identity and availability. V2 augments the
// presentation with swatch metadata without creating a second set of SKUs.
export function optionGroups(product) {
  return (product.options || []).map(({ name, values }) => {
    const structured = product.variantOptions?.find(group => group.name === name);
    return {
      name,
      values: values.map(label => {
        const hex = structured?.values.find(value => value.label === label)?.swatchHex;
        return { label, hex: structured?.type === 'color' && /^#[\da-f]{6}$/i.test(hex) ? hex : null };
      }),
    };
  });
}

function matches(variant, choices) {
  return Object.entries(choices).every(([name, value]) => variant.options?.[name] === value);
}

export function initialSelection(variants) {
  const available = variants.filter(v => v.available);
  return available.length === 1 ? { ...available[0].options } : {};
}

export function exactVariant(groups, variants, choices) {
  if (!groups.every(({ name }) => Object.hasOwn(choices, name))) return null;
  const candidates = variants.filter(v => matches(v, choices) && Object.keys(v.options || {}).length === groups.length);
  return candidates.length === 1 && candidates[0].available ? candidates[0] : null;
}

function priorChoices(groups, choices, name) {
  return Object.fromEntries(groups.slice(0, groups.findIndex(group => group.name === name))
    .filter(group => Object.hasOwn(choices, group.name))
    .map(group => [group.name, choices[group.name]]));
}

export function canChoose(groups, variants, choices, name, value) {
  const required = { ...priorChoices(groups, choices, name), [name]: value };
  return variants.some(v => v.available && matches(v, required));
}

export function selectOption(groups, variants, choices, name, value) {
  if (!canChoose(groups, variants, choices, name, value)) return choices;
  let next = { ...priorChoices(groups, choices, name), [name]: value };
  // Keep compatible downstream choices. A conflicting choice becomes empty
  // so the visitor explicitly selects its replacement.
  for (const group of groups.slice(groups.findIndex(g => g.name === name) + 1)) {
    if (!Object.hasOwn(choices, group.name)) continue;
    const candidate = { ...next, [group.name]: choices[group.name] };
    if (variants.some(v => v.available && matches(v, candidate))) next = candidate;
  }
  return next;
}

export function displayPrice(product, variant, choices) {
  const effective = v => v.price ?? product.prices?.productPrice;
  if (variant) return { value: effective(variant), from: false };
  const prices = product.variants.filter(v => v.available && matches(v, choices)).map(effective).filter(Number.isFinite);
  return { value: prices.length ? Math.min(...prices) : null, from: new Set(prices).size > 1 };
}

export function maxQuantityForSelection(groups, variants, choices) {
  const candidates = variants.filter(variant => variant.available && matches(variant, choices));
  if (!candidates.length) return 1000;
  return Math.min(...candidates.map(variant => variant.maxQuantity ?? 1000));
}

export function validQuantity(input, maximum) {
  const number = Number(input);
  return /^\d+$/.test(input) && Number.isSafeInteger(number) && number >= 1 && number <= maximum ? number : null;
}
