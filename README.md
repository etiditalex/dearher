# Dear Her 2027
Use Node 24 with a writable persistent project directory. Run npm run build and npm start. Use one server instance with a persistent .dearher directory. Do not publish the project folder as a static website. The standalone HTML and offline.cjs predate membership and must stay out of distribution.

## Membership
Create a free account, then select Explore Premium and Request Premium. Free access lasts 7 days from registration. Print and download of the copy stay closed until Premium is marked paid. In a trusted terminal from the same project directory, run "npm run members -- pending". After verifying eligibility, run "npm run members -- approve reader@example.com" with the actual email. The reader can refresh or select Check access. Payment is arranged manually. Never approve based solely on an unverified email address.

Accounts, requests and sessions live in .dearher/users.sqlite. Entries and photos sync to account storage by default and remain cached in the browser after ordinary sign-out. Export before clearing browser data. Earlier anonymous entries are not imported.

## Before public launch
Use HTTPS, configure backups and abuse protection, verify ownership and recovery, and test payment and private journal storage. Run npm test to check the access rules and calendar.

## Password recovery
Verify the reader through their registered email before running npm run members -- recovery EMAIL. Give the code privately to the verified reader only. Codes expire in 15 minutes. Issuing another replaces the previous code. Resetting signs out existing sessions. This manual flow remains available without Resend.

## Resend reader email

Verify dearher.africa in Resend, adding only the sending records shown there to Vercel DNS. Preserve existing inbound mail records. Set RESEND_API_KEY in the server environment using a sending-only key restricted to that domain. RESEND_FROM_EMAIL defaults to hello@dearher.africa and accepts a bare verified address. Redeploy after configuring Production. Leave the key unset on previews and local builds unless intentionally testing delivery.

Every new email and Google account receives a welcome message after signup. Forgot password emails a one-time code with a 15-minute lifetime, limited to three requests per address in 15 minutes. Links point to https://dearher.africa. Delivery runs after the response. Check Resend delivery events and server logs for failures. A new recovery request replaces the previous code even if delivery fails. Never put the key in client variables, chat or source control.

## Administration
Open /admin on the running Next.js site. The reader signup and login routes cannot create a staff session. The first administrator is configured in a trusted terminal in the project folder with the command below, replacing the example address with the owner address.

    npm run members -- setup-admin owner@example.com

The command displays a randomly generated staff password once and writes only the admin email and hash to .env.local. Save the password privately. Restart Next.js after changing the environment. Transfer DH_ADMIN_EMAIL and DH_ADMIN_HASH into the hosting provider's server settings for deployment. Keep those settings private. Replacing the credential hash invalidates staff sessions. There is one owner login and no public staff registration.

The dashboard uses real member records. Existing SQLite accounts lacking a registration date are included in totals but excluded from the Nairobi registration chart. Event history contains the most recent 100 approval or decline decisions. Exports contain account email, plan and registration date only. No journal or vision board content is sent to the admin dashboard.

## Switching to Supabase
1. Back up .dearher/users.sqlite. Pause new registrations while switching. Apply supabase/migrations/202612150001_dearher.sql once to the intended Supabase project with SQL Editor. This creates new dh_ tables and restricted functions. It does not alter Supabase Auth. Dear Her retains its own password hashing and session handling.
2. Add the following to the server environment or .env.local. Keep the secret key out of client code and version control.

    DEARHER_STORAGE=supabase
    SUPABASE_URL=https://YOUR_PROJECT.supabase.co
    SUPABASE_SERVICE_ROLE_KEY=YOUR_SERVER_SECRET

3. With the app stopped, run npm run members -- migrate-readers once if retaining local accounts. Reader IDs, emails, names, plans, registration dates and password hashes transfer. Existing sessions, local audit events and recovery codes do not transfer. Members sign in again. Keep the same browser origin to retain browser-local planner entries.
4. Restart Next.js and verify a new free account, an upgrade request, approval from /admin and premium access on refresh before going live. A configured cloud deployment fails on database errors instead of silently reading local accounts. The SQLite backup remains separate.
5. Local tests use node --test tests/*.mjs and, after npm run build, node tests/smoke.cjs. Neither command verifies a hosted database.

## Commercial configuration check

Run `node --env-file-if-exists=.env.local scripts/check-launch.mjs` in the target environment. It reports presence only. For a single persistent server set DEARHER_DB to the existing database path and back it up. Keep the default database in place until migration is verified. On Vercel use the dedicated Supabase project.

In /admin, open the pending request and email payment instructions for KSh 2,499. Verify the receipt, amount and account ownership before approving. Approving Premium marks the account paid, which opens print and download of the copy. The reader can then use Check access.

Planner and card data can sync to the account by default. Regular sign-out retains browser copies. Close other planner tabs, sync, then use Clear synced planner and sign out in Account to remove matching entries and card mirrors. Downloads remain on disk.
