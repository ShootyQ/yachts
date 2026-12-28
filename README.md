# Yachts

A shared 3D yacht collection and voyage game. Node 24 and a WebGL2 browser are required.

## Local play

Run `npm ci`, `npm run build`, then `npm start`. Open http://localhost:3000. Rebuild after client changes. The default server stores fleets in fleet.db. Each browser profile gets a separate guest identity. Clearing storage loses that identity. Sandbox orders grant boats without charging. Keep this server private.

Drag the scene to orbit. Use World to switch to the globe, then zoom in for clustered ports. Use Captains (the live count) to find any vessel. Set course dispatches the selected vessel using real elapsed time. A redirect follows the existing lane to its next or previous waypoint. Show registration locks the vessel through voting. The first scheduled founding show is more than 30 days after initialization.

## Verification

- `npm test` checks nautical timing, restart interpolation, redirects, port connectivity and seasonal dates.
- `npm run coast` samples every used lane against the Natural Earth 1:50m coastline via world-atlas. Panama and Suez canal approaches are exempt. These are approximate game routes, unsuitable for navigation.
- Start a separate clean instance with `PORT=3101 DB=:memory: node server.js`, then run `npm run check` with Chromium at /usr/bin/chromium. This creates test accounts and consumes a one-of-one edition. Restart that instance before repeating.

## Service configuration

Run a single server process. Set DATABASE_URL for PostgreSQL (single world snapshot). Set SUPABASE_URL and SUPABASE_ANON_KEY together for email magic links and configure the site URL in Supabase. Use a fresh database when changing identity or payment modes. Provide STRIPE_SECRET_KEY, STRIPE_WEBHOOK_SECRET and ORIGIN (the public HTTPS root) together with Supabase to enable Stripe Checkout. Start with test keys. Forward checkout.session.completed and checkout.session.expired to /webhook. Reservations hold inventory until completion or expiration. Seasonal windows apply at checkout creation. NODE_ENV=production requires all services.

## Release limits

This is a playable development build. The fleet and show history are public in game. The server serializes writes and broadcasts invalidations for a full snapshot refresh. Use transactional inventory and per-player records, spatial subscriptions and coordinated event processing before horizontal scaling. Validate Stripe and Supabase in staging and add reconciliation, refunds, chargebacks, monitoring, backups, moderation, abuse controls, load tests and applicable consumer protections before taking real payments. The harbors and yachts use procedural variations. Local lighting uses approximate solar time. Arrival messages appear in the running app only.

## GitHub Pages

[Play the solo demo](https://shootyq.github.io/yachts/). The Pages workflow publishes dist-pages on pushes to main. Build locally with `npm run pages`. This build uses the same simulation with browser-local storage. Inventory, events and serial numbers are local to that browser. No payments or connections to the multiplayer service are made.

### World map

Launch a starter yacht, then choose **World map**. Drag to pan, pinch or scroll to zoom, and select a numbered marker to browse a cluster. Search for a port or captain via the counts at the top left. Choose a port to preview the route and plan a voyage. Use **Globe** to return to the 3D map.

The server shows current fleet data for all players. In the Pages demo, orange traffic is simulated and can be hidden. Locate your yacht with the crosshair and choose **Share voyage** to copy an itinerary. The fragment contains the yacht name, model, destination, departure time and waypoints. It is an unverified snapshot, independent of the multiplayer server. Opening the link calculates the position on that itinerary. Redirecting a vessel requires sharing a fresh link.

Run `node map-check.mjs` against the Pages preview on port 4173 and `node multiplayer-map.mjs` against a clean server on port 3101 for browser checks.

## Piloting into a berth

Each port has 20 fairways (A–T), with 50 assigned berths each. New boats and arrivals receive the first available berth. Excess boats wait at anchor until a departure frees space. Choose **Pilot into berth** on the yacht card. Hold W/Up to approach, Space to brake, A/D or Left/Right to turn at rest, S/Down to reverse. Touch controls work by holding the buttons. Follow the dashed turn, align with the highlighted slip and slow below one knot. Press **Moor yacht** to save. Leaving early discards the maneuver. Departure releases the berth. Practice is optional and departing before mooring remains possible.

The approach uses normalized hull sizes, fixed steps and a bounded fairway. The server replays the helm inputs before accepting a mooring. Only moored neighbors in the nearby stretch are displayed. Pages adds simulated neighbors. Other people's active steering is not streamed. Assignment tests cover 500 and 1,000 berths per port. These are not multiplayer load tests.

Run `node dock-check.mjs` against a Pages preview on port 4191 to exercise the mobile-sized approach and reload.
