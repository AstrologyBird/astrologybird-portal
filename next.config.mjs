/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // Pages with private ids or keys in their address never pass that address on
  // as a referrer (so it can't reach Google Analytics via the next page).
  async headers() {
    const paths = ['account', 'library', 'club', 'bird', 'login', 'constellation', 'unsubscribed', 'preview', 'auth', 'admin', 'reader', 'bookings'];
    return paths.flatMap((p) => [`/${p}`, `/${p}/:rest*`, `/nl/${p}`, `/nl/${p}/:rest*`]).map((source) => ({
      source,
      headers: [{ key: 'Referrer-Policy', value: 'strict-origin' }],
    }));
  },
};
export default nextConfig;
