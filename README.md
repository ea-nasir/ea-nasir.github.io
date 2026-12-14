# Olsen for GitHub Pages

Open olsen/spil/index.html in a modern browser. Choose 2–6 people in clockwise order. Blank names get defaults. The first player deals. Pass the device while the cover is up. Each player taps to reveal their own hand. The game and help text are in Danish.

## Deploy

Copy only olsen/spil/index.html into the same path under your Pages publishing root. Commit and push. Leave the existing olsen/index.html and vindere.html intact. After deployment, open https://jesperbergendorff.dk/olsen/spil/ . Optionally add this link to olsen/index.html.

    <a href="./spil/">Spil Olsen</a>

All graphics, CSS and JavaScript are inline. Only the external rules link needs connectivity when playing from a downloaded file. No build on GitHub, DNS changes or server process are needed.

## Privacy and saving

One browser tab, one shared device, one saved match. Anyone with access to the device can reveal a hand. All state including hidden cards lives in the browser, saved under olsen.local.v1 if local storage is available. Local file storage varies by browser. Starting over clears the match. There is no cross-device sync, winner submission or remote multiplayer.

## Engine

Use Node 24 from this package directory. No dependencies are required.

    node test.mjs
    node build.mjs

The build strips TypeScript types from src/engine.ts and bundles it with src/ui.js into src/page.html. It checks generated JS syntax. To check types separately with TypeScript installed, run tsc --strict --noEmit --target es2022 --module esnext src/engine.ts.

    import {createGame, legal, step} from './src/engine.ts'
    let state = createGame(['Anna', 'Bo', 'Cecilie'], 123)
    state = step(state, {type:'show'})
    console.log(legal(state))

The seed reproduces the shuffle. step returns a new state and rejects illegal actions. Cards are rank then suit, e.g. 3S and 10H. State-machines.html includes all diagrams. The Graphviz originals are in diagrams/.

## Table decisions

- An open chain requires another card when possible. A repeated king or repeated ace stops the chain. Closing overrides every effect.
- Olsen is confirmed whenever a turn ends with one card. The game does not listen for speech or impose a penalty for forgetting.
- Reveal an eligible spade three at the first opportunity, including against a penalty. A normal draw offers that choice immediately. A penalty draw waits until the next turn. With just two active players it is ordinary.
- A penalty shortfall is waived after exhausting the reserves. A full circuit of forced passes scores active hands. If nobody survives simultaneous elimination the game ends without a winner.
