# Mizpah community: invite-only faith community for Catholic buddies — design

Date: 2026-12-02 · App: My Catholic Buddy (`mizpah`, Next.js 16 App Router, Neon Postgres via `pg`)

## 1. Intent

Add a social side to My Catholic Buddy where Catholic members share their faith: a
fun, inspiring **faith profile** (how they met Jesus, baptism name, favourite saint,
verse, where they meet Jesus most) and **blog-style posts** in English or Malayalam.

The spirit, in the owner's words: *"We are projecting only one and only Jesus."* So the
community must not become a popularity contest: no public follower counts, no public
prayer counts, no public role badges, no personal contact details.

The app starts **invite-only**: existing members bring in other Catholic buddies.

## 2. Goals

- Invite-only joining; members invite other Catholics via personal invite links.
- Members-only community: profiles, posts, wall, buddies are visible to logged-in members only.
- Rich, optional, mostly pick-from-list faith profile.
- Posts (English or Malayalam) on a members-only **public wall** (all posts) and a
  **My Buddies feed** (only posts by people I added as buddies).
- One-way buddies: add anyone, no approval.
- **Hail Mary** button instead of likes. The author privately sees the Hail Mary count on
  their posts and their own buddy count ("how many people have added me"); nobody else sees
  these counts. (Exceptions by design: prayer-campaign progress and novena join counts, §7.8.)
- Report → review moderation, including "Not in line with Catholic teaching".
- Three roles: superadmin, admin, normal user.

## 3. Non-goals (this version)

- Comments on posts.
- Photos of any kind (profile photos, post images). Profiles show a saint icon or initials.
- Direct messages, chat, notifications by email/push.
- Translating the site's interface into Malayalam (only post content can be Malayalam).
- Rich-text editor, links in posts, hashtags, sharing posts outside the app.
- Considered and left out for now: Saint of the Year, faith journey timeline, daily prompt,
  Holy Hour together, testimony of the week, Manglish→Malayalam typing.

## 4. Anti-goals (failure even if it "works")

- Any number about a *person* (buddies, Hail Marys on their posts, posts, points) shown to
  anyone other than its owner. Campaign progress and novena join counts are about a shared
  prayer, not a person, and are shown on purpose.
- Any personal contact detail (email, phone, social handles, address) shown publicly.
- People's names, stories or posts indexed by search engines or visible to logged-out visitors.
- The church/Mass finder becoming harder to use for visitors.
- One user able to silently silence another with no admin recourse.

## 5. Constraints and current state

- Schema lives in the `SCHEMA` string in `src/lib/db.ts`, applied idempotently on first
  request (`CREATE TABLE IF NOT EXISTS` / `ALTER TABLE … ADD COLUMN IF NOT EXISTS`). New
  tables and columns follow this pattern; data migrations must be idempotent too.
- Auth: own sessions (`src/lib/auth.ts`), password registration (`register` in
  `src/lib/actions.ts`) and Google sign-in (`upsertGoogleUser` in `src/lib/google.ts`,
  which **creates an account for any new Google email** — must be gated).
- Roles today: `users.is_admin` boolean; first account ever becomes admin; no UI to
  promote others. Used in `layout.tsx`, church/schedule correct pages, `actions.ts`, `requireAdmin`.
- Public today and showing people: home "Shared by the community" cards (contributor name,
  `src/app/page.tsx`), "Added by @user" on church pages (`src/app/churches/[id]/page.tsx`),
  `/contributors` (Community tab), `/u/[username]` profiles.
- Fonts: Alegreya / Alegreya Sans via `next/font/google` (`src/app/layout.tsx`); no Malayalam glyphs.
- Deploy: Vercel, manual `vercel --prod`. Read the Next.js docs in `node_modules/next/dist/docs/` before writing code (AGENTS.md).

## 6. Approaches considered

| | Approach | Trade-off | Decision |
|---|---|---|---|
| A | Build inside the current app: same Next.js app, Neon DB, login, admin page, styles | One account, one admin, no new cost; we write everything ourselves | **Chosen** (owner agreed) |
| B | Embed a ready-made community tool (Discourse, hosted social SDK) | Faster features, but second login, its own invite/privacy model, public follower counts, third-party data | Rejected: conflicts with privacy and "only Jesus" anti-goals |

