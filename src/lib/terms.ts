export const TERMS_VERSION='2026-11-24.1';
export const TERMS_DATE='November 24, 2026';
export const GAMBLING_HELP={label:'1-800-MY-RESET',phone:'+18006973738',url:'https://www.ncpgambling.org/help-treatment/about-the-national-problem-gambling-helpline/'} as const;
export type MemberAgeBand='teen'|'adult';
export interface TermsProof {reviewId:string;version:string}
export interface MembershipStatus {version:string;accepted:boolean;acceptedAt:number|null;viewedAt:number|null}
export const TERMS_SECTIONS=[
 {id:'welcome',title:'About these terms',paragraphs:[
  'Cayea’s Game Clubhouse is a Cayea Digital project created by Richard Cayea under Card Guru III Games. These Terms of Use cover the Clubhouse website, games, player accounts, PWA, community features and earned-currency store.',
  'Before joining, open and view the full terms, choose your age group and actively agree. These steps are separate from email confirmation or a third-party sign-in. We record the terms version, viewing acknowledgement, agreement time and eligible age group privately with your membership. An acknowledgement cannot prove that every word was read.',
  'If you do not agree, do not create or activate a membership. You can still view these terms, the Privacy Notice and safety guidance without agreeing. These terms do not reduce any legal rights that cannot lawfully be waived.'
 ]},
 {id:'young-players',title:'Younger players and eligibility',paragraphs:[
  'Membership and community participation are for people aged 13 or older, and only where permitted by local law. If your country requires a higher age or additional consent, meet those requirements too. Do not misrepresent your age or use someone else’s account to get around an age restriction.',
  'If you are 13–17, review these terms with a parent or legal guardian and obtain their permission before joining. A guardian should explain online privacy, check the games and community features, and supervise use as appropriate. The permission checkbox is a declaration; it is not identity verification or a verified parental-consent service.',
  'Children under 13 must not create an account, use community features or submit personal information. If you are under 13, stop the join process and ask a trusted adult for help. A guardian must not create an account for a child to bypass this rule. If we learn that an account belongs to a child under 13, we may restrict it while reviewing and addressing the information involved.',
  'Never ask a younger player for private contact details, their school, home address, exact location, passwords, pictures, money, secret conversations or an off-platform meeting. Grooming, sexual communication with minors, exploitation, sexualized images of minors and attempts to move a child to private or off-platform contact are prohibited. An adult must never encourage a minor to hide an interaction from a trusted adult.'
 ]},
 {id:'community',title:'Respect and member safety',paragraphs:[
  'This is a family-oriented community. Foul language, profanity, bullying, discrimination and threats violate these terms and are grounds for account termination. Serious violations may result in immediate termination; other appropriate moderation actions may also be used. These standards apply equally to every member, regardless of a game’s content guidance.',
  'Treat other players fairly. No bullying, stalking, threats, harassment, hateful attacks, discrimination, sexual harassment, humiliating behavior, graphic violence or sexually explicit content. Respect different identities, backgrounds, abilities and beliefs. These rules apply to names, bios, images, posts, chat, invitations, trades and game behavior.',
  'Do not publish another person’s private information, impersonate members or staff, pressure someone to reveal personal details, or share intimate images without consent. Use a gamer name that does not reveal your full name, school, address or age. Choose a profile image that is safe to make public. Younger players should use an emblem or game image rather than an identifying photo.',
  'No scams, phishing, spam, malware, deceptive links, requests for passwords, account selling or requests for money, gift cards or financial details. Do not use the Clubhouse to recruit players into gambling, harmful activities, sexual services or illegal activity. Clubhouse staff will not ask for your password or private sign-in link.',
  'Respect a person’s decision to decline a friend request, trade or invitation. Do not contact someone through another account after they have blocked you. Private table links can be forwarded; share them only with people you trust. A private table is not a promise that everyone there is safe.'
 ]},
 {id:'content-guidance',title:'Family-oriented games and teen content guidance',paragraphs:[
  'Most Clubhouse games are intended as family-friendly entertainment. Some games and modes are intended for teens; Poker includes simulated betting. Parents and guardians should review games, decks, images and online features before a younger player uses them. Content suitability is different from the 13+ minimum for membership.',
  'The familiar terms “E for Everyone” and “T for Teen” describe the intended general suitability here, not a claim that the Clubhouse has received official ESRB ratings. Official ratings may be displayed only when actually assigned. Player-created names, images, posts, chat and other online interactions can vary and require care and supervision. Teen-oriented game content never permits foul language, bullying, discrimination or threats in the community.'
 ]},
 {id:'reporting',title:'Reporting, blocking and urgent concerns',paragraphs:[
  'Use Report on a player card, lounge post or chat message to send a concern privately to moderation. Explain what happened and identify the relevant player or content. Use Friends to block a player, leave an uncomfortable table, and mute unwanted game emotes. Do not retaliate or repost harmful content.',
  'For younger players: stop the interaction and tell a trusted adult if anyone makes you uncomfortable, asks for secrets or sends inappropriate material. For parents or guardians: an eligible adult account can use a player’s Report control to raise an age, safety or privacy concern. Include only the gamer name and facts needed for review; do not upload identity documents or sexual images.',
  'The Safety section on this page explains how to find reporting controls. Reports are not a live emergency service, and there is no promise of immediate or round-the-clock review. If someone faces immediate danger, contact local emergency services or an appropriate authority directly. Preserve safe evidence such as a link, gamer name, time or message reference; never download or redistribute illegal content.',
  'We may review reports, remove or hide content, restrict communication, reset a display name, suspend or close an account, and cooperate with lawful requests or appropriate safety authorities. Where appropriate we may give notice and an opportunity to correct a problem. Urgent safety or legal concerns can require action first. Good-faith reports are welcome; intentionally false reports and retaliation are prohibited.'
 ]},
 {id:'accounts',title:'Accounts, privacy and security',paragraphs:[
  'Provide accurate account information, protect your sign-in, and do not share passwords or confirmation links. You are responsible for activity you authorize through your account. Sign out on shared devices and report suspected unauthorized use. Do not access someone else’s account or attempt to bypass access controls.',
  'The Privacy Notice explains account, game, community and terms-acceptance information, optional Facebook features and how to raise a privacy request. Gamer names, public profiles, shared badges, posts and chat can be visible to other people. Never post financial, medical, school, home-address or other sensitive personal information.',
  'Other members’ behavior, external sites, device permissions and third-party sign-in services are outside our complete control. Use caution with links and invitations. No online service can guarantee perfect safety, privacy, availability or account security. This does not remove our responsibilities under applicable law.'
 ]},
 {id:'fair-play',title:'Fair play and responsible use',paragraphs:[
  'Follow each game’s rules. Do not cheat, collude to manipulate rewards or rankings, farm rewards with fake accounts, exploit bugs, automate play without authorization, tamper with game results or interfere with the service. Do not probe accounts, overload systems, scrape private information or bypass moderation.',
  'Use game-provided hints, sorting and accessibility tools freely. Report a suspected bug rather than abusing it. Verified results determine eligible rewards. We may investigate invalid activity and correct errors, duplicated rewards, corrupted records or unfair results while respecting applicable law.',
  'Take breaks and keep play balanced with sleep, school, work and other activities. Do not pressure anyone to keep playing or spend earned currency. Parents and guardians should set appropriate device, notification and play-time limits.'
 ]},
 {id:'rewards',title:'Earned currency, collections and game changes',paragraphs:[
  'CH Cash (Clubhouse Cash), Poker Gold, game points, fragments, crates, boosters and cosmetic items are virtual entertainment features. The Clubhouse currently uses earned in-game currency only; no real-money purchases, cash wagering, cash-out or monetary prizes are offered. Virtual balances and items have no real-world cash value. Do not buy or sell them outside authorized game features.',
  'Random crates and packs can contain different rewards. Published game rules and reward guides explain eligibility, contents and progression. Cosmetic ownership and mode unlocks are tied to the account, subject to these terms and the operation of the service; they are not investments or a promise that a feature will exist forever.',
  'We may improve games, correct errors, change balancing or reward schedules and retire features. Material changes will be described in the updated site information when practical. Avoid relying on virtual items as property with financial value. Changes do not remove rights that applicable law protects.'
 ]},
 {id:'responsible-play',title:'Poker Gold and responsible play',paragraphs:[
  'The Clubhouse does not encourage gambling. Poker is a play-only card simulation for entertainment. No real money is used or wagered. Poker Gold is a fictional currency used only inside the Poker game; it cannot be used in other Clubhouse games, exchanged for CH Cash or real money, redeemed, withdrawn or sold.',
  'We take responsibility for setting clear play-only rules, maintaining family-oriented standards, and directing players toward support. This responsible-play commitment does not promise treatment or a cure. Your legal rights and the operator’s responsibilities under applicable law remain in place.',
  'If simulated betting, card games or reward loops trigger gambling urges or interfere with your life, stop playing, take a break and seek qualified support. Do not chase losses or use the Clubhouse to practice for real-money gambling. Friends and family can seek support too.',
  'In the United States, call or text the National Problem Gambling Helpline at 1-800-MY-RESET (1-800-697-3738). Support and referrals are available around the clock. No payment or insurance is required; standard phone or data charges may apply. The helpline is independent of the Clubhouse and is not an emergency service. Outside the U.S., contact an appropriate local gambling-support service.'
 ]},
 {id:'content',title:'Your content and the Clubhouse’s work',paragraphs:[
  'Only upload or post content you have the right to share. You keep rights you own in your original content. You grant the Clubhouse a non-exclusive permission to host, display, format and moderate that content as needed to provide and protect the service. This is not a transfer of your ownership.',
  'Do not upload unlawful material, another person’s private content, copyrighted material without permission, or material that violates these safety rules. Removing content may not immediately remove lawful moderation evidence or backup copies. The operator may retain information where reasonably necessary for safety, fraud prevention, legal obligations or resolving disputes, subject to applicable law.',
  'Clubhouse branding, code, game interfaces and supplied artwork belong to their respective owners or are used with permission. You may play and use normal sharing features. Do not claim another creator’s work as your own or copy and redistribute it without the permission required by law.'
 ]},
 {id:'service',title:'Service limitations and your rights',paragraphs:[
  'The service can experience bugs, outages, data errors or interruptions. We aim to keep it useful and safe, but cannot promise uninterrupted play, particular results or complete prevention of misconduct. To the extent permitted by law, the service is provided as available without additional implied guarantees.',
  'Nothing in these terms excludes liability or limits remedies where doing so would be unlawful, including applicable consumer protections, privacy rights or responsibility that cannot be excluded. These terms do not require private arbitration, waive class-action rights or remove access to courts or regulators. Applicable law determines available remedies.'
 ]},
 {id:'changes',title:'Changes, leaving and contacting moderation',paragraphs:[
  'The effective date and version appear at the top of this page. Material changes require a fresh viewing acknowledgement and agreement before member features resume. We keep acceptance history so the applicable version can be identified; later terms do not silently replace what you previously accepted.',
  'You can stop using the service or sign out at any time. For an account, content, safety or privacy request, use Contact support with your verified Clubhouse account email, or use the private Report control on the relevant player card, post or chat message and explain the request. An eligible parent or guardian can report on behalf of a younger player. Moderation is handled for Cayea Digital’s Game Clubhouse; do not publish private details in the public lounge.',
  'Existing game progress and purchases are not reset simply because you review these terms. Account restrictions, content removal and lawful record retention are handled under the safety rules, the Privacy Notice and applicable law. If you do not accept an updated version, you can still access the public legal and safety pages or sign out.'
 ]},
] as const;
export function validateAgreement(input:{version?:unknown;agree?:unknown;ageBand?:unknown;parentPermission?:unknown}){
 if(input.version!==TERMS_VERSION)throw new Error('The terms changed. Open the current version before continuing.');
 if(input.agree!==true)throw new Error('You must actively agree to the Terms of Use.');
 if(input.ageBand!=='teen'&&input.ageBand!=='adult')throw new Error('Membership is available only to eligible people aged 13 or older.');
 if(input.ageBand==='teen'&&input.parentPermission!==true)throw new Error('Ages 13–17 require a parent or legal guardian’s permission.');
 return {ageBand:input.ageBand as MemberAgeBand,parentPermission:input.ageBand==='teen'};
}
