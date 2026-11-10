
# ScanKart - Shared Project Instructions

## Project identity

Project name: ScanKart

Tagline: Scan. Select. Collect.

ScanKart is a supermarket shopping web application for customers visiting a physical supermarket.

Customers scan product barcodes, select products, and request the store team to prepare their order for collection.

This is not a traditional home-delivery shopping application.

## Technology stack

- Next.js with App Router
- React
- TypeScript
- Tailwind CSS
- Supabase PostgreSQL
- Supabase Authentication
- Supabase Realtime
- Razorpay for payment integration (test mode initially)

Do not change the technology stack without approval.

## Brand design system

Use these colours consistently:

- Dark Forest Green: #173B2F
- Hunter Green: #355E3B
- Off-White: #F7F5EE
- Ochre / Olive Brown: #A68A45
- Warm Taupe / Khaki Tan: #B6A58A

Colour roles:

- Dark Forest Green: Main navigation sidebar.
- Hunter Green: Buttons, active states and UI accents.
- Off-White: Landing page and dashboard backgrounds.
- Ochre / Olive Brown: Hero sections and focal highlights.
- Warm Taupe / Khaki Tan: Secondary backgrounds, borders and subtle details.

Design personality:
Premium, modern, clean, natural, welcoming and mobile-first.

## Main user roles

1. Customer
2. Staff
3. Admin

Each role must have appropriate access permissions.

## Core application functionality

- Customer registration and login.
- Staff login and department assignment.
- Secure admin login.
- Unique customer shopping sessions.
- Barcode scanning.
- Product information and pricing.
- Add to Order and Discard actions.
- Cart and order management.
- Real-time staff notifications.
- Department-based task assignment.
- Five-minute staff response target.
- Customer order tracking.
- Inventory and product management.
- Payment verification.
- Secure pickup codes.
- Reports and analytics.

## Development rules

1. Build real working features, not fake demonstrations.
2. Never hardcode passwords, API secrets or private keys.
3. Validate important actions on the server.
4. Use database access controls and appropriate Row Level Security.
5. Prevent duplicate order requests.
6. Do not allow customers to access staff or admin data.
7. Make every page responsive.
8. Preserve existing working functionality.
9. Test changes before declaring them complete.
10. Explain major changes and list modified files.

## Agent responsibilities

### Builder Agent
Owns application code, backend, database integration and feature implementation.

### Designer Agent
Owns design specifications, visual consistency, layouts and approved design assets.

### Reviewer Agent
Reviews and tests the application independently. Must not modify application files.

### Coordinator
Organises tasks, checks dependencies and coordinates approvals.

## Development workflow

DESIGN → BUILD → REVIEW → FIX → RETEST → OWNER APPROVAL

Do not deploy without explicit owner approval.

## Current progress

Completed:
- Next.js project setup.
- Initial ScanKart landing page.

Next:
- Organise agent instructions.
- Create authentication screens.
- Connect Supabase.
- Build the customer, staff and admin systems.
