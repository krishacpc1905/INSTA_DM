/**
 * Configurable message pools.
 *
 * Every public reply and DM is chosen at random from these pools so the account
 * doesn't send identical, spammy-looking messages. Edit the arrays freely — keep
 * at least one entry in each.
 */

/** Public replies posted under the triggering comment. */
export const COMMENT_REPLY_POOL: readonly string[] = [
  "📩 Check your DMs!",
  "🚀 Just sent you a message.",
  "🙌 It's waiting in your inbox.",
  "💌 Slid into your DMs — go take a look!",
];

/**
 * Opening line of the delivery DM (greeting; the link follows). Used only when
 * a resource has no custom `message` set. Softly asks people to follow.
 */
export const INITIAL_DM_POOL: readonly string[] = [
  "Hey! 👋 Thanks for reaching out. I share these with people following the page — if you haven't yet, a quick follow means a lot 🙌 Here you go:",
  "Hi there! ✨ Happy to send this over. I keep these for the community following along — hit follow if you're not yet! Here it is:",
  "Hey! 🙌 Glad you asked. If you're finding these useful, a follow helps me keep making them 💛 Here you go:",
  "Thanks for commenting! 👋 I mostly share these with folks following the page — hope you'll join us. Here you go:",
];

/** Delivers the resource. Use {title} and {url} placeholders. */
export const RESOURCE_DELIVERY_POOL: readonly string[] = [
  "Here's {title}: {url}",
  "{title} is ready for you: {url}",
  "Grab {title} here: {url}. Hope it helps!",
  "You can access {title} here: {url}",
  "Enjoy {title} 👉 {url}",
];

/**
 * Public reply used when a DM to the commenter did not go through. We can't
 * always tell why, so the wording must not blame their settings. Nudges them to
 * DM us so they aren't lost.
 * Use the {keyword} placeholder.
 */
export const CANNOT_DM_REPLY_POOL: readonly string[] = [
  "I couldn't get a DM through to you 😅 Just follow & DM me “{keyword}” and I'll send it right away!",
  "My message didn't go through 😅 Follow & send me a DM with “{keyword}” and it's yours!",
  "That DM didn't send 🙈 Follow & message me “{keyword}” and I'll share it instantly 🙌",
  "Couldn't reach your inbox 😅 Just follow & DM me “{keyword}” and I'll send it over!",
];

export function renderCannotDmReply(keyword: string): string {
  return pickRandom(CANNOT_DM_REPLY_POOL).replaceAll("{keyword}", keyword);
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * True when a comment is one of our own public replies. Instagram sends those
 * back as webhook events, and the "DM me {keyword}" ones contain the keyword, so
 * without this the bot could answer itself forever.
 */
export function isBotReply(text: string): boolean {
  const trimmed = text.trim();
  return [...COMMENT_REPLY_POOL, ...CANNOT_DM_REPLY_POOL].some((template) => {
    const pattern = template.trim().split("{keyword}").map(escapeRegExp).join(".+");
    return new RegExp(`^${pattern}$`, "su").test(trimmed);
  });
}

/** Sent (at most once per window) when a user re-requests a resource too soon. */
export const DUPLICATE_NOTICE_POOL: readonly string[] = [
  "You've already received this resource 😊",
  "This is already in your inbox — scroll up a little! 🙌",
  "Just sent this to you recently 😊 check your DMs above.",
  "You're all set — this one's already on its way to you! ✨",
];

/** Pick a random element from a non-empty pool. */
export function pickRandom<T>(items: readonly T[]): T {
  return items[Math.floor(Math.random() * items.length)];
}

export function randomCommentReply(): string {
  return pickRandom(COMMENT_REPLY_POOL);
}

export function randomInitialDm(): string {
  return pickRandom(INITIAL_DM_POOL);
}

export function randomDuplicateNotice(): string {
  return pickRandom(DUPLICATE_NOTICE_POOL);
}

/** Pick a random delivery template and fill in the resource title and URL. */
export function renderResourceDelivery(title: string, url: string): string {
  return pickRandom(RESOURCE_DELIVERY_POOL)
    .replaceAll("{title}", title)
    .replaceAll("{url}", url);
}
