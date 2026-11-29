# TriQuest Garmin-proxy

Garmin Connect Personal API tillader ikke kald direkte fra en hjemmeside (CORS). Denne lille Cloudflare Worker videresender TriQuests kald til Garmin og tilføjer de headers, browseren kræver. Den er gratis på Cloudflares gratisplan.

Proxyen gemmer og logger intet. Din API-nøgle går fra din browser gennem proxyen til Garmin. Kun de stier, TriQuest bruger, videresendes, og kun `ALLOWED_ORIGIN` (som standard `https://sebastianbalslev.github.io`) må bruge den.

## Nemmest: Deploy-knappen

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/SebastianBalslev/triquest/tree/main/proxy)

1. Tryk på knappen og log ind på Cloudflare (eller opret en gratis konto).
2. Forbind GitHub, når du bliver spurgt, og tryk **Deploy**. Cloudflare laver en kopi af proxy-mappen i din GitHub-konto og deployer den.
3. Kopiér adressen på den færdige worker, fx `https://triquest-garmin.<dit-navn>.workers.dev`.
4. I TriQuest: *Mere → Garmin Connect → Avanceret: proxy*. Indsæt adressen og tryk "Forbind med Garmin Connect".

## Hvis Cloudflare er forbundet til hele repoet

Har du forbundet hele `triquest`-repoet til en Worker (i stedet for kun `proxy/`), bruger Cloudflare `wrangler.jsonc` i roden. Den deployer proxyen som workeren **triquest**, så adressen bliver `https://triquest.<dit-navn>.workers.dev`. Selve spillet hostes stadig på GitHub Pages.

## Manuelt (hvis knappen ikke virker)

1. Gå til <https://dash.cloudflare.com> → **Workers & Pages** → **Create** → **Create Worker** (Start with Hello World). Kald den `triquest-garmin`, og tryk **Deploy**.
2. Tryk **Edit code**, slet alt, og indsæt indholdet af [`garmin-proxy.worker.js`](garmin-proxy.worker.js). Tryk **Deploy**.
3. Gå til workerens **Settings → Variables and Secrets** → **Add**: navn `ALLOWED_ORIGIN`, værdi `https://sebastianbalslev.github.io`. Gem.
4. Kopiér workerens adresse og indsæt den i TriQuest som ovenfor.

## Lokalt

```bash
cd proxy
npx wrangler dev    # http://localhost:8787 – sæt ALLOWED_ORIGIN til http://localhost:5173 for at teste mod `npm start`
```
