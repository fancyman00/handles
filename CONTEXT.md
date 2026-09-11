# Handles storefront commerce

Retail sale of furniture handles: a Customer may place Orders as a Guest or after signing in, and may keep SavedPickupPoints for later checkouts.

## Language

**Customer**:
A retail individual who can sign in (password, Yandex, or VK) and own Orders and SavedPickupPoints. One Customer may have several sign-in methods; they are still one person.
_Avoid_: user, account, client, buyer, личный кабинет (that is the Cabinet UI, not a role)

**Verified email**:
The unique email a Customer has proven they control (confirmation letter, or the email returned by Yandex/VK). Guest Orders with this address can belong to that Customer. An unverified password registration does not own the address: a later verified sign-in with that email wins.
_Avoid_: email (unqualified), login, username

**Sign-in method**:
Password, Yandex, or VK attached to one Customer. Binding a method while signed in attaches it to this Customer; it does not create another Customer and does not change the Verified email. At least one method must remain.
_Avoid_: OAuth, identity, account link

**Admin User**:
A person who operates the Medusa dashboard. Distinct from Customer; a different sign-in.
_Avoid_: admin, user (unqualified)

**Guest**:
A person who places an Order without signing in.
_Avoid_: anonymous user, visitor (a visitor only browses)

**Cabinet**:
The storefront screens where a signed-in Customer sees their Orders, profile, and SavedPickupPoints. Usable as soon as the Customer has an email (the session may exist before that email is a Verified email). A VK sign-in that did not give an email cannot open the Cabinet until the person supplies one.
_Avoid_: account, личный кабинет as a domain entity

**Order**:
A completed purchase of handles, placed by a Guest or a Customer. A Guest Order belongs to a Customer only after that Customer's Verified email matches the Order email.
_Avoid_: purchase, transaction, cart (a cart is not yet an Order)

**PickupPoint**:
A carrier location where an Order can be collected, identified by that carrier (Ozon `map_point_id`, Yandex `pickup_point_id`, Wildberries as a labeled city+address string until an id exists).
_Avoid_: адрес ПВЗ, address, PVZ address (those words mean a street Address)

**SavedPickupPoint**:
A PickupPoint a Customer has chosen to reuse; it belongs to one Customer and one Carrier (Ozon, Yandex, or Wildberries — not warehouse pickup). The most recently used one for that Carrier is the default at the next checkout.
_Avoid_: saved address, address book

**Address**:
A street location for courier delivery (street, building, apartment, city).
_Avoid_: ПВЗ, pickup, PickupPoint

**SupportThread**:
One question conversation between a visitor and the Seller, opened from the chat widget on any storefront page. It needs no sign-in: it is addressed by its id plus `visitor_key`, a secret the browser keeps. A signed-in Customer's thread also carries their id. Status is open (waiting on the Seller), answered, or closed.
_Avoid_: ticket, conversation, support case, чат (unqualified — that is the widget UI)

**Seller**:
The Admin User answering SupportThreads in the dashboard. The same person as an Admin User; "Seller" names the role only in the chat.
_Avoid_: manager, operator, support agent

**KnowledgeItem**:
A hand-curated question → answer pair the Seller filed out of a SupportThread, with the wording they approved. The raw transcript is kept as written; a KnowledgeItem is the checked layer above it and the only thing the JSONL training export contains.
_Avoid_: FAQ entry, dataset row, база знаний as an entity (that is the collection of KnowledgeItems)

**Carrier**:
The delivery party for an Order: Yandex, Ozon, Wildberries, or warehouse pickup.
_Avoid_: delivery service, shipping method (a shipping method is the checkout option, not the party)
