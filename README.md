# Handles Commerce Stack

This repository contains the current Next.js storefront in `client/` and a separate Medusa commerce backend in `server/`.

## Local Services

### PostgreSQL + Redis only

```sh
docker compose up -d postgres redis
```

### Full stack (Medusa + storefront in Docker)

Prepare a Compose env file once (recommended; it is gitignored via `.gitignore`):

```sh
cp docker-env.example .env
```

Set your Medusa publishable API key for the storefront build (Compose interpolates `${VAR}` from `./.env` when building):

```dotenv
NEXT_PUBLIC_MEDUSA_BACKEND_URL=http://localhost:9000
NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY="pk_..."
```

Then build and run everything:

```sh
docker compose up --build
```

- Storefront: `http://localhost:3000`
- Medusa API + Admin: `http://localhost:9000` (Admin at `/app`)

Uploaded 3D assets persist in the `medusa_uploads` Docker volume under `server/static/uploads` inside the Medusa container.

If Docker returns a permission error for `/var/run/docker.sock`, add your user to the Docker group or run the command from an environment that has Docker daemon access.

## Medusa Backend

Copy the example environment file once:

```sh
cp server/.env.example server/.env
```

Then run the backend:

```sh
cd server
npm install
npm run migrate
npm run dev
```

Medusa runs on `http://localhost:9000` and the admin dashboard is served at `http://localhost:9000/app`.

## MoySklad Stock

The backend exposes a first MoySklad stock endpoint:

```sh
curl "http://localhost:9000/warehouse/stock?sku=YOUR_SKU"
```

This endpoint looks up the assortment in MoySklad by `code`/`article`/`externalCode`, parses its `assortmentId` from `meta.href`, then uses the **Краткий отчёт об остатках**:

- `GET /report/stock/all/current` with `stockType=stock`, `reserve`, `inTransit`
- optional extra calls for `quantity` and `freeStock` when supported

It also passes `include=zeroLines` so zero balances can be returned when MoySklad supports it for the selected `stockType`.

See [MoySklad JSON API](https://dev.moysklad.ru/doc/api/remap/1.2/) → раздел отчётов «Краткий отчёт об остатках».

Configure these values in `server/.env`:

```sh
MOYSKLAD_BASE_URL=https://api.moysklad.ru/api/remap/1.2
MOYSKLAD_TOKEN=your_moysklad_bearer_token
MOYSKLAD_SKU_FIELD=code
```

To generate a Bearer token from your MoySklad login and password:

```sh
cd server
npm run moysklad:token
```

The script uses the MoySklad Remap 1.2 `POST /security/token` endpoint and prints the `MOYSKLAD_TOKEN=...` line for `server/.env`.

`MOYSKLAD_SKU_FIELD` controls how Medusa variant SKUs are matched in MoySklad. Supported values are `code`, `article`, and `externalCode`.

## Product 3D model upload (Medusa Admin)

This project adds a small Medusa Admin widget on the product details page that uploads a **GLB/GLTF** file and stores the public URL on product metadata:

- `handles_model_url`
- `handles_model_file_id`
- `handles_model_filename`
- `handles_model_mime`

Files are stored locally under `server/static/uploads` using Medusa’s File Module local provider, and are served from:

`{MEDUSA_BACKEND_URL}/static/...`

Make sure `server/.env` includes:

```sh
VITE_BACKEND_URL=http://localhost:9000
MEDUSA_BACKEND_URL=http://localhost:9000
```

If you previously committed real MoySklad credentials into an example env file, rotate that password/token in MoySklad.

## Current Scope

The storefront in `client/` still uses the static catalog in `client/lib/handles.ts`. Medusa is prepared as the commerce backend for products, variants, inventory, orders, payments, and future warehouse/acquiring integrations.

Next integration steps:

- Create regions, sales channels, products, variants, prices, and inventory in Medusa.
- Add a custom payment provider after choosing the acquiring API.
- Add warehouse sync workflows once the warehouse API contract is known.
- Replace the static catalog with Medusa Store API calls when the backend data model is ready.