Within A, post format: **plain text with paragraphs plus a simple Bible-verse quote**
(chosen) vs. a rich-text editor (heavier, links invite spam).

## 7. Decisions made with the owner

### 7.1 Access

| Who | Can |
|---|---|
| Visitor (logged out) | Browse churches, Mass/Confession/Adoration times, dioceses. **Only these.** |
| Member (any role) | Everything else: profile, posts, wall, buddies, Hail Marys, prayer campaigns, novenas, suggestions, invites, add/edit churches & times (existing rules) |

Changes for visitors:
- Home "Shared by the community" cards: show church + next Mass, **no person's name**.
- Church page: hide "Added by @user".
- Community tab, `/contributors`, `/u/*`, wall, posts: show a welcome panel instead —
  "This is where Catholic buddies share how they met Jesus. Members only. Ask a friend for
  an invite." with a **Log in** button. These pages send `noindex`.

### 7.2 Invites

- A member creates a personal **invite link** on an "Invite a buddy" page and shares it
  themselves (e.g. WhatsApp). The app never asks for or stores the invitee's phone/email.
- Each link is **single-use** and **expires after 30 days**. The inviter can revoke an unused link.
- Registering (password **and** Google sign-in) requires a valid invite. Without one:
  "Mizpah is invite-only for now. Ask a Catholic friend for an invite."
  Existing members logging in (including via Google) are unaffected.
- Who-invited-whom is recorded for admins; never shown publicly.
- **Open-invite allowance**: normal users 10, admins 10, superadmins unlimited. "Open" =
  created, not used, not expired, not revoked. A **superadmin can raise any user's limit**.
- **All existing accounts count as members** automatically.

### 7.3 Roles

| | Normal user | Admin | Superadmin |
|---|---|---|---|
| Profile, posts, buddies, Hail Marys, invites | ✓ (10 open invites) | ✓ (10 open invites) | ✓ (unlimited) |
| Church/time changes | suggest corrections | edit directly | edit directly |
| Their report hides a post after… | 3 distinct member reports | 1 (immediately) | 1 (immediately) |
| Review reports & corrections: keep, hide, restore | | ✓ | ✓ |
| Suspend / unsuspend a member | | ✓ | ✓ |
| Permanently delete a post | | | ✓ |
| Make someone admin / superadmin, remove it | | | ✓ |
| Change settings (thresholds, default invite allowance, per-user limits) | | | ✓ |

- The current admin(s) become **superadmin** on migration. (Today only the first account is admin.)
- Multiple superadmins allowed; the **last superadmin cannot be demoted** (no lock-out).
- Roles are **never shown publicly** (no badges).
- Suspended members cannot log in, post, pray-tap or invite; their posts and profile are hidden.
- The "first account becomes admin" rule stays only for an empty database (becomes superadmin, no invite needed).

### 7.4 Faith profile

All fields optional. Shown only to members. No contact fields, ever.

- Name, @username, parish, bio (existing).
- **How I met Jesus** — a short story (long text, featured at top).
- **Baptism name**.
- **Where I meet Jesus most** — multi-select chips: Holy Mass, Adoration, the Bible,
  Confession, the Rosary, silence & His voice, nature, the poor, my family, music & worship, other.
- **My saint** (free text) and **My verse** (text + reference, language English/Malayalam).
- **My prayer** — pick from a list (e.g. Rosary, Divine Mercy Chaplet, Angelus, Liturgy of the Hours, Jesus Prayer, Novena, Spontaneous prayer, other).
- **Patron of my journey** (free text, e.g. a Marian title).
- **Spiritual birthday** (baptism date) and **Birthday** — shown as day and month only,
  never the year. On either day, members visiting the profile see a celebration line and
  the member's buddies see it at the top of their feed.
- **My home church** — pick a church already in the app (linked to its page; that church
  page shows members "Buddies from this parish") **or** type a parish name if it isn't listed.
  Replaces the existing free-text parish field (existing values migrate as typed names).
- **Favourite hymn or song** (free text, English or Malayalam; no links).
- **A verse caption on every field**, a gentle line of Scripture under each heading, e.g.:
  How I met Jesus — "You did not choose me, but I chose you" (Jn 15:16);
  Where I meet Jesus — "Seek and you will find" (Mt 7:7);
  Spiritual birthday — "You were buried with him in baptism… and raised with him" (Col 2:12);
  Birthday — "Before I formed you in the womb I knew you" (Jer 1:5), with the line
  "Only God knows when you were born";
  Favourite hymn — "Sing to the Lord a new song" (Ps 96:1);
  My saint — "So great a cloud of witnesses" (Heb 12:1).
  Final verse choice and wording (RSV-CE / POC Malayalam Bible) is left to the builder, owner to review.
