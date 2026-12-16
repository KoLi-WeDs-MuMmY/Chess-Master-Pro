# Google Stitch design prompts

Google Stitch (Google Labs' AI UI generator) is an optional design sandbox for this app.
Paste these prompts into Stitch to regenerate or iterate screens. Keep the color tokens below
so generated screens match the implemented design system. The shipped app itself is built from
`web/index.html` and `web/css/styles.css` and needs no Stitch export at runtime.

## Global design tokens

- Background: `#0D1410` deep forest; surfaces `#17211A` / `#1C2820`
- Accent: antique gold `#E8C86A` / `#C9A84C`; secondary sage `#7DAA82`; clay `#D2885C`
- Typography: Cormorant Garamond (editorial display headings) + DM Sans (UI text)
- Mood: premium chess club at dusk, editorial, calm, focused; generous spacing; soft ambient gradients
- Board: warm cream `#E9DEC2` and sage `#77966E`, subtle gold frame, soft drop shadow
- Motion: slow ease-out transitions, floating board, staggered chat messages, piece lift and drop

## Prompt 1 — Portrait home (9:16)

"Design a premium mobile chess training app home screen for a 9:16 phone. Deep forest green and antique gold palette, editorial serif display headings, warm ambient gradients. Top greeting and title, hero card 'From 1200 to 2000+' with a floating tilted chessboard illustration, three compact stat cards, a vertical list of training track cards (Tactics, Openings, Endgames) with progress bars, a 'Tip of the day' banner, and a fixed bottom navigation with six icons. Calm, focused, luxurious, generous spacing, rounded 18px cards, subtle borders. Use Cormorant Garamond for headings and DM Sans for body."

## Prompt 2 — Landscape play screen (16:9)

"Design a 16:9 landscape chess app play screen. Left: compact icon rail. Center: large tactile chessboard with coordinates, player chips above and below with clocks, captured pieces, and a row of round action buttons. Right: a tabbed side panel with move list, AI coach chat, and game setup. Deep forest green background, antique gold accents, cream and sage board, soft shadows, premium editorial feel. Show the AI coach chat open with a friendly explanatory message."

## Prompt 3 — Tactics trainer

"Design a chess tactics puzzle screen. Large board on the left with a highlighted last move, a puzzle rating badge, title and subtitle, feedback banner, and Hint / Reset / Next buttons. On the right, a stats panel with solved/streak/rating and a themed filter list. Same forest-and-gold design system, focused training mood."

## Prompt 4 — Game review

"Design a post-game chess review screen. Hero card with result and a circular accuracy ring, four summary cards for best/good/inaccuracies/blunders, a board with playback controls, and a right panel of key moments with colored badges plus a written AI coach summary. Premium, analytical, calm."

## Prompt 5 — AI coach chat

"Design a full-screen AI chess coach chat. A friendly coach identity header with online status, a scrollable chat area with distinct user and coach bubbles, quick-prompt chips like 'Study plan to 2000', and a large input field. Deep forest background, gold accents, editorial typography, warm and encouraging tone."
