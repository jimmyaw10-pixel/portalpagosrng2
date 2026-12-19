# Caja — pagos con tarjeta Wompi

Plataforma de cobros en COP con el checkout oficial de Wompi Bancolombia.

- El monto, la referencia y la **firma de integridad** se generan en el servidor.
- El cliente paga con tarjeta en el widget de Wompi. Este proyecto **no recibe ni guarda números de tarjeta**.
- El estado final se confirma por **webhook** y por la API privada.

## Arranque local

```bash
npm install
npm run dev
```

Abre [http://localhost:3000](http://localhost:3000).

## Credenciales

Las llaves viven en `.env.local` (no se suben a git):

```
WOMPI_PUBLIC_KEY
WOMPI_PRIVATE_KEY
WOMPI_EVENTS_SECRET
WOMPI_INTEGRITY_SECRET
WOMPI_API_BASE=https://production.wompi.co/v1
APP_URL=http://localhost:3000
```

## Publicar en Vercel

1. Sube el proyecto a GitHub **sin** `.env.local`.
2. En [vercel.com](https://vercel.com) inicia sesión con GitHub e importa el repo.
3. En Environment Variables, para Production, Preview y Development, pega:

```
WOMPI_PUBLIC_KEY
WOMPI_PRIVATE_KEY
WOMPI_EVENTS_SECRET
WOMPI_INTEGRITY_SECRET
WOMPI_API_BASE=https://production.wompi.co/v1
```

`APP_URL` es opcional: en Vercel se arma sola con HTTPS.

4. Deploy. La URL queda como `https://tu-proyecto.vercel.app`.
5. En el dashboard de Wompi (producción), URL de eventos:

```
https://tu-proyecto.vercel.app/api/webhooks/wompi
```

## Publicar en Railway

También corre en Railway con `next start`.

1. Sube el repo a GitHub.
2. En [railway.app](https://railway.app) → **New Project** → **Deploy from GitHub**.
3. Variables:

```
WOMPI_PUBLIC_KEY
WOMPI_PRIVATE_KEY
WOMPI_EVENTS_SECRET
WOMPI_INTEGRITY_SECRET
WOMPI_API_BASE=https://production.wompi.co/v1
```

4. En el servicio: **Settings → Networking → Generate domain**.
5. Opcional: `APP_URL=https://tu-servicio.up.railway.app` (si no la pones, se usa `RAILWAY_PUBLIC_DOMAIN`).
6. Webhook de Wompi:

```
https://tu-servicio.up.railway.app/api/webhooks/wompi
```

## Webhook de eventos

En el dashboard de Wompi, ambiente **producción**, configura la URL de eventos:

```
https://TU-DOMINIO/api/webhooks/wompi
```

Wompi exige HTTPS. En local usa un túnel (Cloudflare Tunnel, ngrok, etc.) y pon esa URL pública.

## Rutas

| Ruta | Uso |
| --- | --- |
| `/` | Crear un cobro y abrir Wompi |
| `/resultado?id=` | Resultado de la transacción |
| `/pagos` | Historial |
| `POST /api/pay` | Cobro solo con tarjeta, sin 3DS |
| `POST /api/webhooks/wompi` | Eventos `transaction.updated` |
| `GET /api/transactions/:id` | Consulta autenticada a Wompi |

Estas llaves son de **producción**: cualquier cobro mueve dinero real.
