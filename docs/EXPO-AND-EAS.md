# Expo and EAS: how this app gets onto phones

For: developers on Gourmand who are new to Expo. Checked against the Expo docs for SDK 58 on 2026-12-14.
Expo changes every SDK release: when a command here fails, check https://docs.expo.dev/llms.txt before
guessing.

## The mental model

An Expo app is two layers:

- **The native shell**: the compiled Android/iOS app. It holds the native libraries (camera, image
  picker, date picker, …), the icon, splash screen, permissions and the app ID. Changing it means a new
  **build**.
- **The JavaScript bundle**: everything in `src/`, meaning screens, styles, logic and API calls. It can be
  swapped without a new build.

That gives three ways to run the app:

| How | What it is | When to use it |
|---|---|---|
| **Expo Go** | Expo's own app from the store, loading our JS from your PC's dev server | Day-to-day development. Code changes appear on the phone as you save. |
| **Installed build** (EAS Build) | Our own APK, built in Expo's cloud; runs without your PC | Real-world testing and handing to friends |
| **EAS Update** | New JS pushed over the air to installed builds | Shipping `src/` changes to people who have the APK |

## Who sees a change, and when

Today one of us is on Android with the APK, and the other is on iPhone with Expo Go (there is no
iPhone build without a paid Apple Developer account).