- **Sacraments received** — chips (Baptism, Confirmation, Holy Communion, Matrimony, Holy Orders).
- **Avatar**: a chosen saint icon from a fixed set bundled with the app, else initials.
- *Optional extra (droppable):* a 🎉 feast-day badge on the profile on the feast of the
  member's baptism-name saint.
- **Add as buddy** button on others' profiles.
- **Owner-only on own profile**: "N people have added you as a buddy", Hail Mary totals per post,
  and moderation notices for their posts.

### 7.5 Posts

- Fields: title, body (plain text with paragraph breaks; a simple marked-up Bible-verse
  quote block), language (English | Malayalam), optional tag: *How I met Jesus, Answered
  prayer, Reflection, Bible verse*.
- Author can edit and delete their own posts.
- **Wall** (members only): all visible posts, newest first, filter by language and tag.
- **My Buddies feed**: only posts by people the viewer added as buddies.
- A profile lists that member's posts.
- **"🙏 I prayed a Hail Mary"** button instead of likes; once per member per post (can be
  undone); readers see no count; the author sees the total on their own post. No comments.
- **Anonymous testimony**: the author may post as "A Catholic buddy" (no name, no profile
  link, excluded from their public profile list). Admins can see the real author when reviewing a report.
- Malayalam renders with a Malayalam-capable font (e.g. Noto Sans/Serif Malayalam via `next/font`).

### 7.6 Buddies

- One-way: "Add as buddy" / "Remove buddy"; no approval, no notification.
- Nobody sees anyone else's buddy list or count. A member sees their own list (who they
  added) and only the **number** of people who added them.

### 7.7 Reporting and moderation

- **Report** on any post or profile. Reasons: Not in line with Catholic teaching;
  Disrespectful or hurtful; Shares personal contact details; Spam or advertising; Something else (note).
- A member can report a given item once. Reporters are anonymous to the author.
- **Auto-hide**: an admin/superadmin report hides immediately; otherwise hidden once
  **3 distinct members** have reported it. Both numbers are settings a superadmin edits on `/admin`.
- Until hidden, the item stays visible.
- `/admin` gets a **Reported** section: item, reasons, reporters, and Keep / Hide / Restore
  (admin+) and Delete permanently (superadmin). Optional admin note to the author.
- The author sees, on their own profile only: "under review" / "hidden by an admin" + note.
- Admins can see members whose reports are repeatedly kept (rejected), to spot misuse.

### 7.8 Praying together

- **Prayer campaigns** (like crowdfunding, for prayer): a member creates a request with a
  title, short story, a goal (N Hail Marys, Rosaries, Masses offered, or Holy Hours) and an
  end date. Others pledge toward it; a **progress bar and total are shown** to everyone who
  can see the campaign.
  - *Buddies-only*: visible only to the people the requester has added as buddies
    (requester controls the audience). No approval.
  - *Common cause*: on the wall for all members, **only after admin approval** (new queue on `/admin`).
  - Ends at the end date or when the goal is reached; the requester can add a thank-you /
    answered-prayer update. Reportable like posts.
- **Spiritual bouquet**: before a buddy's feast day or spiritual birthday, members pledge
  prayers (a Rosary, a Mass offered, a Holy Hour…). On the day, the recipient alone sees a
  bouquet card listing what was offered, by whom, and the total.
- **Novena together**: a member starts a 9-day novena (title, intention, start date) and
  invites others; each participant ticks off each day. **The number of people who joined is
  shown**, plus who joined to members.
- **Feast-day spotlight**: on a saint's feast day, the wall highlights posts by members whose
  favourite saint (or baptism-name saint) is that saint. Feast-day data source left to the builder.

### 7.9 Welcome from your inviter

- An invite link opens a welcome page: "<Name> invited you to Mizpah" with the
  inviter's favourite verse. After joining, the inviter becomes the new member's first buddy
  automatically (removable).

### 7.10 Suggestions box

- Members send **suggestions or new ideas to improve the app** (text, optional category:
  church finder, community, prayer, other).
