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
  под каждым фото можно выбрать покрытие — тогда в каталоге карточка этого
  покрытия покажет фото вместо 3D-модели, а на странице товара фото видно
  только при выбранном покрытии (фото без покрытия видны всегда);
- добавить покрытия, дать им понятные названия и загрузить JPG/PNG/WebP-текстуру;
- перечислить доступные межосевые размеры через запятую;
- задать префикс артикула;
- поменять цены в таблице **«Цены: покрытие × длина»** — в ячейках показаны
  текущие цены вариантов (в том числе изменённые в стандартном редакторе цен
  Medusa), достаточно исправить нужные;
- нажать **«Сохранить и обновить варианты»** — цены на сайте обновляются сразу,
  список вариантов ниже на странице перечитывается без перезагрузки.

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

### Письма менеджерам

Каждый новый заказ и каждая смена статуса (собирается, передан в доставку, в пути, готов к выдаче, доставлен, отменён — те же этапы, что видит покупатель) уходят письмом менеджерам из списка «Заказы» в админке: **Настройки → Уведомления менеджерам** (по адресу на строку, хранится в metadata магазина). Письмо ведёт на заказ в админке и содержит имя и контакты покупателя. Вопросы из чата идут по отдельному списку «Поддержка» там же. Пустой список → логин `SMTP_USER`. Один недоступный адрес не мешает остальным.

### Promo codes

The owner can create, schedule, limit, disable, and delete promo codes in Medusa Admin under
**Promotions**. Choose the promotion type and currency/percentage value, then add the desired
code under its campaign/application settings. Customers can apply or remove active codes in
the order summary on `/checkout`; Medusa validates all dates, usage limits, customer/product
rules, and calculates the discount server-side before payment.

### Medusa setup required for checkout

1. **Region** with at least one country (match `NEXT_PUBLIC_DEFAULT_REGION`, e.g. `ru` or `de`).
2. **Publishable API key** linked to the default sales channel.
3. **Products** with variants and prices in that region (inventory management is currently disabled).
4. **Checkout infrastructure** — stock location, Russia shipping zone, shipping options, and region payment providers. Docker runs this automatically after migrate (`seed-checkout`). Locally:

```sh
cd server && npm run seed:checkout
```

5. **Payment providers** on the region — `seed-checkout` always attaches the manual provider (the manager confirms and arranges payment) and adds Modulbank when it is registered. Yandex Pay appears when its API key is set (or `YANDEX_PAY_ENABLED=true`).

Modulbank, Yandex Pay and Yandex Delivery modules auto-enable when their credentials are present and the `*_ENABLED` flag is left empty. Set `*_ENABLED=false` to force them off.

### Модульбанк (оплата картой / СБП и облачные чеки)

Оплата картой идёт через интернет-эквайринг Модульбанка: витрина отправляет подписанную форму на страницу банка (`pay.modulbank.ru/pay`), банк списывает деньги в один этап и присылает результат на `POST {MEDUSA_BACKEND_URL}/hooks/modulbank`. Этот адрес указывать в кабинете банка не нужно — он передаётся в каждой форме (`callback_url`), но бэкенд должен быть доступен из интернета.

Чеки по 54-ФЗ пробивает сам банк через свой сервис **«Облачные чеки»** (Модулькасса): он подключается в личном кабинете Модульбанка к магазину, отдельная касса и ОФД не нужны. Сайт передаёт в форме `receipt_contact` (e-mail покупателя) и `receipt_items` — позиции собираются на сервере из корзины (`POST /store/carts/:id/modulbank-payment`), поэтому чек всегда совпадает с заказом. Система налогообложения и ставка НДС задаются переменными `MODULBANK_SNO` / `MODULBANK_VAT` и должны совпадать с настройками кассы в кабинете банка. Способы оплаты на странице банка (карта, СБП/QR) включаются там же — в форме сайт их не задаёт.

Переменные: `MODULBANK_MERCHANT`, `MODULBANK_SECRET_KEY` (из кабинета банка), `MODULBANK_TEST_MODE=true` для тестовых платежей (в кабинете есть тестовые карты), `MODULBANK_SNO`, `MODULBANK_VAT`, `MODULBANK_PAYMENT_OBJECT`, `MODULBANK_PAYMENT_METHOD`. Возвраты из админки Medusa уходят в банк через `/api/v1/refund` по `transaction_id`, который сохранён в платёжной сессии из callback-а; чек возврата формирует банк.

