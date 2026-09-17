import type { Locale } from "@/lib/i18n/types";

export type LegalKind = "offer" | "privacy" | "consent" | "returns";

export type LegalSection = { heading: string; paragraphs: string[] };
export type LegalDoc = { title: string; updated: string; intro?: string; sections: LegalSection[] };

export const SELLER = {
  name: "ИП Жайворонок Тарас Валерьевич",
  nameEn: "Sole proprietor Taras V. Zhayvoronok (IP)",
  inn: "344110936403",
  ogrnip: "324344300002115",
  addressRu:
    "Республика Дагестан, г. Дербент, ул. Графа Воронцова, 99; г. Волгоград, ул. Космонавтов, 39, кв. 61",
  addressEn:
    "Republic of Dagestan, Derbent, Grafa Vorontsova st., 99; Volgograd, Kosmonavtov st., 39, apt. 61",
  phone: "+7 961 665 51 88",
  email: "hello@лонсо.рф",
  site: "лонсо.рф",
};

const UPDATED = "17.09.2026";

const ru: Record<LegalKind, LegalDoc> = {
  offer: {
    title: "Публичная оферта",
    updated: UPDATED,
    intro:
      "Настоящий документ является официальным предложением (публичной офертой) продавца заключить договор розничной купли-продажи товаров дистанционным способом на условиях, изложенных ниже (ст. 435, 437 ГК РФ). Оформление заказа на сайте означает полное и безоговорочное принятие этих условий (акцепт).",
    sections: [
      {
        heading: "1. Продавец",
        paragraphs: [
          `Индивидуальный предприниматель Жайворонок Тарас Валерьевич, ИНН ${SELLER.inn}, ОГРНИП ${SELLER.ogrnip}.`,
          `Адрес: ${SELLER.addressRu}.`,
          `Телефон: ${SELLER.phone}. Электронная почта: ${SELLER.email}. Сайт: ${SELLER.site} (далее — «Сайт»).`,
        ],
      },
      {
        heading: "2. Предмет договора",
        paragraphs: [
          "Продавец передаёт в собственность Покупателя мебельные ручки и сопутствующие товары, представленные на Сайте, а Покупатель принимает и оплачивает их на условиях настоящей оферты.",
          "Описание, характеристики, покрытия, размеры и цена каждого товара указаны на странице товара. Изображения и 3D-модели носят иллюстративный характер; оттенок покрытия может незначительно отличаться от отображения на экране.",
        ],
      },
      {
        heading: "3. Оформление заказа",
        paragraphs: [
          "Заказ оформляется через корзину на Сайте. Покупатель указывает имя, телефон, электронную почту и выбирает пункт выдачи или самовывоз. Договор считается заключённым с момента подтверждения заказа Продавцом (письмо или сообщение с номером заказа).",
          "Продавец вправе отказать в подтверждении заказа при отсутствии товара, ошибке в цене или невозможности связаться с Покупателем; уплаченные суммы в этом случае возвращаются в полном объёме.",
        ],
      },
      {
        heading: "4. Цена и оплата",
        paragraphs: [
          "Цены указаны в рублях РФ за одну ручку и действительны на момент оформления заказа. Цена подтверждённого заказа не изменяется.",
          "Способы оплаты: (а) банковской картой онлайн на защищённой платёжной странице банка-эквайера АО «Модульбанк» — данные карты вводятся на стороне банка и Продавцу не передаются; (б) по счёту или иным способом, согласованным с менеджером после оформления заказа (в том числе для юридических лиц).",
          "Кассовый чек в соответствии с 54-ФЗ направляется на электронную почту или телефон, указанные при оформлении.",
        ],
      },
      {
        heading: "5. Доставка",
        paragraphs: [
          "Доставка по России бесплатна. Заказ передаётся в пункт выдачи Яндекс Доставки, Ozon или Wildberries, выбранный Покупателем при оформлении, либо выдаётся со склада Продавца. Курьерская доставка до двери не осуществляется.",
          "Заказ передаётся в доставку в течение 24 часов после подтверждения и оплаты (рабочие дни). Срок доставки зависит от службы доставки и региона; Продавец сообщает трек-номер и статус заказа по электронной почте и в личном кабинете.",
          "Право собственности и риск случайной гибели товара переходят к Покупателю в момент получения заказа в пункте выдачи или на складе.",
        ],
      },
      {
        heading: "6. Возврат и обмен",
        paragraphs: [
          "Покупатель вправе отказаться от товара надлежащего качества в любое время до его передачи и в течение 7 дней после получения (ст. 26.1 Закона РФ «О защите прав потребителей»), если сохранены товарный вид, потребительские свойства и упаковка, а ручки не устанавливались.",
          "При обнаружении недостатков Покупатель вправе требовать замены, устранения недостатков, соразмерного уменьшения цены или возврата уплаченной суммы (ст. 18 Закона «О защите прав потребителей»).",
          "Подробный порядок возврата, сроки и гарантийные условия изложены на странице «Возврат и гарантия», которая является частью настоящей оферты.",
        ],
      },
      {
        heading: "7. Персональные данные",
        paragraphs: [
          "Оформляя заказ, Покупатель даёт согласие на обработку персональных данных на условиях Политики конфиденциальности и Согласия на обработку персональных данных, опубликованных на Сайте.",
        ],
      },
      {
        heading: "8. Прочие условия",
        paragraphs: [
          "Продавец вправе изменять условия оферты; новая редакция действует с момента публикации на Сайте и применяется к заказам, оформленным после публикации.",
          "Претензии направляются на электронную почту Продавца и рассматриваются в течение 10 дней. Во всём, что не урегулировано настоящей офертой, стороны руководствуются законодательством Российской Федерации.",
        ],
      },
    ],
  },
  returns: {
    title: "Возврат и гарантия",
    updated: UPDATED,
    intro:
      "Порядок оплаты, возврата денежных средств и гарантийных обязательств для заказов, оформленных на сайте лонсо.рф. Условия основаны на Законе РФ «О защите прав потребителей» и Правилах продажи товаров дистанционным способом.",
    sections: [
      {
        heading: "Оплата",
        paragraphs: [
          "Онлайн-оплата картой проходит на странице банка-эквайера (АО «Модульбанк»). Принимаются карты МИР, Visa и Mastercard российских банков. Списание происходит сразу; заказ переходит в обработку после подтверждения оплаты банком.",
          "Если оплата не прошла, заказ сохраняется — его можно оплатить повторно из личного кабинета или согласовать другой способ оплаты с менеджером.",
        ],
      },
      {
        heading: "Возврат товара надлежащего качества",
        paragraphs: [
          "Вы можете отказаться от заказа до его получения и в течение 7 дней после получения. Ручки должны быть без следов установки, в оригинальной упаковке, с сохранённым товарным видом.",
          `Напишите на ${SELLER.email} или позвоните ${SELLER.phone}, укажите номер заказа и причину. Мы вышлем адрес для возврата и инструкцию. Расходы на обратную пересылку товара надлежащего качества несёт Покупатель.`,
          "Деньги возвращаются в течение 10 дней с момента получения возвращённого товара Продавцом, за вычетом расходов Продавца на доставку возвращённого товара (если такие расходы были).",
        ],
      },
      {
        heading: "Возврат товара с недостатками",
        paragraphs: [
          "Если ручка пришла повреждённой, с дефектом покрытия или не соответствует описанию, сфотографируйте упаковку, товар и маркировку до установки и свяжитесь с нами в течение 7 дней после получения. Мы заменим товар или вернём деньги; доставка при замене — за наш счёт.",
          "Требования по недостаткам принимаются в течение гарантийного срока, а если он не установлен — в разумный срок, но не позднее двух лет с даты передачи товара (ст. 19 Закона «О защите прав потребителей»). При необходимости проводится проверка качества; её срок не превышает 20 дней.",
        ],
      },
      {
        heading: "Как возвращаются деньги",
        paragraphs: [
          "Возврат производится тем же способом, которым была совершена оплата: на карту — через банк-эквайер, по счёту — на расчётный счёт плательщика. Срок зачисления средств на карту после возврата — обычно от 3 до 10 рабочих дней в зависимости от банка-эмитента.",
        ],
      },
      {
        heading: "Гарантия",
        paragraphs: [
          "Гарантия распространяется на целостность профиля, крепёж и покрытие при использовании ручек по назначению с соблюдением рекомендаций по уходу (страница «Уход»). Гарантия не распространяется на механические повреждения, следы абразивной чистки, воздействие агрессивной химии и дефекты, возникшие при установке.",
        ],
      },
    ],
  },
  privacy: {
    title: "Политика конфиденциальности",
    updated: UPDATED,
    intro:
      "Настоящая Политика определяет порядок обработки и защиты персональных данных пользователей сайта лонсо.рф в соответствии с Федеральным законом от 27.07.2006 № 152-ФЗ «О персональных данных».",
    sections: [
      {
        heading: "1. Оператор",
        paragraphs: [
          `Индивидуальный предприниматель Жайворонок Тарас Валерьевич, ИНН ${SELLER.inn}, ОГРНИП ${SELLER.ogrnip}, адрес: ${SELLER.addressRu}. Контакт по вопросам персональных данных: ${SELLER.email}, ${SELLER.phone}.`,
        ],
      },
      {
        heading: "2. Какие данные обрабатываются",
        paragraphs: [
          "Имя, номер телефона, адрес электронной почты, выбранный пункт выдачи, состав и история заказов, данные учётной записи личного кабинета, переписка с Оператором.",
          "Технические данные: IP-адрес, тип браузера и устройства, файлы cookie, необходимые для работы корзины, авторизации и запоминания языка сайта. Данные банковских карт Оператор не получает и не хранит — они вводятся на защищённой странице банка-эквайера.",
        ],
      },
      {
        heading: "3. Цели и основания обработки",
        paragraphs: [
          "Заключение и исполнение договора купли-продажи: оформление, оплата, доставка и выдача заказа, направление кассового чека, уведомлений о статусе заказа и ответов на обращения.",
          "Ведение личного кабинета и истории заказов; ответ на запросы помощи с подбором; исполнение требований законодательства о бухгалтерском учёте и применении контрольно-кассовой техники.",
          "Основания: договор с субъектом персональных данных, согласие субъекта, требования закона.",
        ],
      },
      {
        heading: "4. Передача третьим лицам",
        paragraphs: [
          "Данные передаются только в объёме, необходимом для исполнения заказа: службам доставки и пунктам выдачи (Яндекс Доставка, Ozon, Wildberries), банку-эквайеру (АО «Модульбанк») и оператору фискальных данных для формирования чека, хостинг-провайдеру, на серверах которого размещён сайт. Данные хранятся и обрабатываются на территории Российской Федерации.",
          "Оператор не продаёт персональные данные и не передаёт их в рекламных целях.",
        ],
      },
      {
        heading: "5. Сроки хранения",
        paragraphs: [
          "Данные заказов хранятся в течение срока, необходимого для исполнения договора и гарантийных обязательств, а также в сроки, установленные налоговым и бухгалтерским законодательством (не менее 5 лет). Данные, обрабатываемые на основании согласия, хранятся до отзыва согласия. Учётная запись удаляется по запросу пользователя.",
        ],
      },
      {
        heading: "6. Права пользователя",
        paragraphs: [
          `Пользователь вправе получить сведения об обработке своих данных, потребовать их уточнения, блокирования или удаления, отозвать согласие на обработку. Запросы направляются на ${SELLER.email} и рассматриваются в течение 10 рабочих дней.`,
        ],
      },
      {
        heading: "7. Защита данных",
        paragraphs: [
          "Оператор применяет организационные и технические меры: соединение по HTTPS, ограничение доступа к данным, хранение паролей в хешированном виде, резервное копирование. Cookie можно отключить в настройках браузера; часть функций сайта (корзина, вход в кабинет) при этом может не работать.",
        ],
      },
      {
        heading: "8. Изменения",
        paragraphs: [
          "Оператор вправе обновлять Политику. Актуальная редакция всегда доступна на этой странице с указанием даты обновления.",
        ],
      },
    ],
  },
  consent: {
    title: "Согласие на обработку персональных данных",
    updated: UPDATED,
    sections: [
      {
        heading: "Текст согласия",
        paragraphs: [
          `Отправляя форму на сайте лонсо.рф или оформляя заказ, я даю согласие Индивидуальному предпринимателю Жайворонку Тарасу Валерьевичу (ИНН ${SELLER.inn}, ОГРНИП ${SELLER.ogrnip}) на обработку моих персональных данных: имени, номера телефона, адреса электронной почты, выбранного пункта выдачи и содержания обращения.`,
          "Цели обработки: ответ на обращение, подбор товара, оформление, оплата и доставка заказа, направление кассового чека и уведомлений о заказе, ведение личного кабинета.",
          "Согласие охватывает сбор, запись, систематизацию, накопление, хранение, уточнение, использование, передачу службам доставки, банку-эквайеру и оператору фискальных данных в объёме, необходимом для исполнения заказа, а также удаление и уничтожение данных.",
          `Согласие действует до его отзыва. Отозвать согласие можно письмом на ${SELLER.email}; после отзыва данные удаляются, кроме тех, хранение которых требуется законом. Подробнее — в Политике конфиденциальности.`,
        ],
      },
    ],
  },
};

