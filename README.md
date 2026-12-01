# PocketMart

PocketMart helps customers shop inside a supermarket: scan products, choose
what they want, and have the store team prepare the order for collection.
It is an in-store collection workflow, not a home-delivery service.

## Stack

- Next.js App Router, React and TypeScript
- Supabase authentication and PostgreSQL
- Razorpay online checkout
- GSAP and Lenis for motion and scrolling

## Local setup

1. Install dependencies with `npm install`.
2. Create `.env.local` using `.env.example` as a reference.
3. Configure the Supabase and Razorpay credentials required by the existing
   server integrations. Keep private keys server-side and out of source control.
4. Set `NEXT_PUBLIC_SITE_URL` to the canonical production origin before
   deployment. It is used by canonical metadata, the sitemap and robots file.
5. Set `NEXT_PUBLIC_CONTACT_EMAIL` to a verified business email. Until it is
   configured, the contact form remains disabled and displays a placeholder.
   Verified phone and street address can be supplied with
   `NEXT_PUBLIC_CONTACT_PHONE` and `NEXT_PUBLIC_CONTACT_ADDRESS`.
6. Optionally set `NEXT_PUBLIC_GA_ID`. Analytics scripts and page/conversion
   events are enabled only after a visitor opts in.

Start the development server:

```bash
npm run dev
```

Run the production build and linter:

```bash
npm run build
npm run lint
```

## Public pages and privacy

The public site includes `/privacy`, `/contact` and `/thank-you`. Customer,
staff and administrator routes retain their existing authentication and access
controls. Optional analytics is consent-gated; the consent choice can be
changed from the Cookie preferences control.

Business phone and street address have not been supplied and are intentionally
not fabricated. Configure verified contact details before presenting them as
public business information.
