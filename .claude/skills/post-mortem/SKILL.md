---
name: post-mortem
description: Write a post-mortem for one Instagram reel (breakout, flop or new best) with wins and losses at the same depth, from numbers the user pastes (insights screenshots) and the video's spec in video-kit. Use when the user asks why a reel did well or badly, or wants a reel broken down after posting.
---

# Post-mortem

Adapted for wattIF from AttentionOS (MIT, see LICENSE and `.claude/skills/INSTAGRAM-SKILLS-NOTICE.md`). The original read
the numbers through AttentionOS tools; here they come from the user, and the plan and script come from the video's spec.

Every breakout (2x or more the account's normal), every flop (under 0.6x, or a skip rate of 70% or more) and every new best
gets a post-mortem. Wins get the same scrutiny as losses: a win you can't explain can't be repeated.

## Gather

1. **Numbers from the user** (Instagram insights, screenshots are fine): views, reach and the non-follower share, likes,
   comments, sends (shares), saves, follows, average watch time, skip rate or 3-second hold, the retention graph if they
   have it, and views after 1 hour and after 24 hours if known. Ask for all missing ones in one message and accept what
   they have.
2. **The account's normal:** views of the last 10 or so reels (a screenshot of the profile grid is enough). `x` = this
   reel's views / their median. Without them, say that `x` is not measured.
3. **The plan and the script:** find the video's spec in `video-kit/series/` (match the hook or topic). Read the hook line,
   its `variants` (trial reels), the `say` lines, the length (in `video-kit/work/kits/<title>/work/timeline.json` if it
   exists), the format (`tips/`, `study/`, what-if) and the CTA. Note which variant was posted if the user says so.
4. Read the section "Lekce z výsledků" in `video-kit/SABLONA.md` if it exists, so you don't restate a rule that is already there.

## Write

Answer in Czech and briefly (the author reads on a tablet), in exactly these sections:

```
## Co se stalo
The numbers in one paragraph: x, views, sends per reach, follows per 1k views, skip rate or 3-second hold if known,
and how fast it moved (1 h vs 24 h). Then the first 3 seconds: the opening frame, the on-screen text and the first
spoken line (from the spec), with timestamps where you have them.

## Proč si myslíme, že se to stalo
2–4 specific reasons tied to choices in the spec (the hook's first line, the format, the topic, the length, the CTA,
the posting time). Mark each as "pravděpodobně" or "možná". One reel is a data point, not proof.

## Co zopakovat
Concrete choices to reuse in the next spec.

## Co změnit
Concrete choices to drop or test differently. For a win, what would make the next one better. For a miss, also say where it
slipped through (topic, script, edit, posting) and the next action (for example: repost as a trial reel with another hook
from `variants`, or rewrite the hook against the last winner's opening).
```

Then propose 1–3 short lessons in plain language ("Číslo dej do první věty"). Add them to the section "Lekce z výsledků" in
`video-kit/SABLONA.md` only after the user approves them.

## Rules

- Only numbers the user gave you. If something wasn't measured, say "neměřeno".
- With fewer than 5 reels behind a pattern, it is a hunch, not a finding: say so.
- Never blame the audience or the algorithm. Explain what we can control.
- Judge the opening against the account's recent winners, not gut feel: compare its first 3 seconds with the best reel's.
- Rank causes from most to least likely.
