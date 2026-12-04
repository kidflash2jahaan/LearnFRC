# Pit Lane: the LearnFRC design system

This is the guide for everyone converting a page. It replaces `docs/NOTEBOOK-SYSTEM.md` (the graph paper, tape and hand-drawn look is gone). The visual source of truth is the approved mockup in `.claude-scratch/redesign/mockups/pit-lane/` (`home.html`, `lesson.html`, `notes.md`, `shots/`). When this doc and the mockup disagree on a look, the mockup wins; when they disagree on a rule (no em dashes, 44px targets, keep functionality), this doc wins.

Everything lives in three places:

- `src/app/globals.css`: tokens, base styles, every primitive class, the shared chrome, and the compat layer for the old `nb-*` classes.
- `src/components/ui/*`: React components for the primitives that need markup or behaviour.
- `src/components/motion/primitives.tsx`: the hero entrance (`EnterTitle`) and the inert compat exports.

## 0. The five rules that matter most

1. **Functionality stays exactly the same.** You change markup structure, classNames, styling and UI copy. Never data fetching, server actions, form `name`/`id`, routes, link targets, redirects, auth gates, search params, analytics, JSON-LD, metadata exports, cookies, quiz/XP logic, or anything a test reads.
2. **One accent.** Green (`--go`) means "on", "start here", "selected", "correct", "saved". It is a fill with ink text on it, or the LED. Green text on light is `--go-ink`. Nothing else gets a colour. Red (`--stop`) is only for wrong answers, errors and destructive actions.
3. **One idea per section, lots of air.** Fewer elements. If a section has a heading, a lead, three cards, a tag row, a pen note and two buttons, cut it to a heading, one block of content and one action.
4. **Equal edges.** Every block sits on `.wrap` (1280px max, 80/48/24px gutters) and the 12-column grid. Nothing pokes out on one side. No sideways scroll at 1440, 1024, 768 or 390.
5. **No em dashes or en dashes in any UI text you write or touch.** Use a comma, a colon or a full stop.

## 1. Tokens

All tokens are CSS custom properties on `:root`, mapped into Tailwind v4 so you can write `bg-ground text-muted border-line bg-go` and so on.

### Colour

| Token | Hex | Tailwind | Job |
|---|---|---|---|
| `--ground` | #F3F6F4 | `bg-ground` | page background |
| `--surface` | #FFFFFF | `bg-surface` | cards, tiles, frames, inputs, quiz options |
| `--sunk` | #E8EDEA | `bg-sunk` | wells, segmented track, stepper hover, chip fill, skeletons |
| `--line` | #D6DED9 | `border-line` | 1px borders at rest |
| `--line-strong` | #AAB8B0 | `border-line-strong` | borders on hover, dashed empty states |
| `--ink` | #14201A | `text-ink`, `bg-ink` | text, ink buttons, the footer |
| `--muted` | #48544E | `text-muted` | secondary text (7.3:1 on the ground, 7.9:1 on white) |
| `--go` | #34C470 | `bg-go` | THE accent: main buttons (ink text, 7.4:1), LEDs, the FRC box |
| `--go-step` | #2DAE62 | `bg-go-step` | `--go` on hover |
| `--go-ink` | #137A40 | `text-go-ink` | green text and links on light (5.0:1) |
| `--go-soft` | #DDF3E5 | `bg-go-soft` | correct-answer fill, LED halo, text selection |
| `--stop` | #B4402F | `text-stop` | wrong answers, errors, destructive. A state, never decoration |
| `--stop-soft` | #F8E6E2 | `bg-stop-soft` | wrong-answer fill |
| `--night` | #14201A | `bg-night` | dark bands and the footer |
| `--night-2` | #1E2C25 | `bg-night-2` | a raised surface on a dark band |
| `--night-line` | #33443B | `border-night-line` | borders on a dark band |
| `--night-muted` | #A9B8B0 | `text-night-muted` | secondary text on night (8:1) |

Role tokens that dark bands re-point, so primitives adapt by themselves: `--text` (body text), `--link`, `--focus`, `--stop-text`. Inside `.band-night`, `--surface`, `--sunk`, `--line` and `--muted` also flip to their night values. Write `text-[var(--text)]` rather than `text-ink` when a component might sit on a band.

No violet. No gradients. No glass or blur. No graph-paper grid.

### Type

Two faces, loaded in `src/app/layout.tsx` with `next/font` (variable, wght 300 to 800):

- **Funnel Display** (`font-display`, `var(--f-display)`): headings at 500, figures at 500, the wordmark at 700 and nowhere else at 700 (the wordmark is drawn from the 700 outlines, see Shared chrome).
- **Funnel Sans** (`font-sans`, the default, `var(--f-text)`): body 400, labels and buttons 500, bold in prose 600.
- Code uses the system mono stack (`font-code`, `var(--f-code)`). `<code>`, `<pre>` and `<kbd>` get it by default.

There is no monospace face for labels or numbers. Figures are Funnel Display with `tabular-nums` (`.num`).

