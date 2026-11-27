# Landed · backend (Supabase + Next.js API)

The browser never talks to Supabase or DeepSeek. Every request goes to `/api/*`
(Next.js route handlers), which run on the server with keys from `.env.local`.
Sessions live in httpOnly cookies. RLS is on for every table as a second line of defence.

## Setup
1. Create a Supabase project.
2. SQL editor → run `migrations/20261126120000_init.sql`, then `seed.sql`
   (or `supabase db push` with the Supabase CLI).
3. Copy `.env.example` to `.env.local` and fill in the keys.
4. Sign up once in the app, then make yourself admin in the SQL editor:
   `update public.profiles set role = 'admin' where id = (select id from auth.users where email = 'you@example.com');`

## Demo listings and photos
The public pages read homes from `public_properties` (cached a few minutes) and fall back to the
mock catalog only while the database has no published homes.
1. Run `migrations/20261128120000_listing_photos.sql` (bucket `property-photos`, photo credits, view with photos + agent).
2. Run `seed_listings.sql` (21 demo homes, assigned to the first admin as agent).
3. The photos are already in the bucket. The local copies were removed to save space;
   `supabase/photos/manifest.json` keeps each photo's path, author and license.

Photos are 1600px WebP. Interiors come from Openverse (CC0 / CC BY / CC BY-SA); author and license
are stored in `property_images.credit` and shown under the gallery. Replace them with the real
visit photos before launch.

## Roles
| Role | Who | Can |
| --- | --- | --- |
| `tenant` | People moving | Browse, use the assistant, see their own rentals |
| `owner` | People who want to rent out a home | Send a request to an agent, see their homes and rentals |
| `agent` | Landed staff on the street | Take owner requests, register homes, mark rentals |
| `admin` | Landed ops | Approve/publish, feature on landing, set commission %, manage roles |

Sign-up only creates `tenant` or `owner`. Agents and admins are promoted by an admin
(`PATCH /api/admin/users/:id`), and a trigger blocks anyone changing their own role.

## Owner → listed home
1. Owner fills `/[lang]/owners` → `POST /api/owner-requests` (status `new`).
2. Agent takes it → `PATCH /api/owner-requests/:id { assignToMe, status: "contacted" | "visit_scheduled" }`.
3. Agent visits and registers the home → `POST /api/properties { ownerRequestId, … }`
   → property `pending_review`, request `converted`.
4. Admin reviews → `POST /api/properties/:id/review { decision: "approve" | "reject" }`
   → `published` or back to `draft`. Only admins can publish or feature (DB trigger).

## Rentals and commission (no payments)
- `POST /api/rentals { propertyId, tenantName | tenantId, startDate, monthlyRent }`
  marks the home `rented`.
- `commission_percent` is copied from `settings` by a trigger; `commission_amount` is computed
  by Postgres. Callers can't set either.
- Admin sets the % with `PATCH /api/admin/settings { commissionPercent }`. It applies to every
  rental created afterwards; existing rentals keep the % they were agreed at.
- Ending a rental (`PATCH /api/rentals/:id { status: "ended" }`) puts the home back to `published`.

## Endpoints
| Method | Path | Who |
| --- | --- | --- |
| POST | `/api/auth/sign-up`, `/api/auth/sign-in`, `/api/auth/sign-out` | anyone |
| GET | `/api/auth/callback` | email links |
| GET | `/api/me` | signed in |
| POST / GET | `/api/owner-requests` | public / staff |
| PATCH | `/api/owner-requests/:id` | staff |
| GET / POST | `/api/properties` | public (safe view) / staff |
| GET / PATCH / DELETE | `/api/properties/:id` | staff+owner / staff / admin |
| POST | `/api/properties/:id/review` | admin |
| GET / POST | `/api/rentals` | own+staff / staff |
| PATCH | `/api/rentals/:id` | staff |
| GET / PATCH | `/api/admin/settings` | staff / admin |
| PATCH | `/api/admin/users/:id` | admin |
| POST | `/api/assistant` | anyone (rate limited) |

Public listings come from the `public_properties` view, which hides the exact address and
rounds coordinates.

## Security notes
- No `NEXT_PUBLIC_` keys. `server-only` guards every file in `src/lib/server`.
- Mutations check `Origin` (CSRF) and validate input with zod; forms have a honeypot.
- Rate limiting is in memory (fine for one server). Use a shared store before scaling out.
- `getUser()` (not `getSession()`) is used to trust the JWT.
