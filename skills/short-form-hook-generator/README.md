# Short-Form Hook Generator & Test Plan — Claude Skill

A Claude skill that turns any short-form video idea into 6–8 scroll-stopping hook options
(spoken line, on-screen text, opening frame) plus a simple A/B test plan and decision rule.

## What's inside

- `SKILL.md` — the skill definition (instructions + worked examples). Works with Claude Code,
  Claude.ai Projects, or any Claude setup that supports Skills / project instructions.

## How to use

1. **Claude Code / Agent Skills:** copy the `short-form-hook-generator` folder (containing
   `SKILL.md`) into your skills directory, for example `~/.claude/skills/short-form-hook-generator/`.
2. **Claude.ai Project:** open the Project → Project instructions → paste the contents of
   `SKILL.md`, or attach `SKILL.md` to the project knowledge.
3. **Any chat:** paste `SKILL.md` into the conversation, then describe your video idea
   (topic, payoff, audience, goal, platform).

Example prompt:

> Use the Short-Form Hook Generator on this idea: "10-minute high-protein breakfast" —
> audience: busy office workers, goal: saves, platform: YouTube Shorts.

## What you get back

- A one-line video promise
- A table of 6–8 hook options in different styles and angles
- A test plan (which hooks to test, what to keep constant, metrics, decision rule)
- An empty tracking log ready to fill in

Works for any niche: food, travel, fitness, gaming, education, beauty, tech, finance, comedy,
reviews, vlogs, storytelling.

License: personal and commercial use. Do not resell or redistribute the skill itself.