const en: Record<LegalKind, LegalDoc> = {
  offer: {
    title: "Public offer",
    updated: UPDATED,
    intro:
      "This document is the seller's public offer to conclude a distance retail sale contract on the terms below (Articles 435 and 437 of the Civil Code of the Russian Federation). Placing an order on the site constitutes full acceptance of these terms.",
    sections: [
      {
        heading: "1. Seller",
        paragraphs: [
          `${SELLER.nameEn}, INN ${SELLER.inn}, OGRNIP ${SELLER.ogrnip}.`,
          `Address: ${SELLER.addressEn}.`,
          `Phone: ${SELLER.phone}. Email: ${SELLER.email}. Website: ${SELLER.site} (the "Site").`,
        ],
      },
      {
        heading: "2. Subject",
        paragraphs: [
          "The Seller sells furniture handles and related goods listed on the Site; the Buyer accepts and pays for them under these terms.",
          "Description, specifications, finishes, sizes and price of every product are stated on its page. Renders and 3D models are illustrative; the finish shade may differ slightly from the screen.",
        ],
      },
      {
        heading: "3. Ordering",
        paragraphs: [
          "Orders are placed through the cart. The Buyer provides name, phone, email and picks a pickup point or warehouse collection. The contract is concluded once the Seller confirms the order (message with the order number).",
          "The Seller may decline an order if the goods are unavailable, the price was listed in error or the Buyer cannot be reached; any amount paid is refunded in full.",
        ],
      },
      {
        heading: "4. Price and payment",
        paragraphs: [
          "Prices are in Russian roubles per handle and apply at the moment of ordering. The price of a confirmed order does not change.",
          "Payment: (a) by bank card online on the secure payment page of the acquiring bank Modulbank — card details are entered on the bank's side and never reach the Seller; (b) by invoice or another method agreed with a manager after ordering (including for legal entities).",
          "A fiscal receipt under Federal Law 54-FZ is sent to the email or phone provided at checkout.",
        ],
      },
      {
        heading: "5. Delivery",
        paragraphs: [
          "Delivery across Russia is free. The order is handed to a Yandex Delivery, Ozon or Wildberries pickup point chosen at checkout, or collected from the Seller's warehouse. There is no door-to-door courier option.",
          "Orders are dispatched within 24 hours after confirmation and payment (working days). Transit time depends on the carrier and region; the tracking number and status are sent by email and shown in the account.",
          "Title and risk pass to the Buyer when the order is collected at the pickup point or warehouse.",
        ],
      },
      {
        heading: "6. Returns and exchange",
        paragraphs: [
          "The Buyer may cancel goods of proper quality at any time before receipt and within 7 days after receipt (Article 26.1 of the Consumer Rights Protection Law) provided the presentation, consumer properties and packaging are intact and the handles were not installed.",
          "For defective goods the Buyer may demand replacement, repair, a price reduction or a refund (Article 18 of the Consumer Rights Protection Law).",
          "The detailed procedure, timelines and warranty terms are on the Returns & warranty page, which forms part of this offer.",
        ],
      },
      {
        heading: "7. Personal data",
        paragraphs: [
          "By ordering, the Buyer consents to personal data processing under the Privacy policy and the Personal data consent published on the Site.",
        ],
      },
      {
        heading: "8. Other",
        paragraphs: [
          "The Seller may amend this offer; the new version applies from publication to orders placed afterwards.",
          "Claims are sent to the Seller's email and answered within 10 days. Anything not covered here is governed by the law of the Russian Federation.",
        ],
      },
    ],
  },
  returns: {
    title: "Returns and warranty",
    updated: UPDATED,
    intro:
      "How payment, refunds and warranty work for orders placed on лонсо.рф, based on the Russian Consumer Rights Protection Law and the Distance Selling Rules.",
    sections: [
      {
        heading: "Payment",
        paragraphs: [
          "Online card payment runs on the acquiring bank's page (Modulbank). MIR, Visa and Mastercard cards issued by Russian banks are accepted. The amount is charged immediately; the order is processed once the bank confirms payment.",
          "If a payment fails, the order is kept — pay again from your account or agree another method with a manager.",
        ],
      },
      {
        heading: "Returning goods of proper quality",
        paragraphs: [
          "You may cancel before receipt and within 7 days after receipt. Handles must be uninstalled, in the original packaging and in saleable condition.",
          `Write to ${SELLER.email} or call ${SELLER.phone} with the order number and reason. We send the return address and instructions. Return shipping of proper-quality goods is paid by the Buyer.`,
          "The refund is made within 10 days of the Seller receiving the returned goods, less the Seller's cost of shipping the returned goods, if any.",
        ],
      },
      {
        heading: "Returning defective goods",
        paragraphs: [
          "If a handle arrives damaged, with a finish defect or not as described, photograph the packaging, the item and the marking before installation and contact us within 7 days of receipt. We replace the item or refund; replacement delivery is at our expense.",
          "Defect claims are accepted during the warranty period or, where none is set, within a reasonable time not exceeding two years from delivery (Article 19 of the Consumer Rights Protection Law). A quality check, if needed, takes no more than 20 days.",
        ],
      },
      {
        heading: "How refunds are paid",
        paragraphs: [
          "Refunds go back the same way the payment was made: to the card via the acquiring bank, or to the payer's bank account for invoice payments. Card refunds usually post within 3–10 business days depending on the issuing bank.",
        ],
      },
      {
        heading: "Warranty",
        paragraphs: [
          "The warranty covers the profile, fasteners and finish under normal use with the published care guidance. It does not cover mechanical damage, abrasive cleaning, aggressive chemicals or defects caused during installation.",
        ],
      },
    ],
  },
  privacy: {
    title: "Privacy policy",
    updated: UPDATED,
    intro:
      "This Policy sets out how personal data of лонсо.рф users is processed and protected under Federal Law No. 152-FZ of 27 July 2006 “On Personal Data”.",
    sections: [
      {
        heading: "1. Operator",
        paragraphs: [
          `${SELLER.nameEn}, INN ${SELLER.inn}, OGRNIP ${SELLER.ogrnip}, address: ${SELLER.addressEn}. Personal data contact: ${SELLER.email}, ${SELLER.phone}.`,
        ],
      },
      {
        heading: "2. Data we process",
        paragraphs: [
          "Name, phone number, email, chosen pickup point, order contents and history, account details, correspondence with the Operator.",
          "Technical data: IP address, browser and device type, cookies needed for the cart, sign-in and language preference. The Operator never receives or stores card details — they are entered on the acquiring bank's secure page.",
        ],
      },
      {
        heading: "3. Purposes and legal basis",
        paragraphs: [
          "Concluding and performing the sale contract: ordering, payment, delivery and handover, sending the fiscal receipt, order status notifications and replies to enquiries.",
          "Running the account and order history; answering selection requests; meeting accounting and cash-register legislation.",
          "Basis: contract with the data subject, the subject's consent, legal requirements.",
        ],
      },
      {
        heading: "4. Sharing",
        paragraphs: [
          "Data is shared only as needed to fulfil the order: with carriers and pickup networks (Yandex Delivery, Ozon, Wildberries), the acquiring bank (Modulbank) and the fiscal data operator for the receipt, and the hosting provider running the site. Data is stored and processed in the Russian Federation.",
          "The Operator does not sell personal data or share it for advertising.",
        ],
      },
      {
        heading: "5. Retention",
        paragraphs: [
          "Order data is kept for as long as needed to perform the contract and warranty obligations and for the periods required by tax and accounting law (at least 5 years). Data processed on the basis of consent is kept until consent is withdrawn. Accounts are deleted on request.",
        ],
      },
      {
        heading: "6. Your rights",
        paragraphs: [
          `You may request information about the processing, ask for correction, blocking or deletion, and withdraw consent. Requests go to ${SELLER.email} and are answered within 10 working days.`,
        ],
      },
      {
        heading: "7. Security",
        paragraphs: [
          "Organisational and technical measures include HTTPS, restricted access, hashed passwords and backups. Cookies can be disabled in the browser; some features (cart, sign-in) may then stop working.",
        ],
      },
      {
        heading: "8. Changes",
        paragraphs: [
          "The Operator may update this Policy. The current version is always on this page with the update date.",
        ],
      },
    ],
  },
  consent: {
    title: "Personal data consent",
    updated: UPDATED,
    sections: [
      {
        heading: "Consent text",
        paragraphs: [
          `By submitting a form on лонсо.рф or placing an order, I consent to the ${SELLER.nameEn} (INN ${SELLER.inn}, OGRNIP ${SELLER.ogrnip}) processing my personal data: name, phone number, email, chosen pickup point and the content of my enquiry.`,
          "Purposes: replying to the enquiry, product selection, ordering, payment and delivery, sending the fiscal receipt and order notifications, running the account.",
          "The consent covers collection, recording, systematisation, accumulation, storage, updating, use, transfer to carriers, the acquiring bank and the fiscal data operator to the extent needed to fulfil the order, and deletion.",
          `The consent is valid until withdrawn by writing to ${SELLER.email}; after withdrawal the data is deleted except where retention is required by law. See the Privacy policy for details.`,
        ],
      },
    ],
  },
};

export const LEGAL_DOCS: Record<Locale, Record<LegalKind, LegalDoc>> = { ru, en };
