// Run the standalone build on a stable local origin without a server or file: access.
export const saveKey='aeris:amber-cove:1'
export const gameUrl='http://127.0.0.1:4173/art/aeris.html'
export async function openGame(page,file='dist/AERIS.html'){
  await page.route(gameUrl,route=>route.fulfill({path:file,contentType:'text/html; charset=utf-8'}))
  await page.route('**/favicon.ico',route=>route.fulfill({status:204}))
  await page.goto(gameUrl,{waitUntil:'domcontentloaded'})
}
