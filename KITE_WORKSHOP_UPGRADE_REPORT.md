# Kite Workshop Upgrade

## What Changed

- The workshop has ten original SVG silhouettes: diamond, butterfly, dragon, star, fish, rocket, rainbow, bird, heart, and octopus. Shape choices show thumbnails. The live preview reflects both colors, pattern, material texture, sticker, ribbon, tail length and color, and string or reel.
- The material shelf includes 12 paper and fabric options, three frame materials, six strings and reels, and illustrated decorations. The nine-step workbench shows the current objective and running cost. Assembly and surface attachment require ordered tool interactions, with reversible navigation and no penalty for wrong choices.
- `بادبادک‌های من` preserves completed designs across reloads. The child can inspect a design and optionally sell it to a fictional buyer. A sold design remains visible in the collection.
- A retained kite can be launched from Sun Park. The short turn-based wind challenge supports touch buttons and keyboard arrows, respects reduced-motion settings, and gives no coin reward or penalty. It never gates a banking lesson.
- The workshop begins with 60 fictional coins in its own practice account. Checkout itemizes material prices and shows the balance after purchase. A voluntary 10-coin reserve lets the child compare decorations and leave money for another project. The statement shows purchases and incoming practice sales with the balance before and after each entry. Card details, marketplace, supervised payments, game wallet, and school balances are not involved.
- The one-time free kite still uses the original backpack and equip rules. The investment exercise and school parcel flow remain available. The city workshop can be opened with the loan chapter active.

## Verification

- Six focused tests in `tests/kite-workshop.test.ts` cover catalog breadth, tool order, practice pricing, duplicate-action protection, balance isolation, sale order, validation and compatibility of saves, and the optional flight controls. The three existing game tests passed alongside them.
- Desktop (1280 px) and mobile-sized touch (390 px) Chrome checks opened the workshop from the city map while the loan chapter was active. Both checked ten visible shapes, wrong-tool feedback, live SVG updates, purchase, sale, statement, persistence after reload, free kite, investment feedback, and parcel delivery with the original 15-coin reward. Both traveled from the workshop to the park and completed the flight challenge, with touch input on mobile and arrow-key input on desktop. No horizontal dialog overflow or page errors were observed in these checks.
- The full test suite passed (50/50), as did TypeScript, ESLint and `git diff --check`. The scoped Sass module compiled.
- The production build passed. The park challenge is an illustrated overlay entered from the existing 3D city, not a new 3D game scene. Completed designs and transactions persist; an unfinished design and in-progress flight reset when their panel closes or reloads.
