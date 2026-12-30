/**
 * Normalizes local African phone numbers (e.g. "08069056081" or "2348069056081" -> "+2348069056081")
 * so callers are identified consistently across offline Voice calls, USSD (*384*...#), and SMS.
 */
export function normalizeAfricanPhone(raw?: string, defaultCountryPrefix = '+234'): string {
  const digits = (raw || '').replace(/[^\d+]/g, '').trim();
  if (!digits) return 'unknown';
  if (digits.startsWith('+')) return digits;
  if (digits.startsWith('234') || digits.startsWith('233') || digits.startsWith('254')) {
    return `+${digits}`;
  }
  if (digits.startsWith('0') && digits.length >= 10) {
    return `${defaultCountryPrefix}${digits.slice(1)}`;
  }
  return `${defaultCountryPrefix}${digits}`;
}

/**
 * Identifies Nigerian GSM carrier family from prefix (helpful for local MNO routing diagnostics).
 */
export function detectNigerianCarrier(e164: string): string {
  const local = e164.startsWith('+234') ? `0${e164.slice(4)}` : e164;
  const p4 = local.slice(0, 4);
  if (['0803', '0806', '0703', '0706', '0810', '0813', '0814', '0816', '0903', '0906', '0913', '0916'].includes(p4)) {
    return 'MTN_NG';
  }
  if (['0802', '0808', '0708', '0812', '0701', '0902', '0901', '0904', '0907', '0912'].includes(p4)) {
    return 'AIRTEL_NG';
  }
  if (['0805', '0807', '0705', '0815', '0811', '0905', '0915'].includes(p4)) {
    return 'GLO_NG';
  }
  if (['0809', '0818', '0817', '0909', '0908'].includes(p4)) {
    return '9MOBILE_NG';
  }
  return 'OTHER_OR_INTL';
}
