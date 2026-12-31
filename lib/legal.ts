// Company details shown on /terms and /privacy. Brand rule: AstrologyBird only,
// never a personal name. Fill the Chamber of Commerce (KvK) number, VAT number and
// postal address in Vercel before going live; empty values are left out of the page.
export const COMPANY = {
  name: 'AstrologyBird',
  email: 'info@astrologybird.com',
  kvk: process.env.NEXT_PUBLIC_COMPANY_KVK || '',
  vat: process.env.NEXT_PUBLIC_COMPANY_VAT || '',
  address: process.env.NEXT_PUBLIC_COMPANY_ADDRESS || '',
  updated: '31 December 2026',
};
