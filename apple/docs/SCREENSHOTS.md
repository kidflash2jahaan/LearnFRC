# App Store screenshots

`apple/scripts/app-store-screenshots.sh [iphone|ipad|all] [out folder]` makes them again for a new release: iPhone 6.9" (1320 x 2868, iPhone 17 Pro Max simulator) and iPad 13" (2064 x 2752, iPad Pro 13-inch (M5) simulator), six each, into `apple/.build/screenshots/` unless you name a folder.

It runs headless, without Simulator.app: a Debug build, `simctl` boots each simulator, sets the status bar to 9:41 with full battery and signal, installs the app fresh (a guest, no account), and launches it once per screen. The screens are picked with debug-only launch arguments (`LearnFRC/Core/Preview/ScreenshotScript.swift`; Release builds don't have them):

- `-LFShotLink <learnfrc:// link>` opens a link at launch. `simctl openurl` would stop at iOS's "Open in LearnFRC?" prompt.
- `-LFShotScroll <anchor>[@y]` scrolls a lesson or calculator to `lesson-quiz`, a heading's slug or `tool-field-<field>`, landing it `y` of the way down the screen (the top by default).
- `-LFShotQuiz 2,3` ticks those answers on the lesson's quiz, in question order.

Scrolled down, iOS 26 shows the text above faded under the toolbar, and it reads as overlapping text. So a screen is either the top of a page, or scrolled to an anchor that leaves blank ground above itself in screenshot runs: a lesson heading (`what-it-is`), `lesson-quiz`, or `tool-verdict` (the gear ratio calculator's overall reduction). A scrolled lesson also leaves out the floating "Finish this lesson" bar, as if it had been closed.

Now and then iOS draws the Dynamic Island for a system activity, which shows up as a black pill. The script checks each iPhone shot and waits up to a minute for it to go.

The shot list is at the top of the script. For 1.1 (the Pit Lane look) every 1.0 screenshot shows the old notebook and is replaced. Light appearance only, a guest, the live catalog:

| # | iPhone 6.9" | iPad 13" |
|---|---|---|
| 01 | Home | Home |
| 02 | Guides (`learnfrc://guides`): the title, the two ways in and the first department tiles | Guides |
| 03 | The swerve drive lesson at the top, unscrolled: the title and the video poster | The same |
| 04 | The quiz checked (`-LFShotScroll lesson-quiz -LFShotQuiz 2,3`) | The same |
| 05 | The gear ratio calculator (`learnfrc://tools/frc-gear-ratio-calculator`) | Scrolled to `tool-verdict@0.083` |
| 06 | The glossary (`learnfrc://glossary`) | The glossary |

The simulators must be in light appearance (`xcrun simctl ui <udid> appearance light`) before a run. Everything comes from the live site, so look at every PNG before uploading: no spinners, errors, empty states or keyboards, and no other people (leaderboards, team pages, profiles). Live classes are left out while `/api/app/classes` isn't on learnfrc.com.

The Mac isn't scripted, but it runs headless enough that nobody has to drive it (1.1 was shot this way). The window can sit on another Space, behind a full-screen app:

- Quit the Debug Mac app, then set its saved frame to 1440 x 900 points (it rewrites this on every quit, so set it before each launch): `defaults write ~/Library/Containers/com.learnfrc.LearnFRC/Data/Library/Preferences/com.learnfrc.LearnFRC "NSWindow Frame main-AppWindow-1" "140 92 1440 900 0 0 1728 1084 "`.
- Launch it with `open -n LearnFRC.app --args -NSRequiresAquaSystemAppearance YES -LFShotGuest YES -ApplePersistenceIgnoreState YES`, plus the same `-LFShot*` arguments as the iPhone list. `-NSRequiresAquaSystemAppearance` forces light even on a dark Mac, `-LFShotGuest` starts a guest on a Mac that's signed in (the saved sign-in is never read), and `-ApplePersistenceIgnoreState` stops window restoration from overriding the frame.
- Screens without scroll or quiz arguments can be opened in the running app with `open -a /full/path/LearnFRC.app learnfrc://guides` (the app takes the link in its own window).
- Capture the window alone, without its shadow: `screencapture -x -o -l <window id> 0N-name.png` gives 2880 x 1800. Find the window id with `CGWindowListCopyWindowInfo` (owner `LearnFRC`, width 1440). It needs Screen Recording permission for whatever runs the command.
- The capture has transparent rounded corners. Fill them with the window's own colour and save without alpha before uploading.

Before uploading, also check the App Store description and promotional text for notebook wording ("binder", "notebook", "hand-drawn"). The App Store icon comes from the build's `AppIcon`.
