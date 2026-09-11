# Support chat is open to any visitor, and the knowledge base is curated by hand

A visitor asks from a widget on any page — no sign-in, no order number. A thread is addressed by its id plus a `visitor_key` secret the browser keeps; a signed-in Customer's thread also carries their id, so the Seller sees the question next to that Customer's Orders. Abuse is held back by a captcha on the first message plus a per-address cap on new threads per hour (over a salted hash, never the address itself) and a per-thread message cap, not by a sign-in wall.

The captcha (Yandex SmartCaptcha, the provider the rest of the shop already leans on) guards only the door that is open without a sign-in: opening a thread. Replies inside a thread are held by its `visitor_key`, so a buyer answering the Seller is never challenged. It is off until both keys are configured, and an unreachable captcha service lets the question through — the caps still stand, and a shop that stops taking questions during someone else's outage costs more than the spam it would have blocked.

Delivery is polling, not a socket: the widget polls while it is open, and the answer is also mailed when the visitor left an address. The deploy is a bundle over ssh behind nginx with a Redis event bus — a long-lived SSE connection would add a failure mode the rest of the stack does not have, for a shop whose answers arrive in hours, not seconds.

The transcript is kept verbatim and is never the training set. The Seller files a question → answer pair as a KnowledgeItem, editing both texts first; only approved KnowledgeItems reach the JSONL export. Raw threads carry greetings, order numbers and addresses, and the wording of a half-typed question is not what a model should learn.
