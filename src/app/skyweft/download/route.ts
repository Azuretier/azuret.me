import { windows } from '../release'

// Keep the public download link stable. Only redirect to the verified release asset.
export function GET() {
  return new Response(null, {
    status: 302,
    headers: {
      Location: windows.url,
      'Cache-Control': 'no-store',
      'X-Robots-Tag': 'noindex',
    },
  })
}