В checkout покупатель выбирает «Картой онлайн» (по умолчанию) или «Оплата после подтверждения» (ручной провайдер). После возврата со страницы банка витрина несколько раз пробует завершить корзину; если покупатель не вернулся, заказ всё равно создаётся из callback-а.

### Ozon и Яндекс Доставка

Backend регистрирует два fulfillment-провайдера:

- `fp_ozon_ozon` — варианты `ozon-pickup` (ПВЗ) и `ozon-courier` (курьер);
- `fp_yandex_yandex` — варианты `yandex-pickup` (ПВЗ) и `yandex-courier` (курьер).

Провайдер появляется, когда заполнены реквизиты (или явно `*_ENABLED=true`).
`seed:checkout` создаёт shipping options автоматически, если провайдер зарегистрирован.
Можно также настроить вручную в **Settings → Locations & Shipping**.

Активные варианты появляются на шаге доставки в checkout:

- **Яндекс ПВЗ** — встроенный виджет карты; в shipping method пишется `pickup_point_id`.
- **Ozon ПВЗ** — список точек по городу через `/store/delivery/ozon/pickup-points`;
  перед добавлением метода checkout вызывает `/store/delivery/ozon/quote` и сохраняет
  `warehouse_id`, `delivery_method_id`, `timeslot_id`, `map_point_id`, `quoted_amount`.
- Курьерские варианты запрашивают адрес доставки.

При создании fulfillment backend регистрирует заказ у перевозчика; отмена fulfillment
отменяет заявку.

Настройка Яндекс Доставки (для локальной проверки укажите тестовый host и выданные
тестовые значения):

```sh
YANDEX_DELIVERY_ENABLED=true
YANDEX_DELIVERY_API_URL=https://b2b.taxi.tst.yandex.net
YANDEX_DELIVERY_TOKEN=
YANDEX_DELIVERY_DROP_OFF_STATION_ID=
YANDEX_DELIVERY_STATION_ID=
YANDEX_DELIVERY_MERCHANT_ID=
```

