# Code Glory

Code Glory is the code workspace for **Transformers-Fusion**, built with SvelteKit on
[Glory UI](../../lib/glory-ui/README.md) (`@origin-corps-team/glory-ui`), the design system in
`lib/glory-ui`. It talks to a **glory-server** over the engine's own HTTP routes:

- **Formats** — the engine's live format ladder (`GET /quantize/formats`).
- **Quantize** — re-encode a server-local `.quant` file into any format (`POST /quantize`).
- **Overview** — how many formats the ladder holds and which models the server carries (`GET /v1/models`).

## Run it

```bash
npm ci
npm run dev    # http://127.0.0.1:5181, proxying /api to http://localhost:9931
```

Point it at another server with `VITE_PUBLIC_SERVER_ORIGIN=http://host:port npm run dev`.

## Build

```bash
npm run build  # static output in dist/, served by any static host or by glory-server
```

A static build reads `config.json` next to `index.html` for the server origin; an empty value means
"the origin that served the page".
