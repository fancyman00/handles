# Handles Commerce Stack

This repository contains the current Next.js storefront in `client/` and a separate Medusa commerce backend in `server/`.

## Local Services

### PostgreSQL + Redis only

```sh
docker compose up -d postgres redis
```

### Full stack — local testing (recommended on your machine)

No nginx, no SSL, no `/etc/hosts`. Services are published on localhost:

```sh
cp docker-env.local.example .env
# set NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY=pk_... in .env

docker compose -f docker-compose.yml -f docker-compose.local.yml up --build
```

- Storefront: `http://localhost:3000`
- Medusa API + Admin: `http://localhost:9000` (Admin at `http://localhost:9000/app`)

Rebuild the storefront image after changing `NEXT_PUBLIC_*` in `.env`.

### Full stack — production-like (nginx + HTTPS domains)

```sh
cp docker-env.example .env
# edit domains and secrets; place TLS certs in docker/nginx/ssl/

docker compose up --build
```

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

### Admin login (first time or forgot password)

There is no default password. Create the first admin:

```sh
docker exec handles_medusa_backend npx medusa user -e admin@example.com -p 'your-password'
```

If the user already exists (`already exists` error), reset the password:

```sh
docker exec handles_medusa_backend npx medusa exec ./src/scripts/reset-admin-password.ts admin@example.com your-password
```

Then sign in at http://localhost:9000/app .

For local Docker (`docker-compose.local.yml`), Medusa runs with `NODE_ENV=development` so session cookies work over plain `http://localhost`. If login returns 200 but the dashboard loops back to login (401 on `/admin/users/me`), recreate the stack: `docker compose -f docker-compose.yml -f docker-compose.local.yml up -d --force-recreate medusa`.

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

`{MEDUSA_BACKEND_URL}/static/uploads/...`

Make sure `server/.env` includes:

```sh
VITE_BACKEND_URL=http://localhost:9000
MEDUSA_BACKEND_URL=http://localhost:9000
```

### Простая карточка товара для продавца

Откройте отдельный пункт меню **«Товары магазина»** и выберите нужную ручку. В блоке
**«Карточка ручки»** продавец может без
редактирования JSON:

- заполнить коллекцию, дизайнера, габариты, материалы и срок изготовления;
- загрузить фотокарточки, поменять их порядок; первое фото становится обложкой;
- добавить покрытия, дать им понятные названия и загрузить JPG/PNG/WebP-текстуру;
- перечислить доступные межосевые размеры через запятую;
- задать одну цену и префикс артикула;
- нажать **«Сохранить и обновить варианты»**.

Каждая комбинация покрытия и размера становится вариантом товара. Складской учёт
для этих вариантов намеренно выключен. Текстура выбранного покрытия применяется в
3D-карточке и в студии примерки. Две исходные модели ручек остаются двумя товарами,
а цвета и размеры ведутся как их варианты.

If you previously committed real MoySklad credentials into an example env file, rotate that password/token in MoySklad.

## Storefront checkout (cart → order)

When `NEXT_PUBLIC_MEDUSA_BACKEND_URL` and `NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY` are set, the storefront supports:

- **Bag** (`/cart`) — line items via Medusa Store API, persisted in `localStorage` (`handles_cart_id`)
- **Checkout** (`/checkout`) — address, shipping option, payment session, `cart.complete`
- **Order confirmation** (`/order/[id]`)

Without Medusa keys, the catalogue still renders from `client/lib/handles.ts`, but add-to-bag is disabled.

### Medusa setup required for checkout

1. **Region** with at least one country (match `NEXT_PUBLIC_DEFAULT_REGION`, e.g. `ru` or `de`).
2. **Publishable API key** linked to the default sales channel.
3. **Products** with variants and prices in that region (inventory management is currently disabled).
4. **Shipping options** for the region (Settings → Locations / Shipping in Medusa Admin).
5. **Payment provider** on the region — use **Manual System Payment** for a smoke test, then enable `pp_modulbank_modulbank` for Modulbank.

### Ozon и Яндекс Доставка

Backend регистрирует два fulfillment-провайдера:

- `fp_ozon_ozon` — варианты `ozon-pickup` (ПВЗ) и `ozon-courier` (курьер);
- `fp_yandex_yandex` — варианты `yandex-pickup` (ПВЗ) и `yandex-courier` (курьер).

Провайдер появляется только когда соответствующий флаг `*_ENABLED=true` и заполнены
реквизиты. После перезапуска backend откройте **Settings → Locations & Shipping**
в Medusa Admin:

1. Выберите склад и подключите к нему Ozon и Yandex.
2. В зоне доставки России создайте нужные shipping options, например
   **«Ozon — ПВЗ»** и **«Яндекс Доставка — курьер»**.
3. Выберите соответствующий service code. Для Яндекса используйте calculated price:
   цена будет получена из API при добавлении способа в корзину. Для Ozon цена пока
   задаётся фиксированно, а выбранный склад и таймслот должны прийти из Ozon checkout.

Активные варианты автоматически появятся на шаге доставки в checkout. Для Яндекс ПВЗ
checkout загружает точки выбранного города и сохраняет `pickup_point_id` в shipping
method. При создании fulfillment backend регистрирует заказ в Яндекс Доставке; отмена
fulfillment вызывает отмену заявки перевозчика.

