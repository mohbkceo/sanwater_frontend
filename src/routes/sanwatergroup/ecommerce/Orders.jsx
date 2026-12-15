// Orders workspace: list, details (with confirmation queue) and the
// single-page editor. Kept as one import point for the admin router.
export { default as Orders } from './OrdersList';
export { default as OrderDetails } from './OrderDetails';
export { NewOrder, EditOrder, EditDraft } from './OrderEditor';