| Step | Token | Size | Class |
|---|---|---|---|
| h1 | `--t-h1` | clamp(40px, 4.6vw, 66px); 34 to 40px under 640 | `.h1` or a bare `<h1>` |
| h2 | `--t-h2` | clamp(30px, 3.4vw, 48px) | `.h2` |
| h3 | `--t-h3` | clamp(21px, 1.7vw, 24px) | `.h3` |
| h4 | `--t-h4` | 18px | `.h4` |
| lead | `--t-lead` | clamp(18px, 1.4vw, 20px), muted, 52ch | `.lead` |
| body | `--t-body` | 16px / 1.6 | default |
| small | `--t-small` | 14px, muted | `.small` |
| label | `--t-label` | 13px 500, muted | `.label` |
| prose | `--t-prose` | 18px / 1.7 on 66ch (17px on phones) | `.prose` |

Headings track tighter as they grow (-0.03em on h1, never past -0.04em) and use `text-wrap: balance`. Bare `h1` to `h4` elements already get the display face and the scale, so a page that only writes `<h2>` still looks right.

### Shape, elevation, spacing

| Token | Value | Use |
|---|---|---|
| `--r-s` | 10px | small controls, avatars' frames, menu rows (`rounded-s`) |
| `--r-m` | 14px | buttons, inputs, quiz options, wells (`rounded-m`) |
| `--r-l` | 22px | tiles, cards, frames, stills (`rounded-l`) |
| `--shadow-lift` | 0 10px 24px rgba(20,32,26,.07) | ONLY a hovered linked card (`shadow-hover`) |
| `--shadow-float` | 0 24px 60px rgba(20,32,26,.18) | ONLY floating overlays: palette, menus, toasts (`shadow-overlay`) |
| `--gut` | 80 / 48 / 24px | side gutter at 1024+ / 640 to 1023 / under 640 |
| `--col-gap` | 24px (16px on phones) | the 12-column gap |
| `--nav` | 72px | header height. Sticky offsets: `top-[calc(var(--nav)+24px)]` |
| `--padt` / `--padb` | 120 / 96px (96 / 64 on phones) | section padding |
| `--card-pad` | clamp(20px, 2.2vw, 28px) | inside a card |
| `--tap` | 44px | the touch floor, no exceptions |

Elevation is a 1px border. A resting card never has a shadow.

### Motion

| Token | Value | Use |
|---|---|---|
| `--ease` | cubic-bezier(.2,.8,.2,1) | hover, press, colour |
| `--ease-enter` | cubic-bezier(.22,1,.36,1) | things arriving |
| `--spring` | cubic-bezier(.34,1.56,.64,1) | SMALL parts only: LEDs, ticks, tab indicators, the FRC box |
| `--m-in` / `--m-out` / `--m-press` | 150 / 120 / 90ms | hover in / hover out / :active |
| `--m-spring` | 320ms | LED and indicator springs |

Tailwind: `ease-pit`, `ease-arrive`, `ease-spring`, `duration-[var(--m-out)]`.

## 2. Primitives

Every primitive is a class in `globals.css` (in `@layer components`, so a Tailwind utility on the same element wins) and, where it needs markup or behaviour, a component in `src/components/ui/`.

### Layout

```tsx
<section className="section">            {/* one idea; .section--screen for min-height 100svh, .section--tight under a page header */}
  <div className="wrap">                  {/* the content edge */}
    <div className="sechead">             {/* h2 on columns 1-7, lead on 8-12, bottom-aligned; stacks under 1024 */}
      <h2 className="h2">11 departments, one for every job on a team</h2>
      <p className="lead">Each one is split into modules of short lessons.</p>
    </div>
    ...
  </div>
</section>
```

- `.wrap`: `width: min(100% - 2 * var(--gut), 1280px)`, centred. One per band.
- `.g12`: a 12-column grid inside a wrap. Place children with `col-span-7`, `col-start-8 col-span-5`, `max-lg:col-span-12`.
- `.herohead` with `.herohead__title` (the h1, columns 1 to 7) and `.herohead__body` (the lead and actions, columns 8 to 12), bottom-aligned: the type-led hero (section 3). Stacks under 1024.
- `.split` with `.split__text` (columns 1 to 6) and `.split__ui` (columns 8 to 12). `.split--wide` makes it 1 to 5 and 7 to 12. Text left, UI right, never mirrored. Stacks under 1024 with 40px between.
- `.page`: the top and bottom padding of an ordinary page under the sticky header.
- `.measure`: a 66ch line length.

### Type

`.h1` `.h2` `.h3` `.h4` `.lead` `.small` `.label` `.num` (`.num--xl` 36 to 46px, `.num--l` 30px). A stat is a `.num` over a `.label`:

```tsx
<p className="num num--xl">0<span className="text-[18px] text-muted"> of 11</span></p>
<p className="label mt-2.5">Certificates</p>
```

No eyebrow labels above headings, ever. No 01 / 02 / 03.

### Buttons

`.btn` plus one variant. Default 52px, `.btn--sm` 44px, `.btn--lg` 56px, `.btn--full` 100% wide, `.btn--icon` a 44px square.

| Class | Use |
|---|---|
| `.btn--go` | the ONE main action on a screen (green, ink text) |
| `.btn--ink` | a strong second action, or the main action inside a card or frame |
| `.btn--line` | the secondary action |
| `.btn--ghost` | a quiet action in a toolbar or card footer |
| `.btn--night` | the secondary action on a dark band |
| `.btn--danger` | delete, leave, remove |
| `.btn--apple` | Sign in with Apple only: Apple's black button and system face |

