---
title: Opening a country
description: The three steps that make a country usable for lists and campaigns.
---

A country can be used for lists and campaigns only when all three are true:

1. **Sendex knows the country.** It is in `LIST_COUNTRY_CODES` and the country names in
   `packages/core/src/lists.ts`, and in `COUNTRY_TIMEZONES` and the names in
   `packages/core/src/campaigns.ts` (the zone campaigns are scheduled in). Norway (`NO`,
   Europe/Oslo) was added this way in D5-25.
2. **The route has a price for it.** A `route_prices` row for the country on each
   organisation's carrier route, at the carrier's rate (for 23Telecom, `GET /user/pricing`).
3. **The country is open.** Its code is in `NEXT_PUBLIC_OPEN_COUNTRIES` in Vercel (for
   example `GB,IT,CA,NO`), and the web app is redeployed: the value is fixed when the site is
   built. A code Sendex does not know shows as the bare code ("NO") in the
   "Only … are open for now" note and cannot be picked.
