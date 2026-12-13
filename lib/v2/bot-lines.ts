/**
 * BOT's personality: short, prewritten, context-triggered lines. Rendered in
 * the frontend — never an AI call. Playful, curious, occasionally cheeky,
 * always professional. One or two short sentences maximum.
 */
export const BOT_LINES = {
  welcome: ["Another boring rectangle? Not on my watch.", "Inspiration can come from anywhere."],
  remixReady: ["Let's make something nobody expected.", "Pick a direction. Then let's mess with it."],
  transformed: ["Look what we just changed.", "Same building? Not any more."],
  wildcard: ["Ooh, a wildcard. Let's see…", "Shuffling the far corners of my brain…"],
  setupSite: ["Every great building starts somewhere."],
  setupPeople: ["Who are we building for?"],
  setupVision: ["What will make this building unforgettable?"],
  sparkLoading: ["Raiding every domain I can think of…", "Rummaging through opera houses and octopuses…"],
  weirdPick: ["That's weird. I like it.", "Now we're getting somewhere strange.", "Bold. Very bold."],
  ownIdea: ["Ooh, a human original. Into the Blender it goes.", "Your idea, your fingerprints. Noted."],
  blenderEmpty: ["Drop a few ingredients in. Two is a party, three is a blend."],
  blenderReady: ["Good mix. Shall we see what it makes?"],
  shuffle: ["Fresh deck coming up."],
  blendAdd: ["Plop. In it goes.", "Good ingredient. Keep going.", "Ooh, that'll do something."],
  blendTwo: ["Two ideas walk into a building…", "Now we're mixing."],
  blendMany: ["That's a proper blend.", "Bold mix. I'm into it.", "This could get interesting."],
  blendRemove: ["Out it pops.", "Fair. Not every idea makes the cut."],
  wildDraw: ["From the far side of my brain…", "Didn't see that one coming, did you?", "Wildcard! Trust the weird."],
  conceptsLoading: ["Two ideas walk into a building…", "Mixing principles, not just pictures…"],
  conceptsReady: ["Three different logics. Pick, combine or overrule me."],
  powerFuse: ["Two ideas walk into a building…"],
  powerBreak: ["Nice building. But would anyone remember it?"],
  powerWild: ["Hold onto your hard hat."],
  powerBorrow: ["Let's steal a working principle. Legally."],
  powerTwist: ["Your twist beats my algorithm."],
  developLoading: ["Scaling it up — from a balcony to the skyline…"],
  developed: ["Now it shapes the whole building, not just the façade."],
  scaleEdited: ["Your call. Updated without bothering the AI."],
  evaluateLoading: ["Brilliant idea. Let's make sure gravity agrees.", "Checking it against reality and precedent…"],
  evaluated: ["Brilliant or bonkers? A bit of both, in a good way."],
  refineLoading: ["Tightening the bolts, keeping the magic…"],
  keep: ["Confident. I respect that."],
  restore: ["Rewinding the tape — nothing regenerated."],
  confirm: ["Hard hats on!"],
  reveal: ["Look what we built together."],
  error: ["Something wobbled on my end. Nothing was lost — try again."],
} as const;

export type BotMoment = keyof typeof BOT_LINES;

export function botLine(moment: BotMoment, seed = 0): string {
  const lines = BOT_LINES[moment];
  return lines[Math.abs(seed) % lines.length];
}
