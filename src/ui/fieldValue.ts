import type { FieldName } from '../ai/extract';

/**
 * One display value for one fact — the single formatter for the
 * fact sheet, the comparison report and anywhere else a field is
 * shown (28 Nov 2026). Pure and DOM-free, so the node test suites
 * can import it without pulling in a .tsx component file.
 */
export function formatValue(field: FieldName, value: unknown): string {
  if (value === null || value === undefined) return 'Not specified';
  if (field === 'pay_amount' && typeof value === 'number') return `Rs ${value.toLocaleString('en-US')}`;
  if (field === 'hours_per_week' && typeof value === 'number') return `${value} hours`;
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  return String(value);
}
