# Changelog

## 15.2.0
- New: Spanish translation (`lang/es.json`).
- Texts that were written in English inside the code now come from the language files (window controls, sort options, editor, popup, chat card, notifications, banner animation names).
- Fix: setting names and hints are registered as translation keys; the sidebar button setting was always shown in English.
- Fix: missing German and Japanese texts added; eight Japanese editor labels showed the raw translation key.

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
