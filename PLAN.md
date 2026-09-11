# Customer Cabinet

Storefront Customers can sign in, see Orders, and reuse SavedPickupPoints. Guest checkout stays. Spec: [#1](https://github.com/fancyman00/handles/issues/1). Language: [CONTEXT.md](./CONTEXT.md). Decisions: [ADR 0001](./docs/adr/0001-customer-sign-in-and-verified-email.md), [ADR 0002](./docs/adr/0002-guest-orders-and-saved-pickup-points.md).

## Graph

```
#2 password Cabinet
    └── #3 signed-in Orders
            ├── #4 Verified email + Guest Order attach
            │       └── #6 Yandex Sign-in
            │               └── #7 VK Sign-in
            └── #5 SavedPickupPoints
```

`#4` and `#5` can proceed in parallel after `#3`. `#7` reuses the OAuth pattern from `#6` and adds the no-email Cabinet gate.

## Frontier

Start at **[#2](https://github.com/fancyman00/handles/issues/2)**. Everything else is blocked until its parents close.

## Tickets

| # | Title | Blocked by | Delivers |
|---|--------|------------|----------|
| [#2](https://github.com/fancyman00/handles/issues/2) | Password Customer can register, sign in, and open a Cabinet profile | — | Register / sign-in / sign-out, session across restart, Cabinet profile, Guest checkout still works, HTTP test seam |
| [#3](https://github.com/fancyman00/handles/issues/3) | Signed-in Customer sees their Orders in the Cabinet | #2 | Login at checkout, cart merge, Order list and card, Guest confirmation page unchanged |
| [#4](https://github.com/fancyman00/handles/issues/4) | Verified email attaches Guest Orders and unlocks email change and password reset | #3 | Confirmation letter, Guest history only after Verified email, reset and email change |
| [#5](https://github.com/fancyman00/handles/issues/5) | Signed-in Customer reuses SavedPickupPoints | #3 | CRUD + auto-save on pickup checkout + last-used default per Carrier |
| [#6](https://github.com/fancyman00/handles/issues/6) | Customer can sign in with Yandex | #4 | Yandex Sign-in method, bind/unbind, verified Yandex wins unverified password |
| [#7](https://github.com/fancyman00/handles/issues/7) | Customer can sign in with VK including the no-email Cabinet gate | #6 | VK Sign-in, Cabinet blocked until email is supplied and Verified |

## Support chat (beyond #1)

A visitor asks the Seller from a widget on any page; the Seller answers in the dashboard and files the good pairs into a knowledge base that exports as JSONL for later training. Decision: [ADR 0003](./docs/adr/0003-support-chat-and-knowledge-base.md). Language: SupportThread, Seller, KnowledgeItem in [CONTEXT.md](./CONTEXT.md).

| Piece | Where |
|---|---|
| Threads, messages, curated pairs | `server/src/modules/support-chat` |
| Widget endpoints (no sign-in) | `server/src/api/store/support/*` |
| Inbox, replies, knowledge base, export | `server/src/api/admin/support/*` |
| Seller screen | `server/src/admin/routes/support` |
| Storefront widget | `client/components/support/ChatWidget.tsx` |
| Captcha on the first message | `server/src/modules/support-chat/captcha.ts`, `client/components/support/SmartCaptcha.tsx` |

## Out of scope (still #1)

Courier Address book, returns, reorder, wishlist, account deletion, carrier tracking, SMS OTP, Google/GitHub/Apple, B2B, Admin User auth changes.
