# Changelog

## 15.6.1
- Author, badges and issue tracker links now point to Gremlim/foundry-archievements. The credit to Handyfon and the license remain.
- New: setting "Show rewards" (off by default). When on, players see a label on achievements that have a reward, without seeing what it is.

## 15.6.0
- New (#74): achievement rewards. Each achievement can give XP and coins (D&D 5e), items and features to the player's assigned character, automatically with a chat notice or after the GM confirms it in the chat. Repeatable achievements choose between the first time or every time. Taking an achievement away does not remove the reward, and it is not given again.

## 15.5.0
- Changed: images and sounds moved to `assets/` (`icons`, `banners`, `backgrounds`, `sounds`, `screenshots`). Paths saved in existing worlds are updated when the GM joins.

## 15.4.0
- Changed: achievements now have a numeric id, assigned automatically and never reused. What each player has already seen is stored by id and by world.
- Fix: renaming an achievement no longer shows its banner again.
- Fix: an achievement taken away and awarded again is announced again.

## 15.3.1
- Fix: no banner for an achievement whose name is part of one already seen (for example "Achievement 1" after "Achievement 10").

## 15.3.0
- New: GM macros, created in a "Farchievements" macro folder the first time the module loads in a world: award, take back, add progress, view a player, post the scoreboard, sync and open. A settings button restores deleted ones.
- New: script API `Farchievements.Award`, `Revoke`, `Progress`, `Scores` and `CreateMacros`.
- Fix: `Farchievements.AddAchievement` and `RemoveAchievement` did not work with current data.
- README: note that this module is based on Handyfon's Farchievements.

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
