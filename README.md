# Farchievements

> **Note:** this module is based on [Farchievements by Handyfon](https://github.com/Handyfon/Farchievements). This repository is a fork maintained by [Gremlim](https://github.com/Gremlim/foundry-archievements).


![Latest Release Download Count](https://img.shields.io/github/downloads/Gremlim/foundry-archievements/latest/module.zip?color=2b82fc&label=DOWNLOADS&style=for-the-badge)

[![Forge Installs](https://img.shields.io/badge/dynamic/json?label=Forge%20Installs&query=package.installs&suffix=%25&url=https%3A%2F%2Fforge-vtt.com%2Fapi%2Fbazaar%2Fpackage%2Ffarchievements&colorB=006400&style=for-the-badge)](https://forge-vtt.com/bazaar#package=farchievements)

![Foundry Core Compatible Version](https://img.shields.io/badge/dynamic/json.svg?url=https%3A%2F%2Fraw.githubusercontent.com%2FGremlim%2Ffoundry-archievements%2Fmain%2Fmodule.json&label=Foundry%20Version&query=$.compatibility.verified&colorB=orange&style=for-the-badge)

![Latest Version](https://img.shields.io/badge/dynamic/json.svg?url=https%3A%2F%2Fraw.githubusercontent.com%2FGremlim%2Ffoundry-archievements%2Fmain%2Fmodule.json&label=Latest%20Release&prefix=v&query=$.version&colorB=red&style=for-the-badge)

[![Foundry Hub Endorsements](https://img.shields.io/endpoint?logoColor=white&url=https%3A%2F%2Fwww.foundryvtt-hub.com%2Fwp-json%2Fhubapi%2Fv1%2Fpackage%2Ffarchievements%2Fshield%2Fendorsements&style=for-the-badge)](https://www.foundryvtt-hub.com/package/farchievements/)

![GitHub all releases](https://img.shields.io/github/downloads/Gremlim/foundry-archievements/total?style=for-the-badge)

<b>Create and reward players with achievements:</b>

![omniview](./assets/screenshots/omniview.gif)

## Installation

It's always easiest to install modules from the in game add-on browser.

To install this module manually:
1.  Inside the Foundry "Configuration and Setup" screen, click "Add-on Modules"
2.  Click "Install Module"
3.  In the "Manifest URL" field, paste the following url:
`https://github.com/Gremlim/foundry-archievements/releases/latest/download/module.json`
4.  Click 'Install' and wait for installation to complete
5.  Don't forget to enable the module in game using the "Manage Module" button

# Features

## GM macros

The first time the module loads in a world it creates a `Farchievements` macro folder for the GM:

| Macro | What it does |
|---|---|
| Award achievement | Gives an achievement to one or several players |
| Take achievement back | Removes one repetition, or all of them |
| Add progress | Adds or subtracts progress on counter achievements |
| View a player's achievements | Opens the window on that player |
| Post scoreboard | Posts the ranking to the chat |
| Push changes | Syncs the achievements to the players |
| Open achievements | Opens the module window |

Deleted macros can be restored from the module settings. Scripts can also call `Farchievements.Award(name, playerIds)`, `Farchievements.Revoke(name, playerIds, { all })` and `Farchievements.Progress(name, playerIds, amount)`.

## Rewards

In the editor, each achievement has a **Rewards** button. A reward goes to the player's assigned character and can contain XP and coins (D&D 5e), items and features (drag them into the window).

- **Delivery:** automatic with a chat notice, or confirmed by the GM from a chat card. A player without an assigned character always gets the card.
- **Repeatable achievements:** only the first time, or every time.
- The setting **Show rewards** (off by default) makes players see a "Reward" label on achievements that have one, without the details.
- Rewards are handed out when the change is pushed to the players, so an achievement toggled by mistake can be undone first.
- Taking an achievement away leaves the reward on the sheet, and it is not given again.

<h1>Images and Gifs:</h1>
<div>
Foundry Achievements Button:<br>
<img src="https://i.imgur.com/bWEobgB.png" title="Foundry Achievements Button"></img>
</div>
<div>
Player View:<br>
<img src="https://i.imgur.com/gDg6gNv.gif" title="Foundry Achievements Player View"></img></br>
</div>
<div>
GM VIEW:                                      
<img src="https://i.imgur.com/ILS3qfQ.png" title="Foundry Achievements GM VIEW"></img></br>
</div>
<div>
GM VIEW Edit mode
<img src="https://i.imgur.com/97odi5O.png" title="GM VIEW EXPLAINED"></img></br>
</div>

## Issues

Any issues, bugs, or feature requests are always welcome to be reported directly to the [Issue Tracker](https://github.com/Gremlim/foundry-archievements/issues), or using the [Bug Reporter Module](https://foundryvtt.com/packages/bug-reporter/).

## License

- **[Handyfon](https://github.com/Handyfon/Farchievements)**: [GPL 3.0](https://github.com/Handyfon/Farchievements/blob/main/LICENSE)

This package is under an [GPL 3.0](LICENSE) and the [Foundry Virtual Tabletop Limited License Agreement for module development](https://foundryvtt.com/article/license/).

## Credits

- [Handyfon](https://github.com/Handyfon/) for the module [Farchievements](https://github.com/Handyfon/Farchievements)
