# One Customer, several sign-in methods; unverified email does not own the address

A storefront Customer is one retail person. Password, Yandex, and VK are Sign-in methods on that person, not separate Customers. Binding a provider while signed in attaches it here; mismatched provider emails do not auto-merge two Customers.

Email becomes a Verified email only via a confirmation letter or the email returned by Yandex/VK. A password registration may start a session immediately (so checkout is not blocked), but it does not own the address until verified. A later verified sign-in with that email wins; an unverified form must not lock the real owner out.
