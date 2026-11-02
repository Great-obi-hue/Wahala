// The words of every legal page live here. Edit the three constants, then read the file once.
export const CONTACT_EMAIL = 'sopurugreat@gmail.com'
export const UPDATED = '2 November 2026'
export const MIN_AGE = 16

export const DOCS = {
  terms: {
    title: 'Terms of Use',
    intro: 'These are the rules for using Wahala. By creating an account or using the app you agree to them. If you do not agree, please do not use Wahala.',
    sections: [
      { h: 'What Wahala is', p: ['Wahala is a place where young Nigerians share real stories, the mistakes behind them and the lessons they learned. It also has Circles (groups), a Live pulse map of events, private messages, notifications and an Ideas page where you can tell us what to build next.'] },
      { h: 'Who can use it', ul: [
        `You must be at least ${MIN_AGE} years old.`,
        'If you are under 18, you confirm that a parent or guardian knows you are using Wahala and is fine with it.',
        'One person, one account. Use your real age and do not pretend to be someone else.',
        'If we suspend your account, you may not open a new one to get around it.',
      ] },
      { h: 'Your account', p: ['You log in with Google or with an email and password. Keep your login safe. You are responsible for what happens on your account. Tell us at once if someone else is using it.'] },
      { h: 'What you post', ul: [
        'You own your stories, comments, photos and voice notes.',
        'You give Wahala permission to store them and show them to other people in the app (and to logged-out visitors, because stories, profiles, circles and events are public). This permission ends when you delete the content, except for copies that others already made or shared.',
        'Post only things you are allowed to post. Do not upload other people’s photos, recordings or private details without their permission.',
        'Stories should be true or based on something that really happened. Do not invent stories to mislead people.',
        'You are responsible for what you post.',
      ] },
      { h: 'The rules', p: ['Everything you post and do must follow our Community Guidelines. In short: be real, be kind, protect people and keep it legal. Breaking the guidelines can lead to removal of content or suspension of your account.'] },
      { h: 'Events and meeting people', ul: [
        'Anyone can post an event on the Live pulse. Wahala does not organise, run or inspect these events.',
        'A “verified” label only means several people who were at the place marked themselves as checked in. It does not mean the event or the organiser is safe or trustworthy.',
        'You decide whether to go. Read our Events and safety page first.',
        'Do not post fake events or events meant to hurt, scam or trap people.',
      ] },
      { h: 'Messages', p: ['You can message other people, and you choose who can message you in Settings. Messages are for people to talk, not for spam, threats, scams or pressure. You can block anyone, and you can report a person or a message.'] },
      { h: 'Ideas you send us', p: ['When you share an idea on the Ideas page, we may use it to improve Wahala without paying you or crediting you. Ideas and votes are visible to other signed-in users.'] },
      { h: 'Reports and moderation', ul: [
        'Anyone can report a story, comment, person or event.',
        'When several different people report the same story or comment, it is hidden automatically until an admin looks at it.',
        'Admins may remove content, hide it, or warn, suspend or permanently remove accounts that break these terms. We try to be fair, but we do not promise to explain every decision.',
      ] },
      { h: 'Leaving Wahala', p: ['You can delete your account any time in Settings. This removes your profile, stories, comments, saves, messages you sent, event check-ins and ideas from Wahala. See the Privacy Policy for details.'] },
      { h: 'Stories are not advice', p: ['Stories and lessons on Wahala are personal experiences shared by users. They are not professional advice about law, money, health, relationships or safety. Please think for yourself and speak to a qualified person when it matters.'] },
      { h: 'The service as it is', p: ['We are a small, independent project. Wahala is provided “as is”. We try to keep it running and safe, but we cannot promise it will never have errors or downtime. To the fullest extent the law allows, Wahala is not responsible for what users post, for events you attend, or for losses that come from using the app.'] },
      { h: 'Changes', p: ['We may update these terms as the app grows. If the change is important we will tell you in the app. Using Wahala after a change means you accept it.'] },
      { h: 'Law and contact', p: ['These terms are governed by the laws of the Federal Republic of Nigeria.', `Questions? Email ${CONTACT_EMAIL}.`] },
    ],
  },

  privacy: {
    title: 'Privacy Policy',
    intro: 'This explains what information Wahala collects, why, who can see it and what control you have. We follow the Nigeria Data Protection Act 2023 and the guidance of the Nigeria Data Protection Commission (NDPC). We collect only what the app needs to work.',
    sections: [
      { h: 'Who is responsible for your data', p: [`Wahala is run by its founder as an independent project in Nigeria. For anything about your data, email ${CONTACT_EMAIL}.`] },
      { h: 'What we collect and why', ul: [
        'Login: your email address (or Google account) and a login ID from Firebase Authentication. This lets you sign in and lets us verify it is you.',
        'Profile: the display name, city, bio and photo you choose. Use a nickname if you prefer. This is how others see you.',
        'Things you post: stories, lessons, comments, saves, “Mistake saved me” taps, circle membership, badges you earn and ideas or votes on the Ideas page.',
        'Photos and voice notes: uploaded straight to our media provider, Cloudinary, and shown in the app.',
        'Messages: the content of messages between you and the people you chat with.',
        'Location: only when you tag a place, post an event, check in at an event or use the Live pulse map. When you check in at an event we save the coordinates of the check-in so we can confirm you were close to the event (within about 300 metres). We do not track you in the background.',
        'Settings: who can message you, which notifications you want, and who you blocked.',
        'Push notifications: if you turn them on, we store a device token and basic browser or device information so we can send alerts to that device. You can turn this off in Settings.',
        'Reports: what you report and who you report, so admins can review it.',
        'Technical data: like most services, our hosting provider and the services we use may log things such as IP address and device type for security and to keep things running.',
      ] },
      { h: 'Why we are allowed to use it', p: ['We use your data to give you the service you asked for, with your consent (for example, location and notifications are your choice), and for keeping Wahala safe from abuse, which is a legitimate interest we balance against your rights.'] },
      { h: 'Who can see what', p: ['See the page “What others can see” for a plain list. In short: your display name, city, bio, photo, stories and comments are public. Your email, messages, saves, settings and blocks are private to you, apart from the limited access below.'] },
      { h: 'Who we share data with', p: ['We do not sell your data and we do not show ads. We use these services to run Wahala, and each receives only what it needs:'], ul: [
        'Google Firebase: login, and delivery of push notifications.',
        'Cloudinary: storing and delivering photos and voice notes.',
        'Our hosting and database providers: running the app and storing data.',
        'Map services (MapTiler or OpenFreeMap for map tiles, Nominatim for place search, and a public routing server): when you search a place or ask for a route, the place text or the start and end coordinates are sent to them to give you the answer.',
        'The law: we may share information if a court, the police or another authority lawfully requires it, or to protect someone from serious harm.',
      ] },
      { h: 'Moderators', p: ['Wahala admins can see reported content and the information needed to deal with a report. Admins do not read private messages unless a message has been reported or there is a serious safety or legal reason.'] },
      { h: 'Storage on your device', p: ['We do not use advertising or tracking cookies. Your browser stores a few things so the app works: your sign-in session, your light or dark choice and notification settings.'] },
      { h: 'How long we keep it', ul: [
        'Your data stays while your account is active.',
        'When you delete your account in Settings, we remove your profile, stories, comments, saves, messages you sent, event check-ins, ideas and votes, and your login.',
        'Because messages you sent are removed, the other person will no longer see them either.',
        'Backups, if any, are replaced on our provider’s normal cycle. Copies other people made, such as screenshots, are outside our control.',
      ] },
      { h: 'Your rights', p: ['Under the Nigeria Data Protection Act you can ask to see the data we hold about you, correct it, delete it, limit or object to how it is used, receive a copy, and withdraw consent at any time. You can edit your profile, choose who messages you, block people, turn off push and delete your account in Settings. For anything else, email us and we will respond within a reasonable time. If you are not happy, you can complain to the Nigeria Data Protection Commission (NDPC).'] },
      { h: 'Young people', p: [`Wahala is for people aged ${MIN_AGE} and above. If you are under 18, a parent or guardian must know you are using it. If we learn that someone under ${MIN_AGE} has an account, we will remove it. Parents who have a concern can email us.`] },
      { h: 'Where your data is processed', p: ['Some of the services above run on servers outside Nigeria. When your data is moved, we rely on providers that protect it with security measures that meet recognised standards.'] },
      { h: 'Security', p: ['We use secure connections, signed logins and limited admin access. No system is perfectly safe. If a breach is likely to put you at risk, we will tell you and the NDPC as the law requires.'] },
      { h: 'Changes', p: ['If we change how we use your data we will update this page and tell you in the app. Last updated: ' + UPDATED + '.'] },
    ],
  },

  guidelines: {
    title: 'Community Guidelines',
    intro: 'Wahala works because people are honest about their mistakes. These guidelines keep it a place where telling the truth is safe.',
    sections: [
      { h: 'Be real', ul: [
        'Share what truly happened to you or what you saw.',
        'Learn out loud. The lesson matters more than looking good.',
        'No invented stories and no pretending to be someone else.',
      ] },
      { h: 'Be kind', ul: [
        'Disagree with kindness. Comments are for helping, not shaming.',
        'No bullying, hate, threats, or targeting people for their tribe, religion, gender, sexuality, body, school or background.',
        'Mistakes are the point. Do not mock someone for sharing theirs.',
      ] },
      { h: 'Protect people', ul: [
        'Do not share anyone’s phone number, address, school, workplace, photos or private messages.',
        'Do not name private individuals in accusations. Tell your story and the lesson without exposing them. Change names where needed.',
        'Stories about relationships, exes or friends: share what you learned, not a way to find or shame the other person.',
        'Stories about scams: tell people what to watch for. Do not post unproven accusations about named people or businesses.',
      ] },
      { h: 'Keep it safe and legal', ul: [
        'No sexual content, and nothing that involves or sexualises anyone under 18.',
        'No encouraging or showing self-harm, violence, drugs for sale or other illegal activity.',
        'No scams, fake events, selling, spam or advertising.',
        'If a story touches on hurting yourself or someone else, please talk to a trusted adult or friend. In an emergency in Nigeria, call 112.',
      ] },
      { h: 'Messages and events', ul: [
        'Do not pressure people in DMs. If someone says no or blocks you, stop.',
        'Events must be real, with an honest time and place.',
      ] },
      { h: 'Reporting and what happens next', ul: [
        'Use the report button on any story, comment, person or event.',
        'When several different people report the same story or comment, it is hidden automatically until an admin decides.',
        'Depending on what happened we may remove content, warn you, suspend your account or remove it permanently. Serious cases involving child safety, threats or crime can be reported to the authorities.',
      ] },
    ],
  },

  safety: {
    title: 'Events and safety',
    intro: 'The Live pulse lets people find real events near them. Anyone can post one, so please read this before you go to something you found on Wahala.',
    sections: [
      { h: 'What “verified” means', p: ['An event is marked verified when at least three people other than the organiser checked in while physically near the place. It is a sign that something is really happening there. It is not a guarantee that it is safe, legal or well run.'] },
      { h: 'Before you go', ul: [
        'Check who is organising and read the event page properly.',
        'Tell a friend or family member where you are going and when you expect to be back.',
        'Prefer public places and daytime events, especially the first time.',
        'Go with someone if you can. If you are under 18, tell a parent or guardian.',
        'Plan your way home before you arrive.',
      ] },
      { h: 'While you are there', ul: [
        'Keep your phone charged and your valuables out of sight.',
        'Do not accept drinks or rides from people you do not know.',
        'You can always leave. If something feels off, it is.',
      ] },
      { h: 'Using check-in and directions', ul: [
        'Check-in uses your location once, only when you tap it, and only works when you are near the event.',
        'Directions are a guide. Roads and traffic in real life can differ, so use your judgement.',
      ] },
      { h: 'If something is wrong', ul: [
        'Use “This is not real” on the event page, or report the organiser, so others are warned.',
        'In an emergency call 112.',
        `For anything serious involving an event, also email ${CONTACT_EMAIL}.`,
      ] },
    ],
  },

  public: {
    title: 'What others can see',
    intro: 'A simple map of what is public, what is private and what you control. Think of public things as being on a noticeboard: anyone can read them, even without an account.',
    sections: [
      { h: 'Public (anyone, even logged out)', ul: [
        'Your display name, city, bio and profile photo.',
        'Your stories, their lesson tags and any photo or voice note on them.',
        'Comments you write under stories.',
        'Circles and the events you post, including the event’s place, time and who posted it.',
        'Badges you earn.',
      ] },
      { h: 'Visible to other signed-in users', ul: [
        'Ideas you post and the votes on them.',
        'Whether you are in a circle or checked in at an event as part of its confirmation count. Individual check-in coordinates are not shown.',
      ] },
      { h: 'Private to you', ul: [
        'Your email address and login details.',
        'Your saved lessons.',
        'Your notification and message settings and your list of blocked people.',
        'Your push notification device details.',
        'Your exact check-in coordinates.',
      ] },
      { h: 'Private between you and the other person', ul: [
        'Direct messages. Only the people in the chat can read them. An admin may see a message only if someone reports it or there is a serious safety or legal reason.',
      ] },
      { h: 'Seen only by admins', ul: [
        'Reports and the reason people gave.',
        'Content that has been hidden for review.',
      ] },
      { h: 'Things to remember about public posts', ul: [
        'People can screenshot, copy or share public posts, and search engines or other websites may keep a copy. When you delete something we remove it from Wahala but cannot take back copies made by others.',
        'You do not need to use your real name. Choose a display name and a city (not your street) that you are comfortable with.',
        'Do not put phone numbers, addresses, school names or other private details in stories or comments, yours or anyone else’s.',
        'You choose who can message you in Settings, and you can block anyone.',
      ] },
      { h: 'Control it', ul: [
        'Edit your profile, change who can message you, turn push on or off, and block people in Settings.',
        'Delete a post any time, or delete your whole account from Settings.',
        `Need help or want a copy of your data? Email ${CONTACT_EMAIL}.`,
      ] },
    ],
  },
}

export const ORDER = [
  ['terms', 'Terms'], ['privacy', 'Privacy'], ['public', 'What others can see'],
  ['guidelines', 'Guidelines'], ['safety', 'Events and safety'],
]