- **Database change** (`db:push`): live for everyone at once, on every phone. Nothing to install.
- **Trying out a UI or code change:** run `npm run start:tunnel` and open the QR code or link in
  Expo Go. The phone updates every time a file is saved. The tunnel works over the internet, but on
  a **real iPhone** Expo Go only opens the project when the phone and the PC running the server are
  signed in to the **same Expo account** ([Expo docs](https://docs.expo.dev/troubleshooting/expo-go-sign-in-required/)).
  Android phones can open anyone's link. So to try a change on the other person's iPhone, push it to
  a branch and let them run `npm run start:tunnel` on their own computer. Expo Go uses the live
  database: anything posted while testing is real.
- **Shipping a finished code change** (`npm run update:preview`): every installed APK picks it up by
  itself on its second launch afterwards. It does not reach iPhones, which only run the app through
  Expo Go.
- **Native change** (`app.json`, a package with native code): needs a new APK, which everyone
  re-installs.

Gourmand is deliberately kept **Expo Go compatible** (PRODUCT.md): only libraries Expo Go bundles, plus
pure-JS packages. Adding a library with native code that Expo Go lacks would force everyone onto a
**development build** (a custom Expo Go: `eas build --profile development`). Avoid that unless the
feature really needs it.

## What did I change → what do I need?

| You changed | You need |
|---|---|
| Anything in `src/` (screens, styles, logic) | Nothing in dev. To reach installed apps: **an update** |
| `assets/` images used from code | An update |
| `app.json` (icon, splash, permissions, scheme, plugins) | **A new build** |
| Added/upgraded a package with native code, or upgraded the Expo SDK | A new build (and check it's still in Expo Go) |
| `supabase/migrations/` | `npm run db:push`: goes straight to the **live database** |
| `supabase/functions/places/` | `npx supabase functions deploy places --use-api --no-verify-jwt` |
| An `EXPO_PUBLIC_*` value | Change it in EAS env vars, then an update (values are baked into the bundle) |

The runtime version uses the `fingerprint` policy: EAS hashes the native layer at build time and at
update time, and an update only reaches builds with a matching hash. If you publish an update after a
native change, the old APKs simply won't receive it; nothing breaks, but nobody sees it until they
install a new build. (Expo's docs disagree with themselves about whether `fingerprint` is recommended
over `appVersion`. It is what the repo uses and it is the safer of the two.)

Things that change the hash without looking native:

- **`owner` in `app.json`.** Moving the project to `kinglai23s-team` on 2026-12-14 changed it, so the
  APKs built before then never receive another update.
- **Windows line endings.** Git on Windows checks files out with CRLF line endings, and the cloud build
  sees LF. `.gitignore` is hashed as raw bytes, so an update published from a Windows clone gets a
  different hash and silently reaches nobody. Fix it once per clone (step 2 of the setup below).

Before publishing, check that this computer matches the installed build:
`npx eas-cli@latest fingerprint:compare --build-id <id>` (the id is on expo.dev, or in
`npx eas-cli@latest build:list`). It lists every file or setting that differs.

## One-time setup for a new developer

1. **Get access.** The Expo project belongs to the `kinglai23s-team` organization (`owner` in
   `app.json`). An owner of that organization invites you at expo.dev → account settings → **Members**
   with at least the **Developer** role (needed for `eas build` and `eas update`). A project under a
   personal account can't be shared this way; that is why it was moved off `kinglai23` on 2026-12-14.
   You also need: collaborator access on the GitHub repo
   (`KingLai23/Gourmand`), and a Supabase dashboard invite if you'll touch the database or functions.
2. **On Windows, keep LF line endings:** `git config core.autocrlf input`, then check out the files
   again (or re-clone). Without it, updates published from your PC don't reach installed apps (see the
   fingerprint section above).
3. **Install dependencies:** `npm ci` (exact versions from `package-lock.json`; use `npx expo install
   <pkg>` to add packages, never plain `npm install <pkg>`).
4. **Log in to EAS:** `npx eas-cli@latest login` (add `--browser` if you sign in to Expo with
   Google), then `npx eas-cli@latest whoami` and
   `npx eas-cli@latest project:info` to confirm you can see the project.
5. **Get the Supabase keys into `.env.local`:**
   `npx eas-cli@latest env:pull --environment preview` writes `.env.local` (gitignored). The two values
   are public (they ship inside the app). Alternatively, copy them from the owner. **Never** put the
   `service_role` / secret key in it.
6. **Install Expo Go** on your phone (Play Store / App Store).

## Daily development

```bash
npm run start:tunnel        # dev server over an Expo tunnel; scan the QR with Expo Go
```

Use the **tunnel**, not plain `npx expo start`: Google sign-in only works when the app's return address
is a hostname, and without the tunnel it is your PC's IP address, which Supabase refuses. README.md has
the full explanation.

Before committing: `npm run typecheck`, `npm run lint`, `npm test`.

When Expo Go seems to run old code:

- **Check which app you're in.** If the installed APK is on the same phone, open the recent-apps view:
  the card should say **Expo Go**, not Gourmand. (Sign-in used to hand Expo Go's session to the
  installed app; `getAuthRedirectUrl` now prevents that, see ARCHITECTURE.md.)
- **"No apps connected" when you press `r`** means the phone loaded the code but has no live link back to
  the server, which happens over the tunnel. Then `r`, live reload and `console.log` output in the
  terminal don't work. To load new code, close Expo Go from recent apps and scan the QR code again.
- **Expo Go keeps the last project in memory**, so it can still open after the server has stopped. It
  isn't getting new code then.
- To see a value on the phone without the terminal, show it on screen or in an `Alert` for a moment.

⚠️ There is **one** Supabase project and it is the live one. Running the app in development reads and
writes real data, and `db:push` changes the real schema. See BACKLOG.md for the case for a separate dev
project.

## Shipping a JS change to installed apps (EAS Update)

```bash
npm run update:preview -- "What changed"
```

This runs `eas update --channel preview --environment preview`, which bundles `src/` with the `preview`
environment's `EXPO_PUBLIC_*` values (local `.env.local` is **not** used) and publishes it.

- Installed apps check for an update when they launch, download it, and switch to it on the **next**
  launch. So: open the app, close it fully, open again.
- See what was published: `npx eas-cli@latest update:list`, or expo.dev → the project → Updates.
- **Undo:** `npx eas-cli@latest update:rollback` (interactive: pick an earlier update or roll back to
  the code embedded in the build). Publishing again afterwards goes to everyone.
- Emergency stop: `npx eas-cli@latest channel:pause preview` (and `channel:resume`).
- Since SDK 55, `eas update` requires `--environment`. The npm script already passes it.

Updates are not code-signed, so anyone with access to the Expo account can ship code to every installed
app. Use two-factor authentication on Expo accounts.

## Making a new build

```bash
npm run build:android       # preview profile: an internal APK
```

The build runs in Expo's cloud (Developer role or above); the download link appears on expo.dev and in
the terminal. Free accounts queue, so it can take a while. Version codes are managed remotely
(`appVersionSource: remote`), so no manual bumping.

Profiles in `eas.json`:

| Profile | Output | Channel | Used? |
|---|---|---|---|
| `development` | Dev build (custom Expo Go) | development | Not yet: Expo Go is enough |
| `preview` | Android APK, internal distribution | preview | **Yes**: what friends install |
| `production` | Store build (AAB / IPA), auto-increment | production | Not yet |

## iOS

Not set up yet. Any iOS install outside Expo Go needs a **paid Apple Developer account** ($99/year):

- **Internal (ad hoc):** register each iPhone with `npx eas-cli@latest device:create`, then build; a
  new device needs a new build. Limit of 100 devices/year.
- **TestFlight** is the easier route for a group of testers: build with the `production` profile and
  `eas submit -p ios`.

iPhone users can keep using Expo Go during development in the meantime.

## Going to the stores (later)

`eas build --profile production` then `eas submit`. Before the first submission the app needs, at
minimum: in-app **account deletion** (Apple 5.1.1(v); Google Play has the same rule), a **privacy
policy** URL, Google Play's **Data safety** form and Apple's **privacy labels**, **report/block** tools
for user-generated content (Apple 1.2), and probably **Sign in with Apple** next to Google sign-in
(Apple 4.8). Details and status are in BACKLOG.md.

## Useful commands

```bash
npx eas-cli@latest whoami
npx eas-cli@latest project:info
npx eas-cli@latest build:list --limit 5
npx eas-cli@latest update:list
npx eas-cli@latest env:list --environment preview
npx expo-doctor                    # dependency and config sanity check
npx expo install --fix             # realign package versions to the SDK
```
