# Legal and privacy checklist

Status of the app against a 20-point checklist, plus the rules that apply to a
fitness and food app. This is preparation, not legal advice. Have a lawyer read
the final documents before the App Store release.

## The first release

The real app starts without accounts, online storage or photo estimates, in the
United States only and free. What applies to it:

- Its privacy policy, terms, health notice and credits are in the app, in
  `src/content/legal.ts`. They describe only what that version does. The drafts in
  this folder describe the later version with accounts.
- Checked by tests on every change: no requests to other companies, delete leaves
  nothing in the database, a refused backup changes nothing, and every screen passes
  the accessibility checks in dark and light.
- Photos on exercises are shrunk and saved again on the phone. A test checks that the location and camera details are
  gone, and that removing an exercise erases its photo.
- Meals, foods and goals stay on the phone like everything else. Goals start off, the app suggests no numbers, and a goal
  under 1,200 calories shows a warning. The health notice covers estimates, allergens and anxiety about food tracking.
- The iPhone app has its own wording where it differs from the website: no hosting, no browser, rest alerts made by the
  phone itself, and that iCloud Backup, when it is on, includes the app. All licenses can be read inside it.
- When Apple's test program starts (phase 5B), Apple can share crash reports with the seller. Check the privacy policy
  and the App Store privacy answers against that first.
- Before the App Store: a contact email, the seller name, a lawyer's read, and a
  check with VoiceOver on a real iPhone.
- Anything marked "with accounts" below waits for the update that adds them. Add the matching policy text
  before that code goes live.

## The full checklist

- **Done:** in the preview now, and checked.
- **Release:** a requirement for the real app. It blocks the phase named.
- **Not needed:** does not apply, with the change that would make it apply.

| # | Item | Status | Notes |
|---|---|---|---|
| 1 | Privacy policy | Done for the preview. Release, with accounts | In Profile. Draft for the real app: `privacy-policy.md` |
| 2 | Terms of service | Done for the preview. Release, with accounts | In Profile. Draft: `terms.md` |
| 3 | Refund policy | Not needed | Nothing is sold. Write one before selling anything. Apple handles refunds for App Store purchases |
| 4 | Cookie policy | Not needed | The app sets no cookies. The privacy policy says so |
| 5 | Cookie consent banner | Not needed | Same reason. Adding analytics or ads would change this |
| 6 | Form consents | Done for the preview. Release, with accounts | Nothing is sent to the AI until the person agrees, and the choice can be undone. No boxes ticked in advance |
| 7 | Collect only needed data | Done for the preview | No name, email, location or contacts. Location is removed from photos |
| 8 | Third-party code | Done for the preview. Release, every phase | The page loads nothing from other companies. List every package and service before release |
| 9 | No dark patterns | Done for the preview | "Not now" and delete are as easy to reach as the yes buttons |
| 10 | No hidden fees | Done for the preview | Free. Photo estimates say they use the viewer's own Claude usage |
| 11 | No fake reviews | Done | There are none. Never add invented ones to the App Store page |
| 12 | No unsupported claims | Done for the preview | Estimates are labeled, and the health notice explains how they are worked out |
| 13 | Alt text | Done for the preview. Release, every phase | Checked with axe-core |
| 14 | Color contrast | Done for the preview. Release, every phase | WCAG 2.2 AA checks in dark and light, with axe-core |
| 15 | Keyboard navigation | Done for the preview. Release, every phase | Focus stays in place after each action. Test VoiceOver on a real iPhone |
| 16 | Business details | **Needs the owner** | A contact email made for the app, and the seller name |
| 17 | Age and children | Release, with accounts | 13 and up. Ask for birth month and year before sign-up, with no hint about the right answer, and keep nothing if too young |
| 18 | Unsubscribe link | Not needed | No marketing email. Any later one needs a working unsubscribe link and a postal address |
| 19 | Image and font licenses | Done | Own 3D pictures. Sources are listed in Profile under Credits and licenses |
| 20 | Data deletion | Done for the preview. Release, with accounts | Clears everything in the page. The real app must also delete the account and the online copy |