Настройка Яндекс Доставки (для локальной проверки укажите тестовый host и выданные
тестовые значения):

```sh
YANDEX_DELIVERY_ENABLED=true
YANDEX_DELIVERY_API_URL=https://b2b.taxi.tst.yandex.net
YANDEX_DELIVERY_TOKEN=
YANDEX_DELIVERY_STATION_ID=
YANDEX_DELIVERY_MERCHANT_ID=
```

Для боевого контура замените host на `https://b2b-authproxy.taxi.yandex.net` и
используйте Bearer-токен и ID склада из личного кабинета.

Настройка Ozon Seller API:

```sh
OZON_DELIVERY_ENABLED=true
OZON_DELIVERY_API_URL=https://api-seller.ozon.ru
OZON_CLIENT_ID=
OZON_API_KEY=
```

Для автоматического создания отправления Ozon каждому варианту нужен числовой Ozon
SKU, а shipping method должен содержать выбранные `warehouse_id`,
`delivery_method_id` и таймслот из `/v2/delivery/checkout`. Без этих данных backend
не создаёт ошибочную заявку и возвращает понятную ошибку в Medusa Admin.

## Оплата через Модульбанк

В backend добавлен провайдер интернет-эквайринга Модульбанка. Покупатель
перенаправляется на `https://pay.modulbank.ru/pay`, поэтому магазин не принимает и
не хранит карточные данные. Medusa создаёт заказ только после проверки подписанного
callback со статусом `COMPLETE`.

В личном кабинете Модульбанка откройте **Ещё → Интернет-эквайринг → Интеграции →
Модули для сайта** и скопируйте идентификатор магазина и тестовый секретный ключ:

```sh
MODULBANK_ENABLED=true
MODULBANK_PAYMENT_URL=https://pay.modulbank.ru/pay
MODULBANK_MERCHANT=
MODULBANK_SECRET_KEY=
MODULBANK_TEST_MODE=true
HANDLES_DEFAULT_CURRENCY=rub
```

После перезапуска включите для региона **Россия / RUB** провайдер
`pp_modulbank_modulbank`. Callback формируется автоматически:
`https://<backend>/hooks/payment/pp_modulbank_modulbank`; backend должен быть доступен
Модульбанку по публичному HTTPS. Перед промышленным запуском замените ключ на рабочий
и установите `MODULBANK_TEST_MODE=false`.

Автоматические возвраты пока заблокированы: для них нужно сохранять выданный банком
`transaction_id` и передавать данные чека, если подключена онлайн-касса.

## Оплата через ПСБ (опционально)

В backend добавлен платёжный провайдер ПСБ для одностадийной оплаты (`TRTYPE=1`).
Покупатель перенаправляется на защищённую страницу банка; магазин не принимает и не
хранит карточные данные. Подписанный callback ПСБ проверяется через HMAC-SHA256, после
чего Medusa завершает корзину и создаёт заказ.

Получите у ПСБ параметры виртуального терминала и заполните `.env`:

```sh
PSB_ENABLED=true
PSB_GATEWAY_URL=https://test.3ds.payment.ru/cgi-bin/cgi_link
PSB_TERMINAL=
PSB_MERCHANT=
PSB_MERCHANT_NAME=
PSB_COMPONENT_1=
PSB_COMPONENT_2=
HANDLES_DEFAULT_CURRENCY=rub
```

Для промышленного контура банк обычно выдаёт адрес
`https://3ds.payment.ru/cgi-bin/cgi_link`; используйте адрес именно из письма ПСБ.
После перезапуска откройте регион **Россия / RUB** в Medusa Admin и включите провайдер
`pp_psb_psb`. Тест нужно выполнять с выданными банком тестовыми реквизитами.

Важно: для реального запуска интернет-магазину также нужна фискализация по 54-ФЗ.
Автоматический возврат через Medusa пока специально заблокирован: для него требуется
сохранять и сверять выданные ПСБ `RRN` и `INT_REF`.

### Catalog: 2 handles × 3 colors × 10 sizes

Seed the default catalog (Meridian 01 + Crescent Lune, 30 variants each):

```sh
cd server
npm run seed:handles
```

In **Medusa Admin → Product**, use the **Handles catalog matrix** widget:

- Add named finishes and upload a texture for each finish
- Enter sizes as a comma-separated list, then set SKU prefix and price
- Click **Сохранить и обновить варианты** (creates/updates/deletes variants to match the matrix)

Product options: **Color** + **Size** (e.g. `Brass` / `96 mm`). Each variant gets metadata `handles_finish` and `handles_size_mm` for the storefront picker.

### Variant metadata (optional overrides)

```text
handles_finish=brass
handles_size_mm=128
```

If omitted, values are taken from Color/Size options.

## Current Scope

The catalog loads from Medusa when configured, otherwise falls back to `client/lib/handles.ts`. MoySklad stock API exists on the backend but is not yet shown on the PDP.

Next integration steps:

- Add PSB refund reconciliation and online-cash-register receipt data.
- Add warehouse sync workflows and stock display on the storefront.
- Customer accounts and order history (Medusa auth).
- Transactional email (order confirmation).