Для **самопривоза на сортировочный центр** (не забор курьером со склада) в
`YANDEX_DELIVERY_DROP_OFF_STATION_ID` укажите **ID Станции СЦ** из
[списка складов для отправки](https://yandex.ru/support/delivery-profile/ru/other-day/warehouses.md).
Например, для Волгограда (ул. Землячки, 94):
`cec5d25c-fdf4-479d-baad-f88054025d6a`.

`YANDEX_DELIVERY_STATION_ID` — опциональный fallback или station_id склада
продавца для режима «забор курьером» (нужен график отгрузок в кабинете).

Для боевого контура замените host на `https://b2b-authproxy.taxi.yandex.net` и
используйте Bearer-токен и ID склада из личного кабинета.

Настройка Ozon Доставки (Seller API / Ozon Логистика для заказов со своего сайта):

```sh
OZON_DELIVERY_ENABLED=true
OZON_DELIVERY_API_URL=https://api-seller.ozon.ru
OZON_CLIENT_ID=
OZON_API_KEY=
OZON_WAREHOUSE_ID=
OZON_FIRST_MILE=drop_off
```

`OZON_WAREHOUSE_ID` — FBS-склад продавца в кабинете Ozon (источник для API).
`OZON_FIRST_MILE=drop_off` — схема как у Яндекс: вы **сами привозите** заказы на
пункт приёма Ozon (СЦ/ПВЗ приёма), настроенный для склада в кабинете; не забор
курьером. Для забора курьером укажите `OZON_FIRST_MILE=pickup`.

Карточки товаров должны существовать в кабинете Ozon (можно скрыть с витрины).
`offer_id` карточки должен совпадать с Medusa variant SKU, либо в metadata варианта
нужно задать числовой `ozon_sku`. Без этого quote/fulfillment вернут понятную ошибку.

Wildberries как last-mile для своего сайта официально не поддерживается: их API
обслуживает заказы маркетплейса (FBS/DBS), а не создание отправлений из внешнего checkout.

## Оплата через Яндекс Пэй

Backend создаёт заказ через Merchant API Яндекс Пэй и перенаправляет покупателя на
защищённую платёжную страницу. После возврата checkout проверяет статус заказа
напрямую через API Яндекса; параметрам redirect URL без серверной проверки он не
доверяет.

Для бейджей кешбэка/скидок и Сплита также задайте `YANDEX_PAY_MERCHANT_ID`. В
локальном sandbox используйте `YANDEX_PAY_TEST_MERCHANT_ID` и
`YANDEX_PAY_TEST_API_KEY`. Для показа обоих способов оплаты укажите
`YANDEX_PAY_METHODS=SPLIT,CARD`.

Callback URL для личного кабинета Яндекс Пэй:

```text
https://xn--k1aecbo.xn--p1ai
```

Путь `/v1/webhook` добавляется Яндексом автоматически. Backend проверяет JWT-подпись
через JWK соответствующего окружения и сверяет Merchant ID перед передачей события
платёжному модулю Medusa.

Получите Merchant API key в личном кабинете Яндекс Пэй и заполните `.env`:

```sh
YANDEX_PAY_ENABLED=true
YANDEX_PAY_API_URL=https://sandbox.pay.yandex.ru
YANDEX_PAY_API_KEY=
YANDEX_PAY_METHODS=CARD
YANDEX_PAY_TIMEOUT_MS=10000
YANDEX_PAY_TAX_CODE=
HANDLES_DEFAULT_CURRENCY=rub
```

В sandbox вместо API key используется Merchant ID. Для production замените API URL
на `https://pay.yandex.ru` и укажите рабочий Merchant API key. Чтобы добавить Сплит,
установите `YANDEX_PAY_METHODS=CARD,SPLIT`; состав корзины передаётся в Яндекс Пэй.

После перезапуска `seed:checkout` оставляет у региона только провайдер
`pp_yandex-pay_yandex-pay`. Полные возвраты из Medusa отправляются через
`/api/merchant/v2/orders/{order_id}/refund`. Если фискализация подключена
через Яндекс Пэй, задайте `YANDEX_PAY_TAX_CODE`
согласно ставке из документации и настройкам кассы. Перед боевым запуском отдельно
проверьте фискализацию в личном кабинете Яндекс Пэй в соответствии с вашей кассой и
системой налогообложения.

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

## Вопросы покупателей (чат + база знаний)

Виджет «Спросить продавца» стоит на всех страницах витрины: спросить можно без входа и без номера заказа. Диалог живёт по паре id + секретный ключ в браузере покупателя; если покупатель вошёл, тред дополнительно привязан к его Customer. Виджет опрашивает сервер, пока открыт; если покупатель оставил e-mail, ответ ещё и уходит письмом со ссылкой обратно в диалог.

Продавец отвечает в админке: **Вопросы покупателей** → вкладка «Диалоги». У каждого своего ответа есть кнопка «В базу знаний» — она подставляет вопрос покупателя и ответ, оба текста правятся перед сохранением (имена, адреса и номера заказов надо убрать). Вкладка «База знаний» хранит эти пары и отдаёт их кнопкой «Скачать JSONL»: по строке на пару в формате `{"messages":[{system},{user},{assistant}]}` — файл сразу годится для дообучения модели. Сырые переписки в выгрузку не попадают.

Копия нового вопроса уходит по списку «Поддержка» в админке (см. «Письма менеджерам»). Переменная `SUPPORT_EXPORT_SYSTEM_PROMPT` — системная строка в каждой строке выгрузки.

Капча: на первое сообщение нового диалога ставится Yandex SmartCaptcha — задайте `SUPPORT_CAPTCHA_SITE_KEY` и `SUPPORT_CAPTCHA_SECRET` (оба сразу, иначе проверка выключена). Ключи берутся в консоли Yandex Cloud → SmartCaptcha. Витрину пересобирать не нужно: виджет спрашивает ключ у `GET /store/support/config`. Ответы покупателя внутри уже открытого диалога капчей не спрашиваются — их держит секретный ключ треда. Если сервис капчи недоступен, вопрос всё равно проходит: магазин не должен переставать принимать вопросы из-за чужой аварии, лимиты по адресу при этом остаются.

Ограничения без входа: не более 5 новых диалогов в час с одного адреса (хранится солёный хэш, не сам адрес), до 100 сообщений покупателя в диалоге и 4000 символов в сообщении.

## Current Scope

The catalog loads from Medusa when configured, otherwise falls back to `client/lib/handles.ts`. MoySklad stock API exists on the backend but is not yet shown on the PDP.

Not done yet:

- Warehouse sync workflows and stock display on the storefront.
