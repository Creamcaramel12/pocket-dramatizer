# Google Play listing kit — Pocket Dramatizer

Copy and paste the text below into Google Play Console. Review the answers and change any choice that does not match your plans.

## App identity

- **App name:** Pocket Dramatizer
- **Package name (application ID):** `com.pocketdramatizer.app`
- **Version name:** `1.0.0`
- **Version code:** `1`
- **Default language:** English (United States)
- **App or game:** App
- **Free or paid:** Free
- **Category:** Entertainment
- **Type:** Tools / Soundboard-style entertainment app (choose the closest Play category; Entertainment is recommended)

## Store listing

### Short description (80 characters max)

```text
Move your phone. Get movie sound effects. Sword, scratch, boom.
```

### Full description (4000 characters max)

```text
Turn your phone into a pocket movie soundstage.

Pocket Dramatizer listens to how you move your phone and answers with a cinematic sound effect. Flick it sideways for a sword unsheathe. Shake it for a huge orchestral hit. Tap it twice for shattering glass. Drop it a little into your palm for a deep bass boom.

Ten cues. Ten sounds. No internet needed.

THE CUE SHEET
- Slash — Sword Unsheathe
- Whip Back — Record Scratch
- Big Shake — Orchestral Hit
- Drop & Catch — Bass Boom
- Jab — Punch Impact
- Swipe — Whoosh
- Tap-Tap — Glass Shatter
- Slam — Door Slam
- Power Slam — Thunderclap
- Go Wild — Explosion

HOW IT WORKS
1. Tap ARM SENSOR.
2. Hold your phone firmly.
3. Move it like the cue card says.
4. Pick Low, Medium, or High sensitivity to match how you move.

Every cue also works as a tap-to-play soundboard, so you can test any effect before you perform it. Cues give a short vibration on supported phones.

MADE FOR REAL LIFE
- Works offline. Every sound is stored inside the app.
- No account. No sign-up.
- No ads. No tracking. No analytics.
- No microphone access. The sensor only listens to motion while the app is open and armed.
- Small and focused: ten clear cues, not a cluttered library.

Play safely: hold the phone firmly, use a case, keep the drop cue low over something soft, and never throw the phone.

Your phone is the soundstage. Start the scene.
```

### App highlights (optional, if Play Console asks)

- 10 motion-activated cinematic sound effects
- Tap any cue to preview it
- Low, Medium, and High sensitivity
- Works offline
- No ads and no tracking

## Graphics and media

Upload these files from the `store/` folder:

| Play Console field | File | Size / notes |
|---|---|---|
| App icon | `store/play-icon-512.png` | 512 × 512 PNG |
| Feature graphic | `store/feature-graphic-1024x500.png` | 1024 × 500 PNG |
| Phone screenshot 1 | `store/screenshots/01-main.png` | 1080 × 1920 PNG |
| Phone screenshot 2 | `store/screenshots/02-cue-sheet.png` | 1080 × 1920 PNG |
| Tablet screenshots | Not required | The app is phone-only and portrait |

These two phone screenshots were captured from the app's web build at a phone-sized viewport. They show the same layout and active-cue states as the Android app. For the strongest listing, replace them with screenshots taken on a real Android phone (power button + volume down) before release. If you do, keep them at 1080 × 1920 or another 9:16 size and show the app itself, not a promotional frame with device borders.

## App content questionnaire answers

### App access

- **All functionality available without restriction:** Yes
- There is no login, no account, and no special access code. The accelerometer works on a normal Android phone without a runtime permission prompt.

### Ads

- **Contains ads:** No

### Content rating

Complete the IARC questionnaire in Play Console. Answers that fit this app:

- Violence: No violent imagery or descriptions. Only cartoon-style sound effects such as a sword, a punch, and an explosion.
- Sexuality, nudity, language, controlled substances, gambling: No for all.
- User-generated content, social interaction, location sharing: No for all.
- Purchases, ads: No.
- Expected result: Everyone / PEGI 3. Use the actual rating shown by Play Console.

### Target audience

- Recommended selection: **13 and older**
- Do not opt in to the Families programme. The app is a general entertainment soundboard, not a children's app.
- If asked, the app is not designed for children.

### Data safety

This app collects and shares **no** data. Suggested answers:

- **Does your app collect or share any of the required user data types?** No
- **Is all of the user data collected by your app encrypted in transit?** Not applicable — no data is collected.
- **Do you provide a way for users to request that their data be deleted?** Not applicable — no data is collected.
- Data types to declare: none.
- Reasons: the app has no internet permission, no analytics, no ads, no account, and no storage of motion data. Accelerometer readings are used on the device only and are never stored or sent.

### Privacy policy

- Add a public URL for the privacy policy. The text is in `PRIVACY.md`.
- The GitHub repository is public, so use the GitHub file URL: `https://github.com/Creamcaramel12/pocket-dramatizer/blob/main/PRIVACY.md`
- The contact method in `PRIVACY.md` is the public GitHub issues page: `https://github.com/Creamcaramel12/pocket-dramatizer/issues`. Edit it first if you prefer a support email address. A GitHub Pages copy or a page on your own site also works; paste whichever public URL you control.

### Government apps, financial features, health

- Not applicable to all three.

## Release

- **Release type:** First release
- **App bundle:** `release/PocketDramatizer-1.0.0.aab` (signed upload key is in `release/`)
- **Play App Signing:** Accept enrolment. Keep the upload keystore and password in `release/` safe and backed up. Never commit them to GitHub.
- **Release name:** `1.0.0 — First Release`
- **Release notes (500 characters max):**

```text
First release of Pocket Dramatizer. Ten motion-activated cinematic sound effects: sword, record scratch, orchestral hit, bass boom, punch, whoosh, glass shatter, door slam, thunderclap, and explosion. Tap any cue to test it. Works offline. No ads, no account, no tracking.
```

- **Countries and regions:** Choose the countries where you want the app available, or select all countries. The app text is English only.
- **Testing track:** Start with **Internal testing** to install the bundle on your own phone, then move to Closed testing or Production when you are ready.

## Upload steps

1. Create or open a Google Play Console account at <https://play.google.com/console>. New personal accounts need a one-time registration fee and may need a closed test with testers before production access. Follow the checklist shown in your console.
2. Click **Create app**. Enter **Pocket Dramatizer**, English (United States), App, Free.
3. Complete **Dashboard → App content**: app access, ads, content rating, target audience, data safety, and privacy policy.
4. Open **Grow → Store presence → Main store listing**. Paste the short and full descriptions above. Upload the icon, feature graphic, and two phone screenshots.
5. Open **Test and release → Testing → Internal testing**. Create a new release.
6. When Play asks for the app bundle, upload `release/PocketDramatizer-1.0.0.aab` from this workspace.
7. Add yourself as an internal tester, install the build from the opt-in link on your Android phone, and test every cue with the real motion sensor.
8. When the internal test looks good, promote the release to Closed testing or Production and roll out.

## What cannot be done from this workspace

- Creating or signing in to your Google Play Console account.
- Paying the Play registration fee.
- Accepting Google Play policies or submitting the declaration forms on your behalf.
- Uploading the bundle without Play Console access.

The bundle, listing text, graphics, privacy policy, and upload steps are ready. Uploading and pressing **Send for review** is the step that needs your account.
