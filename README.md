# Jiya Silver Jewels

React storefront with a Django REST API and PostgreSQL database.

## Run locally

Run this from the repository root on first launch and after code changes:

```sh
docker compose up -d --build
```

Compose starts PostgreSQL, applies Django migrations, creates the initial
administrator if needed, loads the demo catalog and default silver pricing,
then starts the storefront. The storefront is at `http://localhost:3001`, the
API is at `http://localhost:8010/api/`, and the staff portal is at
`http://localhost:8010/admin/`.

On a new database, the generated administrator login and these links are
written to the backend startup log. `docker compose up -d` runs detached, so
show that output with `docker compose logs --no-log-prefix backend`. The
password is generated once and is not reset on later starts. If an
administrator already exists, its login is preserved.

Copy `.env.example` to `.env` to override local defaults. The default database
credentials and Django key are for local development only; set strong values
before exposing the app outside your machine.

The storefront routes API calls through its own `/api/` origin so forwarded
frontend URLs work without pointing the browser at its own `localhost`. When
running the React development server outside Docker, set
`API_PROXY_TARGET=http://localhost:8010` to route those requests to Django.

The first-run bootstrap loads up to 6 categories with 4 products each, curates
six home-page recommendations, and generates local demo illustrations,
photos, and sample 360° frames; these are generated demo views, not product
photography. No Google image search results are downloaded.

## Customer features

- Create an account and sign in with email and password.
- Browse six home-page recommendations, then explore the paginated shop with
  search and filters; view product details and reviews in a dialog.
- Keep favorites on the Saved page and your bag on its own page across refreshes;
  use coupon codes and place demo checkouts.
- Rotate interactive 3D product previews with mouse or touch; leave one
  purchase-verified rating/review per product.
- View order status, carrier/tracking information, and status history.
- Download invoices from My orders. Invoices are emailed when SMTP is
  configured and an email address is available.
- Request a return within seven days of delivery.

Payments are currently simulated and mark successful checkouts as paid.
Shipping status and tracking information are entered by staff; no carrier API
or mobile OTP provider is connected yet.

## Staff management

Sign in to Django admin with a staff account. Manage categories, products,
product photos, optional GLB models for exact 3D previews, ordered 360-degree
image frames, homepage sections/banners, offers, silver pricing, promo codes,
orders, tracking updates, reviews, and return requests there. Without a GLB
model, the 3D viewer displays an illustrative model based on the product
category. Product `Manual price` is an optional override; leave it blank to
use the live silver-rate calculation.

When staff change an order's fulfillment status, a customer-visible tracking
event is created. Enter the carrier name, tracking number, tracking URL, and
estimated delivery on the order to show those details to the customer.

## Invoice email

Set these values in the repository's `.env` file to enable SMTP delivery:

```dotenv
EMAIL_HOST=smtp.example.com
EMAIL_PORT=587
EMAIL_HOST_USER=your-smtp-user
EMAIL_HOST_PASSWORD=your-smtp-password
EMAIL_USE_TLS=true
DEFAULT_FROM_EMAIL=orders@example.com
```

Restart the backend after changing environment settings. If SMTP is not
configured or email delivery fails, customers can still download their PDF
invoice from My orders.