Buttons step up 1px on hover, press to `translateY(1px) scale(.985)` on click, and an `<Arrow />` inside nudges 3px. Disabled: sunk fill, muted text, no motion.

```tsx
import Link from "next/link";
import { Arrow } from "@/components/ui/icons";
import { Button } from "@/components/ui/button";

<Link className="btn btn--go" href="/paths/new-member-onboarding">Start the beginner path<Arrow /></Link>
<Link className="btn btn--line" href="/for-teams">Share it with your team</Link>
<Button variant="ink" size="sm" type="submit" disabled={pending}>Save</Button>
```

`<Button variant>` takes `go | ink | line | ghost | night | danger` and `size="sm | md | lg"`, `full`, `asChild`. Old variant names (`brand`, `outline`, `destructive`...) still resolve.

### Links

- `.link`: a link inside running text. Green-ink, a faint hairline at rest, a full line draws left to right on hover. `.link--ink` for an ink link. On a dark band it turns `--go` by itself.
- `.tlink`: a standalone text action, 44px tall. Words in a `<span>` (the line draws under it), then an optional `<Arrow />`. `.tlink--go`, `.tlink--muted`.
- `.uline`: the same drawn underline on any span, triggered by its own hover or the hover or focus of any link or button it sits inside (a title nested in a row's text column still draws).

```tsx
<p>Mistakes get fixed in public, in the <Link className="link" href="/corrections">corrections log</Link>.</p>
<Link className="tlink" href="/paths"><span>See all 5 paths</span><Arrow /></Link>
```

### Cards, tiles, frames, wells

- `.card`: a static box. White, 1px line, 22px radius, `--card-pad` inside. `.card--flush` for no padding (a table, a strip to the edge). `<Card>` from `ui/card` renders `card card--flush` with padded parts (`CardHeader`, `CardContent`, `CardFooter`).
- `.tile`: a whole-card link. Lifts 2px on hover, border firms up, the soft shadow, its `.m-arrow` nudges. `.tile--ink` for the one dark tile in a grid (the "394, browse all the lessons" tile).
- `.lift`: the same hover on any other linked element.
- `.frame` with `.frame__bar` (52px top bar), `.frame__body` (28px, 18 on phones), `.frame__foot` (56px): a window of real product UI. A real `<h2>`/`<h3>` inside `.frame__bar` is reset to the bar's 13px text, so you can keep the heading for screen readers with no utilities.
- `.well`: a recessed note (sunk, 14px radius): an explanation, an aside, a success message.

Never nest a card in a card. Two boxes deep at most (a frame holding wells is fine).

```tsx
<Link className="tile min-h-[150px]" href="/guides/safety">
  <SafetyPictogram />
  <Arrow className="absolute right-5 top-[22px]" />
  <span className="mt-auto pt-2.5 text-[17px] font-medium">Safety</span>
  <span className="small">28 lessons</span>
</Link>
```

### The LED

The robot-enabled light, 12px (`size="sm"` is 8px). It marks the current lesson, the selected answer, step one of a path, a done takeaway, "saved". It lights when it has `on`, or when its parent is `.is-on`, `[aria-current]`, `[aria-pressed="true"]`, `[aria-selected="true"]` or `[aria-checked="true"]`, with a light spring. `pulse` only for live states. `tone="stop"` for a failed state (a stop LED that pulses rings red, not green).

```tsx
import { Led } from "@/components/ui/led";
<li><Led on /><span>Learn how FRC works</span></li>
<button className="chip" aria-pressed={on}><Led />Safety</button>   {/* lights itself */}
```

### Chips

`.chip` (28px pill on sunk), `.chip--line`, `.chip--go` (done/earned, pale green with ink text, put a small LED first), `.chip--stop`, `.chip--ink`. A chip that is a `<button>` or `<a>` becomes a 44px filter chip; its selected state (`aria-pressed="true"`, `aria-current`, `.is-on`) is an ink edge plus the LED. `<Badge variant="go">` renders a chip.

### Forms

```tsx
import { Field } from "@/components/ui/field";

<Field id="team-number" label="Team number" hint="Four digits, like 5835" error={state?.error}>
  {(aria) => <input id="team-number" name="team_number" className="input" inputMode="numeric" {...aria} />}
</Field>
```

- `.field`: the stack (6px gap), packed to the top, so two fields side by side stay level when only one has a hint. `.field-label`: 14px 500, above the control, always visible. `.hint`: 14px muted. `.error`: 14px 500 in `--stop-text`, under its own field, with `role="alert"` and `aria-invalid` on the control.
- `.input`: inputs, textareas and selects. 48px, 14px radius, 1px line; green border plus a soft green halo on focus; red border with `aria-invalid="true"`. `.select` (or `select.input`) adds the chevron. Components: `Input`, `Textarea`, `Select`.
- `.check` inside a `.choice` row (44px): a custom checkbox or radio that fills green with an ink tick. `<Choice name="opt_in" defaultChecked>Email me new lessons</Choice>`.
- `.switch` (`role="switch"`, `aria-checked`) inside `.switch-row`: the knob slides and the track turns green. Say On/Off in words beside it.
- `<Stepper>` (`ui/stepper`): a number with minus and plus, the buttons squash on press.
- Keep every existing `name`, `id`, `action` and hidden input exactly. A placeholder is never a label.

### Segmented control and tabs

`<Segmented>` (`ui/segmented`): a sunk track with a white pill that springs to the selected segment. `mode="tabs"` (a tablist; you render the panels with `role="tabpanel"` and `aria-labelledby={`${id}-${value}`}`) or `mode="radio"` (a filter). Arrow keys, Home and End move it.

```tsx
<Segmented id="lb" label="Leaderboard" value={tab} onChange={setTab}
  options={[{ value: "week", label: "This week", controls: "lb-week" },
            { value: "all", label: "All time", controls: "lb-all" },
            { value: "teams", label: "Teams", controls: "lb-teams" }]} />
```

`.tabs`: page-level tabs as a row of links or buttons; the current one (`aria-current` or `aria-selected="true"`) gets a 2px green bar that springs in. URL-driven tabs stay links with their existing `href`s.

### Progress

- `.meter` + `.meter__bar` (`<Progress value label>` from `ui/progress`): an 8px sunk track, green fill. Always print the figure beside it.
- `<ProgressRing value max label>`: a ring that fills green and draws a check when full.
- `.pips` (set `--pips` to the column count) with `<i>` children, `.is-on` filled: a certificate's lessons.
- `.qpips`: the quiz's question pips (`.is-now`, `.is-right`, `.is-wrong`).
- `.lane`: the steps of a path, an LED per step on a connecting line. First step `.is-on`.

### Lists, rows and tables

```tsx
<ul className="rows">
  <li><Link href="/tools/frc-gear-ratio-calculator"><span>Gear Ratio</span><Arrow /></Link></li>
</ul>
```

`.rows`: full-width link rows, 56px, 1px rules, the title's underline draws and the arrow nudges. Put secondary info in `.row-meta`. A row may start with a `<Led />` (the underline goes on the first span that isn't the LED's). `<ArrowBack />` and `<ArrowOut />` keep their own direction inside rows and tiles.

`.disclosure`: the `<summary>` row of a `<details>`: a 52px flex row, marker hidden, a `<Caret />` last inside it that turns over while open. Size it with utilities (`min-h-14 px-[var(--card-pad)]`).

`.table` inside `.scroll-x` (the only sideways scroller allowed): 13px muted head over a stronger rule, 1px row rules, tabular figures, a faint hover. Inside a `.card--flush` add `.table--boxed` for side padding. Right-align number columns with `.num-col`. A `<th scope="row">` in `tbody` reads as the row's name (15px, ink, wraps), not as a column head.

### Empty states and loading

```tsx
<EmptyState title="No bookmarks yet" action={<Link className="btn btn--line btn--sm" href="/guides">Browse the lessons</Link>}>
  Bookmark a lesson from its page and it shows up here.
</EmptyState>
```

A dashed `--line-strong` edge, an LED that is off, what is empty, how to fill it, one action. Never invent rows, users or numbers to fill a list. `<Skeleton className="h-6 w-40" />` (`.skel`): a flat sunk block that pulses gently and holds still under reduced motion; size it like the real content.

### Quiz

Shared by the homepage and the lesson: `.q` (add `.is-done` once answered), `.q__text`, `.q__opts`, `.opt` with `.opt__key` (A to D) and `<OptMark />` (the tick and cross), `.opt.is-right` / `.opt.is-wrong`, `.q__why` (the explanation, rises in with `.is-in`). Keep the quiz logic, actions and XP code exactly as they are; only the classes change. See `lesson.html` in the mockup for the full markup.

### Prose (lesson and article bodies)

`.prose` (the old `.nb-prose` is the same rules): 18px/1.7 on 66ch, h2 30px display with 56px above, h3 21px, paragraphs 1.05em apart, green dot bullets, numbered lists in small sunk squares, `strong` at 600, links drawn like `.link`, blockquotes as a sunk well, tables and code styled. The markdown renderer (`components/markdown.tsx`) already wraps its output in it.

### Dark band and photos

- `.band-night`: the ink ground. Inside it every primitive switches itself to its night colours: `.btn--go` stays green, `.btn--line` becomes a night surface, `.link` turns green, inputs go dark, LEDs keep their halo, focus rings turn `--go`. Use `.btn--night` for a secondary button.
- `<PhotoBand>` (`ui/photo-band`): the page's one dark band. With no `name` (or `name={null}`, the default) it is plain ink with the words on columns 1 to 7, which is what every band on the site uses today. A plain band always gets an `aside`: its second block (the lead and buttons, a form, or the figures) on columns 8 to 12, bottom-aligned like `.sechead`, so the right half is never empty ink. The heading (and a lead, when the aside holds figures or a form) stays in `children`. At 1024+ a plain band joined to the footer keeps only 32 to 48px of ink under its words, because the footer's own 80px top padding is the rest of the gap. Given a still it draws it full bleed (the Night Shift look): at 1024+ the words sit on columns 8 to 12 (`side="left"` for 1 to 5) over the photo's quiet side with a flat ink tint (never a gradient); below 1024 the photo stacks on top and the words sit on ink. Only give it a still that passes the rule in section 5. One per page at most.

```tsx
import { PhotoBand } from "@/components/ui/photo-band";

{/* plain ink: the heading left, the rest on the right */}
<PhotoBand
  labelledBy="tools-cta-h"
  flushFoot
  aside={<>
    <p className="lead">394 lessons across all 11 departments.</p>
    <div className="mt-9 flex flex-wrap gap-3"><Link className="btn btn--go" href="/signup">Create a free account<Arrow /></Link></div>
  </>}
>
  <h2 className="h2" id="tools-cta-h">Every tool here is free, and so are the lessons</h2>
</PhotoBand>

{/* with a still */}
<PhotoBand name="fieldWide" labelledBy="close-h" flushFoot>
  <h2 className="h2" id="close-h">Started by a student on FRC team 5835</h2>
  <p className="lead mt-5">Jahaan couldn&rsquo;t find every job on an FRC team explained in one place, so he started writing it down.</p>
  <div className="mt-9 flex flex-wrap gap-3">
    <Link className="btn btn--go" href="/paths/new-member-onboarding">Start the beginner path<Arrow /></Link>
    <a className="btn btn--night" href="https://youtu.be/Si9IBfL8tNQ">Watch the 2-minute trailer<PlayIcon /></a>
  </div>
</PhotoBand>
```

- `<Still>` (`ui/still`): a framed still in a rounded frame at a ratio. With `href` the whole frame links and the photo zooms 1.03 inside it; `play` adds the green play badge (only when it really plays a video). `preload` only on the one image above the fold. There is no crop zoom: a still that needs one to hide burned-in words doesn't go on the site. Stills and photo bands are hidden when a page is printed.

```tsx
<Still name="robotMechanism" ratio="4 / 3" sizes="(min-width: 1024px) 40vw, 100vw" />
<Still name="fieldWide" href="https://youtu.be/Si9IBfL8tNQ" play label="Watch the 2-minute trailer on YouTube" />
```

`sizes` is the width the photo renders at, not the width of the frame: `cover` makes a 16:9 still wider than any frame narrower than 16 / 9. For those, multiply the frame's width by (16 / 9) divided by the ratio: a 520px frame at 4 / 3 asks for 694px (`sizes="(min-width: 1280px) 694px, (min-width: 1024px) 54vw, 134vw"`), a square one for 925px.

**Never put a caption, credit or description under an image.**

### Hero entrance

```tsx
import { EnterTitle } from "@/components/motion/primitives";

<section className="enter ...">
  <EnterTitle className="h1">Free lessons for every job on an FRC team</EnterTitle>
  <p className="lead mt-6" data-enter-item="1">394 lessons in 11 departments...</p>
  <div className="mt-10" data-enter-item="2">{/* the chooser or the buttons */}</div>
  <div data-enter-media>{/* the card or the still */}</div>
</section>
```

The h1 rises word by word out of masks (700ms, 40ms apart), then each `data-enter-item` fades up 12px in order (values 1 to 6), the `data-enter-media` settles from .98, and `data-enter-photo` on a still's wrapper settles its photo from 1.06. Pure CSS, once per page load, visible and still under reduced motion. Only a page's hero gets `.enter`.

### Icons

`ui/icons`: `Arrow`, `ArrowBack`, `ArrowOut` (offsite), `Caret`, `SearchIcon`, `MenuIcon`, `CloseIcon`, `PlayIcon`, `CheckCircle`, `MinusIcon`, `PlusIcon`, `OptMark`. One 18px grid, 1.8 stroke. Department pictograms are drawn per job in the mockup (a stroke icon with one `--go` filled part that springs on tile hover); build them as inline SVG in the page that owns them, never emoji, never a stock icon set. They are built: `DeptPictogram` in `src/components/guides/dept-visuals.tsx` (`<DeptPictogram slug="safety" />`, 52px, 44px on phones; its green part springs when a `.group` parent is hovered). The same file maps a department to its trailer still (`deptStill(slug)`): only Mechanical has one, and it is null for every other department. `lucide-react` is installed; if you use it, set `strokeWidth={1.8}` so it matches.

## 3. Layout patterns

**Hero split.** `section.enter` with a `.wrap.g12`: words on `col-span-7` (h1, one hard fact in the lead, the main control or two buttons at most), the product on `col-start-8 col-span-5` (a path card, a still that passes section 5's rule, a frame). Under 1024 both go full width, product second. Only the home page hero fills the first screen at 1440x900 with nothing from the next section peeking in. Every other hero split is only as tall as it is (no full-screen min-height), so the page's real content starts on the first screen instead of under an empty band.

**Type-led hero.** The default when there is no product and no still that clearly shows the page's subject: `.herohead`, the h1 (and a breadcrumb or back link) in `.herohead__title` on columns 1 to 7, the lead, meta and buttons in `.herohead__body` on 8 to 12, bottom-aligned like `.sechead`. Only as tall as it is (no full-screen min-height), so the page's real content starts on the first screen. No `max-w-[14ch]` style caps on the h1: it has seven columns. Never leave the right half empty, and never fill it with a picture just to balance it: rebalance the words, or put real product UI there (a frame, the figures as a card, the day-one roster). A single centred column (a form, a card, a picker) is fine too.

**Section header row.** `.sechead`: h2 left on 7 columns, lead right on 5, bottom-aligned, 40px above the content.

**Tile grid.** `ul.grid.grid-cols-4.gap-6` (`max-lg:grid-cols-3`, `max-sm:grid-cols-2 max-sm:gap-3`) of `.tile`s at a common min-height. Twelve cells fill a 4x3; if you have eleven, the twelfth is the `.tile--ink` "see everything" tile.

**List rows.** A `.rows` list beside or under its heading. Use rows, not cards, for anything scanned (calculators, sources, modules, search results, a 404's ways out).

**Split: text left, UI right.** `.split`: heading, lead, three plain facts with `<CheckCircle />` and one button on the left; a live `.frame` of the real thing (a quiz, a calculator, a dashboard) on the right.

**The dark photo band.** `<PhotoBand>`, once per page, usually the close. Add `flushFoot` when it is the last thing before the footer, so the ink footer joins it with no gap (any element with `data-flush-foot` does this).

**Forms page** (login, signup, settings, apply). `.wrap.page` with one form column (`max-w-[460px]`, centred at every width; `<AuthShell>` does this for the sign-in, sign-up and recovery pages), h1 and a one-line lead, then `.field` stacks 20px apart, the submit as `.btn--go.btn--full`, the secondary path as a `.tlink` under it. Errors under their own field. No picture beside a form.

**Reading page** (lesson, article, glossary term). Three quiet zones at 1280+: a 3-column rail (the module's lessons with LEDs, the current one `aria-current`), the 6-column reading column (`.prose`, 628px), a 2-column "On this page". One column under 1024 with the rail after the article. Order: breadcrumb, title, meta, lede, body, takeaways, quiz, save prompt (dashed), sources, suggest an edit and the corrections log, previous and next as two `.tile`s.

**Dashboard panels.** One `.frame` per idea with a `.frame__bar` title, figures as `.num` over `.label`, `.meter`s with their figure, `<Segmented>` for board switches, `<EmptyState>` for day one. Panels in a `.g12`, no more than three across. Honest zeros.

**Admin tables.** `.card.card--flush > .scroll-x > table.table.table--boxed`, a `.frame__bar`-style header row with the count and one action, filters as `button.chip`s or a `<Segmented mode="radio">`, row actions as `.btn--ghost.btn--sm`. Dense is fine here; tap targets still 44px.

## 4. Motion rules

- The hero enters once on load (above). Nothing else on a page enters.
- Linked cards lift 2px (`.tile`, `.lift`). Buttons step 1px and press on click. Underlines draw left to right. Arrows nudge 3px. A linked photo zooms 1.03 inside its frame.
- The LED, the tab indicator, the FRC box and quiz ticks use `--spring`. Cards and buttons stay on `--ease`.
- A page may have one or two "moments" a person triggers (picking a path slides it in, playing the match timeline, finishing the quiz fills the ring). Build them in the page, triggered by a click, never by scroll.
- Nothing animates because the page scrolled: no fade-in sections, no reveals, no parallax, no scroll-jacking. (The 2px green scroll readout at the top and the header's hairline are readouts, not animations.)
- Under `prefers-reduced-motion` and in Performance mode (`html[data-perf="on"]`) everything is visible and still and moments jump to their end state. This is handled globally in `globals.css`; for JS-driven moments read `useStaticMotion()` from `components/perf-mode`.

## 5. Images

The trailer stills are 3D renders from LearnFRC's own trailer (`public/images/trailer/`, 1600x900), registered in `src/components/ui/stills.ts` with alt text and a `focus` position. Use them through `<Still>` or `<PhotoBand>` (next/image, static imports, blur placeholders). Team 5835 gave permission to show its number; never show or name any other team.

**The rule, and it is strict.** A still stays only if it clearly shows the subject of that page or section AND helps the reader. A random moment of the trailer doesn't qualify. Remove, don't add:

- decorative bands and photos that fill space,
- a generic robot shot on a page about something else (accounts, dashboards, profiles, the blog index, the tools index, paths, teams, classes, login and signup, article endings, calculators),
- any still that has to be zoomed or cropped to hide words burned into it.

When in doubt, leave it out. A page with no still gets a type-led hero (section 3) and, if it needs a dark band, a plain ink `<PhotoBand>`. A lesson video's poster is the ink frame typeset as a title card (`poster={null}` plus `card={{ kicker, title }}`: "Narrated video" and the department, the lesson title in white, the play badge and label bottom-left), never a still and never an empty box.

This is every still on the site. Adding one means it passes the rule above:

| Where | Still | Why it earns its place |
|---|---|---|
| Home hero, the "I just joined a team" and "I want to code the robot" path cards | `robotOnField` | the robot on the field as the homepage hero. One card shows at a time, so it never repeats on screen |
| Home hero, the "I want to design and build it" path card | `robotMechanism` | the frame, motors and pneumatics that path teaches you to build |
| Home close, "Started by a student on FRC team 5835" | `fieldWide`, linked to the trailer with the play badge | the trailer is the point of that block |
| Mechanical department hero | `robotMechanism` | the robot's mechanisms |

Everything else has no picture: About, For teams, Classes, Paths and every path, Teams, the guides index, the other ten departments, every module, lesson video posters, the blog index and article endings, the tools index and all six calculators, the dashboard, bookmarks, profiles, the leaderboard, login, signup and every account and recovery page, contact, the 404, resources, the newsletter, admin, legal and settings.

The registry:

| Still | What it is | Notes |
|---|---|---|
| `robotOnField` | the lit 5835 robot on a dark field | the home hero only. `public/images/trailer/robot-on-field.jpg` is also the link-preview image (`src/app/_og/pit-lane.ts`) |
| `robotMechanism` | dark close-up of frame, motors, tubing | the home build card and Mechanical |
| `fieldWide` | a wide dark field, the robot small at the left | only as the home close's trailer link. Motion-blurred, so never zoom into the robot |
| `robotWithPhone` | a phone with an article, leaning on the robot | don't use: a phone on a robot shows no page's subject. It stays registered only while a page still references it |

`quiz-and-gear.jpg`, `tablet-lesson.jpg`, `phone-lesson.jpg` and `can-wiring.jpg` are still in `public/images/trailer/` but not registered: the old site UI, marker strokes, handwriting, graph paper or a "can bus" label are burned in, and only a heavy zoom removes them, which leaves the picture soft. Never use them.

Other rules: never the same still twice on a page; one `preload` per page at most (the hero image); always pass a real `sizes`; alt says what is in the picture, not what it means; decorative duplicates get `alt=""`. No captions, no credits under pictures, no stock photos of other teams' robots.

## 6. Copy rules

- Plain, specific, student-to-student. Short sentences. Contractions.
- No em dashes or en dashes. Commas, colons, full stops.
- Headings name the thing ("Six calculators for robot math"), never a slogan. Buttons are a verb and an object ("Start the beginner path", "Create a free account", "Sign in").
- One hard fact beats three adjectives. Facts must be true: 394 lessons, 101 modules, 11 departments, and read live counts wherever the page already does (`getOverviewStats`). Never "expert-written": lessons are AI-assisted drafts, checked by hand, with sources and a public corrections log.
- No invented users, quotes, testimonials or numbers. Empty states say they are empty.
- Only team 5835 may be named.
- Sentence case everywhere, including column heads and labels. No all-caps, no tracked-out eyebrows, no lowercase "slug" labels like `dept / cad-design`.
- **A toolchain trap that eats spaces.** In this Next (16.2, SWC), a JSX text run that spans more than one line AND holds an HTML entity (`&rsquo;`, `&middot;`, `&sup2;`...) loses its leading space after a `{expression}` or a closing tag: `{n} departments, in order. It&rsquo;s...` (wrapping onto a second line) renders as "6departments", and `{x} ft&middot;lbf` followed by a line break renders "7.80ft·lbf". Single-line runs are fine. Fix it with `{" "}` at the end of the previous line, or write the real character (’ · ²) instead of the entity.

## 7. The compat layer (the old `nb-*` classes)

Every old class still works and now draws as Pit Lane, so an unconverted page looks clean. It is the safety net, never the target: when you convert a page, replace every `nb-*` with the primitive on the right and delete the decorative ones.

| Old | Now draws as | Convert to |
|---|---|---|
| `nb-wrap` | `.wrap` | `wrap` |
| `nb-box`, `nb-box-sm` | white, 1px line, 22px / 10px radius, no padding | `card` / `tile` / `frame` |
| `nb-panel` | padded cell, 1px dividers | a `.frame` section or `.card` |
| `nb-slab` | `.band-night` | `band-night` or `<PhotoBand>` |
| `nb-surface` | floating white, 1px line, overlay shadow | `menu` / `card` |
| `nb-note` | `.well` | `well` |
| `nb-rule`, `nb-hair` | 1px line | `border-t border-line` |
| `nb-btn` / `nb-btn-ghost` / `nb-btn-sm` | `.btn--go` / `.btn--line` at 48px / 44px | `btn btn--go` etc. |
| `nb-btn-apple` | Apple's black button, 14px radius | `btn btn--apple` |
| `nb-link` | `.link` | `link` |
| `nb-navlink`, `nb-tab` | muted links with a green current bar | `.tabs` or `site-link` |
| `nb-menu-item` | `.menu-item` | `menu-item` |
| `nb-input`, `nb-select` | `.input`, `.select` | `input`, `input select` |
| `nb-field`, `nb-label`, `nb-hint`, `nb-error` | `.field`, `.field-label`, `.hint`, `.error` | same, or `<Field>` |
| `nb-slug` | 13px 500 muted label | `label` and rewrite the text in sentence case |
| `nb-marker` | a plain 13px label (it was an eyebrow) | DELETE it |
| `nb-lede`, `nb-sub` | `.lead` | `lead` |
| `nb-count`, `nb-stamp` | display figure | `num` + `label` |
| `nb-tag` | `.chip` (44px as a button) | `chip` |
| `nb-list`, `nb-row` | 1px rules, title underline draws | `rows` |
| `nb-table` | `.table` | `table` |
| `nb-scroll` | `.scroll-x` | `scroll-x` |
| `nb-meter`, `nb-meter-bar` | `.meter` | `<Progress>` |
| `nb-avatar` | `.avatar` | `<Avatar>` |
| `nb-skeleton` | `.skel` | `<Skeleton>` |
| `nb-prose` | `.prose` | `prose` |
| `nb-brand` | the wordmark | `<Logo>` |
| `nb-pen` | plain muted 15px text | rewrite as a normal sentence or delete |
| `nb-mark` | nothing | delete |
| `nb-tape` | hidden | DELETE |
| `nb-tilt*`, arbitrary `rotate-[...]` tilts | no rotation | DELETE |
| `nb-lift` | the hover lift | `tile` or `lift` |
| `nb-reveal*`, `nb-straighten`, `nb-draw`, `nb-ink`, `nb-route` | no animation | DELETE (`Reveal`, `Straighten`, `Draw`, `Ink` render still; drop them) |
| `nb-progress-x/y` | scroll readouts, still working | keep |

Old utilities that now resolve to Pit Lane: `text-blue`, `bg-blue`, `border-blue`, `decoration-blue` are green-ink; `bg-paper` is the ground; `bg-card` is white; `text-graphite` is muted; `border-rule` is the line; `rounded-hand*` and `var(--hand-*)` are the radius scale; `var(--drop-*)` shadows are nothing; `font-mono` is now the display face's figures (it set numbers on the old site), so use `font-code` for real code; `--nb-ease-out` and `--nb-t-*` map to the motion tokens.

What the compat layer can't fix, and you must when you convert: `border-2 border-ink` boxes (use the 1px line), `border-dashed` everywhere (only empty states and the save prompt are dashed), lowercase slug and marker text, eyebrow labels, pen notes, mono "slug" lines, and anything decorative.

## 8. Shared chrome (already built, don't rebuild)

- **Header** (`components/navbar.tsx`): sticky, 72px, on the ground with a hairline once you scroll. Wordmark; Learn, Classes (while visible), Paths, Tools; More (Videos, Articles, Glossary, Resources, Leaderboard, For teams or My team); Search (the ⌘K palette); Sign in and Get started (an ink button, so the page's own main action stays the only green on the screen), or the account menu. Under 1024 everything folds into one full-screen menu. z-index 40; menus 50; the phone menu and the palette 60.
- **Footer** (`components/footer.tsx`): one ink band with every link, the newsletter, the live counts, the accuracy note and FIRST's trademark notice word for word (`FirstTrademarkNotice`). It has a top margin; a page that ends in a dark band sets `data-flush-foot` (or `<PhotoBand flushFoot>`) on it so the two join.
- **Wordmark** (`<Logo>` for the home link, `<Wordmark>` from `components/wordmark.tsx` anywhere else): "learn" then FRC in the green box, drawn as Funnel Display 700 outlines so the spacing and the box never shift. Size it with font-size; it is 0.85em tall. `<Wordmark label="LearnFRC" />` when it is the only name on the page. Link previews draw the same paths with `ogWordmark(height)` from `app/_og/wordmark.tsx`. Never rebuild it from live text.
- **Tab and home-screen icon** (`app/icon.svg`, `app/favicon.ico`, `app/apple-icon.png`): the green box with an ink F, drawn on the pixel grid (32 grid for the SVG, its own 16px frame in the .ico, 48 too). The 180px Apple icon is a full green square with the font's F; iOS rounds the corners.
- **Search** (`components/search/command-palette.tsx`): open it from anywhere with `window.dispatchEvent(new Event("open-search"))`.
- Toasts (`sonner`), the 404, the error pages and the link preview image are styled.
- Sticky things inside a page sit at `top-[calc(var(--nav)+24px)]` or lower.

## 9. Never

- Graph paper, kraft tape, tilted or rotated cards, hand-drawn borders or radii, marker strokes, pen handwriting, stamps, offset ink drop shadows, photocopier grain.
- Gradients (text, fills, scrims), glass, backdrop blur, glow.
- Violet, blue as an accent, or any second accent colour. Green as decoration.
- A shadow on a resting card. A border plus a big soft shadow on the same card.
- A bar down one side of a box (`border-l-4`, inset shadow) to mark a state.
- Eyebrow labels, 01 / 02 / 03, three identical icon-heading-text cards as a page's structure, the big-number hero.
- A caption, credit or description under any image.
- Fade-in on scroll, staggered reveals, parallax, scroll-jacking, anything that moves without a person causing it (the one exception: a live LED pulse).
- Monospace as decoration. All-caps labels. Emoji as icons.
- A placeholder as a label. A tap target under 44px. A focus ring removed without a visible replacement.
- Em dashes or en dashes in UI text. "Expert-written". Invented numbers, users or quotes. Any team but 5835.
- Touching `src/app/api/**`, `src/lib/**`, `src/middleware.ts`, `supabase/**`, `apple/**`, `scripts/**`, `package.json`, `next.config.ts`, tests, or any behaviour.

## 10. Before you hand a page back

- Every `nb-*` on the page replaced, every tape, tilt, marker, pen and eyebrow deleted.
- One main green action per screen. One idea per section.
- Checked at 1440, 1024, 768 and 390: equal edges, no sideways scroll, nothing overlapping, 44px targets.
- Tab through it: the skip link first, a visible ring on everything, menus and dialogs trap and return focus.
- Reduced motion: everything visible and still.
- `tsc` and `eslint` clean on your files. Behaviour diff is zero: same fetches, actions, fields, links and redirects.
