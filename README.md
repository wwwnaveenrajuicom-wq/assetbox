# AssetBox

Free creative asset search and download hub (videos, photos, vectors and PNGs, audio and SFX) with a hidden owner analytics dashboard. Plain HTML/CSS/JS, no build step, **no API keys**.

Files: `index.html`, `styles.css`, `app.js`, `supabase-config.js`, `README.md`.

## Run locally
`npx serve .` and open the URL (or open `index.html`). Use `localhost` or `https`: password hashing needs the browser crypto API. You need an internet connection, because search calls the live public APIs from the browser.

## Where the assets come from
- **Openverse** (`api.openverse.org/v1/images` and `/audio`): Creative Commons photos, vectors/illustrations, sound effects and music.
- **Wikimedia Commons** (`commons.wikimedia.org/w/api.php`): free videos (`.webm`/`.mp4`/`.ogv`) and PNGs.
- Both are keyless and CORS-enabled. Anonymous use is rate-limited; if you hit a limit, wait a minute.
- **Licenses:** "free" here means free to download, but most items are Creative Commons and **many require attribution** (e.g. CC BY). Each card shows the license and creator, and "Source" opens the original page. Check the license before commercial use.
- **Downloads:** the app fetches the file and saves it. Some hosts block this (CORS), and then the file opens directly in a new tab so you can use Save as. Files over 150 MB open directly.

## Admin login (hidden dashboard)
There is no Admin/Analytics link anywhere in the UI. Sign in on the normal login screen with:

- Email: `admin@assetbox.io`
- Password: `AssetOwner@2026`

Any other account opens the search hub and can never reach the dashboard.

### Change the admin email / password
1. Edit `ADMIN_EMAIL` in `supabase-config.js`.
2. Hash your new password: in the browser console run
   `crypto.subtle.digest('SHA-256',new TextEncoder().encode('NewPassword')).then(b=>console.log([...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join('')))`
3. Paste the output into `ADMIN_PASSWORD_SHA256`.
4. With Supabase, also change the email in the SQL policies below and set the password in Supabase Auth.

### Security: read this
- **Local mode is demo-only.** The check runs in the browser, so anyone who reads the source can see the hash and bypass the UI.
- **Supabase mode is real security.** Row-Level Security lets anyone insert events but only the signed-in admin email read them.
- Admin activity is never tracked.

## Analytics
Tracked events: page views, signups, logins, searches, asset clicks (playing or opening an asset) and downloads. Local mode keeps them in `localStorage` (only this browser). Supabase mode collects them from every device.

## Connect Supabase (live multi-device tracking)
1. Create a free project at supabase.com.
2. **SQL Editor**, run:

```sql
create table public.assetbox_events (
  id bigint generated always as identity primary key,
  ts timestamptz not null default now(),
  type text not null,
  user_email text not null default 'anonymous',
  detail jsonb not null default '{}'
);
alter table public.assetbox_events enable row level security;

create policy "anyone can insert" on public.assetbox_events
  for insert to anon, authenticated with check (true);

create policy "admin can read" on public.assetbox_events
  for select to authenticated using ((auth.jwt() ->> 'email') = 'admin@assetbox.io');

create policy "admin can delete" on public.assetbox_events
  for delete to authenticated using ((auth.jwt() ->> 'email') = 'admin@assetbox.io');
```

3. **Authentication > Users > Add user**: create `admin@assetbox.io` with your password (tick "Auto confirm"). Do this first so nobody else can register that email.
4. **Project Settings > API**: copy the Project URL and `anon public` key into `SUPABASE_URL` and `SUPABASE_ANON_KEY` in `supabase-config.js`. The anon key is safe to publish; RLS protects the data.
5. Reload. Login and signup now use Supabase Auth and events are stored in `assetbox_events`.

## Deploy free
- **Netlify:** drag this folder onto app.netlify.com/drop.
- **GitHub Pages:** push to a repo, then Settings > Pages > deploy from the main branch.
- **Vercel:** import the repo at vercel.com/new, Framework "Other", no build command.
