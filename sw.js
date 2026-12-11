// The packer supplies only public names and exact release digests.
const files = {"student.html":"a358036dd56adfc5206c9f6bb92bf71ff3ab424d8e1c08da036bbdcb076d8ead","manifest.webmanifest":"31bbe7e70d93e24ba26312267bac55df3b40e7427b79777a710c716211816f0f","icon-192.png":"6db98ad2ac36bca0e0d0edbaa2aedb7a2649caad659d43b409cc0a477214560a","icon-512.png":"e59a45f4706a45494d9fc2251454aa8f6df961b0fad4555408754838295010df"}
const scope = self.registration.scope
const prefix = 'lessonlink-shell:' + scope + ':'
const name = prefix + files['student.html']
const urls = new Map(Object.entries(files).map(([file, hash]) => [new URL(file,scope).href, hash]))

self.addEventListener('install', event => event.waitUntil((async () => {
  const cache = await caches.open(name)
  try {
    for (const [url,hash] of urls) {
      const response = await fetch(url, {cache:'no-store', credentials:'omit', redirect:'error', referrerPolicy:'no-referrer'})
      if (response.status !== 200 || response.url !== url) throw Error()
      const bytes = await response.clone().arrayBuffer()
      const actual = new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))
      if (Array.from(actual,b=>b.toString(16).padStart(2,'0')).join('') !== hash) throw Error()
      await cache.put(url,response)
    }
  } catch (error) {
    await caches.delete(name)
    throw error
  }
})()))

self.addEventListener('activate', event => event.waitUntil((async () => {
  for (const key of await caches.keys()) if (key.startsWith(prefix) && key !== name) await caches.delete(key)
  await self.clients.claim()
})()))
self.addEventListener('message', event => {
  if (event.data === 'apply' && event.source?.url.split('#')[0] === new URL('student.html',scope).href) {
    event.waitUntil(self.skipWaiting())
  }
})
self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return
  const url = new URL(event.request.url)
  url.hash = ''
  if (!urls.has(url.href)) return
  event.respondWith((async () => {
    const cached = await caches.match(url.href, {cacheName:name,ignoreVary:true})
    return cached || fetch(event.request)
  })())
})