## A second checklist: eight ways small apps get sued

| Risk | This app | What keeps it that way |
|---|---|---|
| No privacy policy | Done for the preview | See item 1 above |
| Policy leaves out data that is collected | Done for the preview. Release, with accounts | Before each release, compare the policy with what the app really sends and stores |
| Uploads kept after a promise to delete | Fixed in the preview. Release, with accounts | Deleting removes the file itself, not just the entry. A test checks that the file is gone |
| Storage open to the public | Nothing is stored online yet. Release, with accounts | Private storage only, links that expire, and a test where a second account and a signed-out visitor both fail to open a photo |
| Fake testimonials | Done | There are none. Only real, unpaid reviews may be quoted, with permission |
| Hard to cancel | Not needed | Nothing is sold. See "If the app ever charges" |
| Free trial with no reminder | Not needed | Same |
| AI with no response to self-harm | Done for the preview. Release, with accounts | The app has no chatbot, but people can type to the AI with a food photo. Worrying words bring up 988 and are not sent |

The dollar amounts quoted in videos are mostly the highest possible penalties, and
some do not apply to an app this small:

- California's main privacy law covers businesses with more than $26,625,000 a year
  in revenue ($28,488,750 from January 1, 2027), those handling the data of 100,000
  or more Californians, or those earning half their revenue from selling or sharing
  data. [Current amounts](https://www.cppa.ca.gov/regulations/cpi_adjustment.html)
- California's chatbot law, SB 243, is about companion chatbots. A food photo
  estimate is not one. The self-harm response is there because it is right.
- The federal "click to cancel" rule was thrown out in July 2025 and has not been
  replaced as of December 2026. Other federal and state laws on subscriptions still
  apply.
- Washington's health data law has no such size limit, so it matters more here.

### If the app ever charges

- Show the full price, how often it bills and how to cancel, before the person pays.
- Canceling takes no more taps than signing up.
- Remind people before a free trial turns into a payment.
- Sell through Apple's own subscriptions, and link to Apple's cancel page.
- Write the refund policy, and check the subscription laws again first.

## Not on either list, but this app needs them

- **Health data in Washington State.** The My Health My Data Act covers small
  businesses too. It needs a separate health data policy with its own link, and
  consent for collecting or sharing beyond what the person asked for. People can
  sue under it. Draft: `health-data-policy.md`.
  [Law](https://app.leg.wa.gov/RCW/default.aspx?cite=19.373)
- **Data breaches.** The FTC's Health Breach Notification Rule covers many health
  apps that can pull data from more than one source, such as Apple Health. Before
  accounts launch, write down who does what if data leaks. Confirm the current
  deadline for telling people in the
  [rule](https://www.ecfr.gov/current/title-16/chapter-I/subchapter-C/part-318).
- **Apple's rules.** Link the privacy policy in the app and on the store page,
  get permission before personal data goes to an AI, delete accounts inside the
  app, explain health numbers, and never use health data for ads.
  [Guidelines](https://developer.apple.com/app-store/review/guidelines/)
- **Age laws for app stores.** Texas has one in force and other states follow in
  2027. Check Apple's current steps for developers just before release.
- **Social features, later.** Apple requires a filter, a report button, a way to
  block people and public contact details before users can post to each other.
- **Outside the United States.** Europe and the United Kingdom treat health data
  as sensitive and need more. Release in the United States first, or get advice.
- **App name.** The owner chose MainLift on 2026-12-30. Quick web searches found no app with that exact name, but
  several close ones, such as SetLift and Liftly. That is not a real check. Search the App Store and the US
  trademark database before the release.

## Needed from the owner

1. A contact email made for the app, not a personal one.
2. The seller name. An individual Apple account shows the person's legal name.
3. The state the owner lives in, for the terms.
4. A lawyer's review of the three drafts before release.
