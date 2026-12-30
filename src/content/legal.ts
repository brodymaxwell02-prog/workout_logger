export type Page = { slug: string; title: string; intro: string; parts: [title: string, text: string][] };

/**
 * Every line here must match what the app really does. When a change collects, stores or sends something new,
 * change this text in the same commit and check docs/legal/README.md.
 * `native` is the iPhone app, and otherwise it is the website.
 */
export const pages = (native: boolean): Page[] => [
  {
    slug: 'privacy',
    title: 'Privacy policy',
    intro: native
      ? 'Everything you enter stays on your phone. There are no accounts, ads or tracking, and the maker of this app never receives your data. Last updated December 30, 2026.'
      : 'Everything you enter stays on your phone. There are no accounts, ads, tracking or cookies, and the maker of this app never receives your data. Last updated December 30, 2026.',
    parts: [
      ['What the app keeps', 'Your name if you add it, workouts, routines, exercises, meals, foods, goals, notes, photos and settings are saved on this device only. ' + (native ? 'If you remove the app, they are gone unless you saved a backup file.' : 'If you clear your browser data or remove the app, they are gone unless you saved a backup file.')],
      ['Photos', 'You can add photos to exercises and to your profile. ' + (native ? 'The camera is used only when you tap Take a photo. ' : '') + 'The app sees only the ones you choose, shrinks them, and saves them again without the location your phone may have stored in them. They are never sent anywhere.'],
      ['Backup files', 'A backup file is made only when you ask for one. It holds everything you entered, photos included, and is not locked with a password, so keep it somewhere private.'],
      ...(native
        ? ([
            ['Rest alerts', 'If you allow notifications, the phone itself tells you when rest is over. Nothing is sent anywhere to do that.'],
            ['Your phone\u2019s own backup', 'If iCloud Backup or a backup to a computer is on, your phone includes this app in it. That copy is between you and Apple, under Apple\u2019s privacy policy.'],
          ] as Page['parts'])
        : ([['The website itself', 'The app comes from GitHub, which may record visits, such as your IP address, under its own privacy policy. It does not see what you enter.']] as Page['parts'])),
      ['Your choices', 'You can save a copy of everything, or delete everything, in Profile. Nobody else has a copy to delete, apart from backup files you saved or shared' + (native ? ' and your phone\u2019s own backups.' : '.')],
      ['Children', 'This app is not meant for anyone under 13.'],
      ['Changes', 'If a later version stores or sends anything online, this policy will change first and the app will ask you.'],
      ['Contact', 'Ask the person who shared this app with you. A contact address will be listed here before the App Store release.'],
    ],
  },
  {
    slug: 'terms',
    title: 'Terms of use',
    intro: 'By using this app, you agree to these terms.',
    parts: [
      ['It is an early version', 'It can have mistakes. Save a backup file now and then.'],
      ['Who can use it', 'You must be at least 13. If you are under 18, ask a parent or guardian first.'],
      ['Your content', 'What you enter stays yours. Only add photos you have the right to use, and keep other people at the gym out of them.'],
      ['Cost', 'It is free. Nothing is for sale, so there are no fees, subscriptions or refunds.'],
      ['No guarantees', 'The app is provided as is, without promises about accuracy or results. Nothing here limits rights the law gives you.'],
    ],
  },
  {
    slug: 'health',
    title: 'Health notice',
    intro: 'This app is for tracking. It is not medical advice.',
    parts: [
      ['See a doctor first', 'Talk to a doctor before starting a new training plan or diet, including the routines in this app, especially if you are pregnant, injured, have a health condition or have had an eating disorder.'],
      ['Food numbers', 'Calories and macros come from food data and labels, and real food varies, so treat them as estimates. The app does not check for allergens and must not be used to avoid them.'],
      ['How goals work', 'You choose your own goals. The app does not suggest any. Calories from goals count 4 for each gram of protein and carbs, and 9 for each gram of fat.'],
      ['If food tracking makes you anxious', 'Stop using it and talk to someone you trust or a doctor. Everything else in the app works without it.'],
      ['Exercise instructions', 'The instructions are general and may not suit you. If you are unsure about an exercise, ask a qualified trainer to show you, and start light.'],
      ['When to stop', 'Stop exercising if you feel pain, dizziness or trouble breathing. Call emergency services for chest pain or fainting.'],
      ['If you are struggling', 'If you think about hurting yourself, call or text 988 in the United States at any time, or your local emergency number.'],
    ],
  },
  {
    slug: 'credits',
    title: 'Credits and licenses',
    intro: 'What this app is built from.',
    parts: [
      ['Pictures', 'The gym equipment was modeled and rendered for this app. No stock photos are used.'],
      ['Exercises', 'Most of the exercise list and instructions come from free-exercise-db, which is in the public domain. The rest were written for this app.'],
      ['Foods', 'Nutrition data comes from FoodData Central by the U.S. Department of Agriculture, which is in the public domain and does not endorse this app. Brand names belong to their owners, who have no part in this app.'],
      ['Font', 'Archivo, copyright 2020 The Archivo Project Authors, under the SIL Open Font License 1.1.'],
      ['Software', 'Built with Expo, React Native and other open source software. Their licenses ' + (native ? 'are below.' : 'come with the app in licenses.txt.')],
    ],
  },
];
