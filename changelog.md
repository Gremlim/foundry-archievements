# Changelog

## 15.1.0
- New (#70): repeatable achievements. Each achievement can be marked as repeatable, with an optional maximum. Every repetition adds its score again.
- Repetitions are added by the GM (- and + buttons), by a full counter and by dice or dice chains, and are announced with banner and chat message.

## 15.0.3
- Fix (#73, #78): players can no longer open the popup of an achievement they do not own, whatever opens it.
- New (#78): setting "Show secret achievements as unknown" (off by default).
- Fix (#76): replaced the deprecated `renderChatMessage` hook and global `FilePicker`, and the removed `game.users.entities`.

## 15.0.2
- Fix: DiceChain ignored the chain length and required as many successes as the value to roll (with ">" or "<" it was never awarded).
- Fix: a failed roll now resets the saved chain progress.
- `module.json` now points to the Gremlim/foundry-archievements repository, and released manifests use the `latest` URL so updates are detected.

## 15.0.1
- Fix (issue #81): player tabs could appear empty. Hidden and secret achievements no longer take up slots when paginating.
- Fix: opening a list from a page that did not exist in it raised an error and showed nothing. The page is now clamped, and switching tabs goes back to page 1.
- Fix: the total number of pages in the page navigation was sometimes wrong.