- Private between the member and admins: admins see all suggestions on `/admin` and set a
  status (New, Thanks — planned, Done, Not now) with an optional reply; the member sees their
  own suggestions and status. No public voting or counts.

### 7.11 Name, About page, Church norms

- **Name: Mizpah** (already the visible name in the header, `<title>` and cookie; only the
  Vercel domain `mycatholicbuddy` and README differ — domain change is out of scope until the
  owner picks one). Tagline: **"A place of prayer for Catholic buddies."** Say "for Catholics",
  never present the app as "Catholic" in an official sense (Canon 216).
- **About page** (public): meaning of the name, framed honestly —
  "Mizpah: where God stands between us" (Gen 31:49, with its real context as a covenant where
  God is watchman and witness), a place of prayer (1 Macc 3:46; 1 Sam 7:5–6).
  Disclaimer: "An independent initiative by lay Catholics. Not an official website of the
  Catholic Church or any diocese."
- **Community welcome page** carries a line from the Dicastery for Communication's
  *Towards Full Presence* (2023) on being a "loving neighbour" online.

### 7.12 Support the app (built switched off)

- Purpose: help pay the app's running costs. **Off by default**; a superadmin turns it on
  only after (a) the owner's bishop/parish priest has been consulted (Canon 1265) and (b) a
  chartered accountant has confirmed tax/FCRA treatment.
- Page "Support Mizpah" reachable from the footer: a monthly running-costs table (hosting,
  database, maps), an **India UPI QR** (image + UPI ID set by a superadmin), and a
  **Buy Me a Coffee** link for supporters abroad with its own separate on/off switch.
- No money passes through the app. No supporter lists, badges, amounts or thanks-walls.
  Money never appears in prayer campaigns, posts or profiles.

### 7.13 Points and the leaderboard (owner decision)

- Contribution points stay (church 10, time 5, approved correction 5) but are **private**:
  a member sees their own score and contribution history on their own profile; nobody else
  sees anyone's points or contribution counts.
- The ranked `/contributors` leaderboard is **removed**; the **Community** tab becomes the wall.
  (Redirect `/contributors` to the wall.)
- Other members' profiles may still list which churches someone added (no numbers).

### 7.14 Builder-check calls (made by Claude; owner to check)

- **Reporting a profile** hides only the faith-profile content (story, saint, verse, etc.);
  the name/@username stay, and posts are judged separately. Removing a person entirely is suspension.
- **Rank protection**: admins cannot suspend, demote or permanently act on another admin or
  a superadmin; only superadmins can. An admin's report on an admin's/superadmin's post
  does **not** hide it immediately — it goes to the queue and counts as one member report.
- **After review**: *Keep* makes the item immune to auto-hide; later reports still reach the
  queue for an admin to look at. *Restore* clears it to visible and likewise immune.
  A report stores a snapshot of the content as reported.
- **Author edits/deletes**: author delete is a soft delete (admins can still see it for
  60 days); authors cannot edit a post while it is hidden; an edit to a kept post makes it
  reportable (auto-hide eligible) again.
- **Invite allowance**: one setting per role (normal, admin), both default 10, plus a
  per-user override. Demotion keeps already-created links valid.

## 8. Delivery stages

Each stage is shippable on its own.

1. **Roles, invite-only, members-only community** — roles migration, private points + leaderboard removal, invites, gated
   password + Google registration, visitor views stripped of people, welcome panels, noindex,
   superadmin role/settings screens, suspension.
2. **Faith profile** — new fields (incl. both birthdays, home church, hymn), verse captions,
   edit form, saint icons, profile page redesign.
3. **Posts + wall + reporting + suggestions** — posts (incl. anonymous), wall with filters,
   Malayalam font, report flow, admin review queue, thresholds, suggestions box.
4. **Buddies, My Buddies feed, Hail Marys, inviter welcome** — with owner-only counts.
5. **Praying together** — prayer campaigns (buddies-only and admin-approved common cause),
   spiritual bouquets, novenas together, feast-day spotlight.

6. **About, name copy, Support page** — can ship any time; About + disclaimer ideally with stage 1.

## 9. Left to the builder

Table/column design, route names, page layout details and copy, saint-icon set, settings
storage, invite-token format and URL, how `is_admin` call sites map onto roles, and tests —
within the rules above.
