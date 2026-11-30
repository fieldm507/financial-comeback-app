# Financial Comeback

A simple monthly budget for people getting out of debt. Customers sign up, build a plan in a few minutes, and keep it on their phone.

The plan has three jobs:

- **Cover** — bills and everyday spending (groceries, gas, date night, and gifts count)
- **Cushion** — the emergency fund, built in steps: 1 month of expenses, then 3, then 6
- **Crush** — extra money on debt, on top of the minimums. Small balances first, then the highest interest rate

It also includes a spending log, a payday routine for four bank accounts, and a year-by-year history.

## Run it on your computer

You need Node.js 22.

```bash
cp .env.example .env
npm install
npx prisma db push
npm run dev
```

Open http://127.0.0.1:43123

With the Stripe lines in `.env` left blank, billing is in practice mode. Signup, the free month, and cancel all work, and no card is charged. That is only for trying the app. Turn on Stripe before real customers use it.

## Put it on the internet

Use [Railway](https://railway.com). It is one place to run the app, and it keeps the database file on a disk. Vercel’s free plan does not keep a database file, so don’t use Vercel for this version.

A small always-on app is usually a few dollars a month. That is the whole hosting bill.

1. Put this project on GitHub.
2. In Railway, create a project from that GitHub repo. It will use the Dockerfile.
3. Add a volume and mount it at `/data`.
4. Add these variables:

| Name | Value |
| --- | --- |
| `DATABASE_URL` | `file:/data/financial-comeback.db` |
| `SESSION_SECRET` | a long random string (`openssl rand -base64 32`) |
| `APP_URL` | the https address Railway gives you, with no slash at the end |
| `NEXT_PUBLIC_APP_URL` | the same address |
| `STRIPE_SECRET_KEY` | from Stripe, below |
| `STRIPE_WEBHOOK_SECRET` | from Stripe, below |
| `STRIPE_PRICE_ID` | from Stripe, below |

5. Deploy. The container creates `/data` if needed, runs `prisma db push`, then listens on `0.0.0.0:$PORT` (Railway sets `PORT=3000`). Checkout and the billing portal send people back to `APP_URL`. `NEXT_PUBLIC_APP_URL` is also a Docker build argument, so set it before the image is built. The webhook path is `/api/stripe/webhook`.

The database file lives on the volume. Don’t delete the volume. That file is everyone’s budgets.

## Stripe

Do this in [Stripe](https://dashboard.stripe.com) while the **Test mode** switch is on. Use test mode until a payment with a test card works. Then repeat the same steps in live mode and swap the keys.

1. Create a product named **Financial Comeback**.
2. Add a price: **$9 every month**. Don’t put a trial on the price. The app adds the 30-day free month itself.
3. Copy the price ID. It starts with `price_`. That is `STRIPE_PRICE_ID`.
4. Open Developers → API keys. Copy the secret key (`sk_test_...` while testing, `sk_live_...` when you go live). That is `STRIPE_SECRET_KEY`.
5. Open Settings → Billing → Customer portal. Turn the portal on and allow customers to cancel. This is the page they use to update a card or cancel.
6. Open Developers → Webhooks → Add endpoint.
   - URL: `https://your-domain/api/stripe/webhook`
   - Events: `checkout.session.completed`, `customer.subscription.created`, `customer.subscription.updated`, `customer.subscription.deleted`, `invoice.payment_failed`
7. Copy the signing secret (`whsec_...`). That is `STRIPE_WEBHOOK_SECRET`.

To try a payment, use card `4242 4242 4242 4242`, any future date, and any CVC. A test charge is not real money.

If you are testing on your own computer, install the [Stripe CLI](https://stripe.com/docs/stripe-cli) and run:

```bash
stripe listen --forward-to localhost:43123/api/stripe/webhook
```

Put the `whsec_...` it prints into `.env` as `STRIPE_WEBHOOK_SECRET`.

### Why a card is required for the free month

Someone enters a card on day one. They are not charged that day. On day 30, Stripe charges $9 unless they canceled. The app then keeps working.

The other way is a free month with no card. More people start, and many never come back to add a card, so you chase them. A card up front means the people who start mean to continue, and the charge happens by itself.

They can cancel in the billing portal before day 30 and pay nothing. If they cancel later, or a card fails, the app locks. Their budget stays saved. They can subscribe again and pick up where they left off. A second subscription does not get another free month.

## What customers do

1. Create an account with email and password. Anyone with the link can sign up.
2. Walk through setup: paycheck, bills, everyday spending, debts, and what’s already saved.
3. Save the plan, then start the free month. You land on Your Comeback Path: four accounts, a finished budget, one calm month, one month of savings, then crushing the debt.
4. Each month, give every dollar a job. The plan carries forward.
5. Log spending, payments, and savings as they happen.
6. On payday, follow the four-account transfers.
7. Once a month, use the money meeting — especially if there’s a partner.

Debts at or under a cutoff ($2,000 to start, and you can change it) are paid smallest balance first. After those are gone, the extra goes to the highest interest rate, then the next highest. When a debt is gone, its minimum rolls onto the next one in that order.

One month of expenses is whatever is in Cover.

## Useful commands

```bash
npm run dev      # local site on port 43123
npm test         # payoff and paycheck math
npm run lint
npm run build
```

<!-- Deploys automatically from main via the Railway GitHub app. -->
