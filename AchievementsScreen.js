// Text settings keep an English default; show it translated until the GM changes it.
globalThis.farchievementsSettingText = function (key) {
	const value = game.settings.get('farchievements', key);
	const defaults = {
		achpretext: ['Achievement Gained: ', 'Farchievements.Defaults.PreText'],
		UnknownName: ['Unknown Achievement', 'Farchievements.Defaults.UnknownName']
	};
	const [original, i18nKey] = defaults[key] ?? [];
	return value === original ? game.i18n.localize(i18nKey) : value;
};
// Images and sounds used to sit in the module's root folder; paths saved in a world still point there.
const FARCHIEVEMENTS_MOVED_ASSETS = {
	'achievementbanner.jpg': 'banners',
	'farchievementsbanner2.png': 'banners',
	'farchievementsbannerGalaxy.png': 'banners',
	'farchievementsbannerGold.png': 'banners',
	'farchievementsbannerWooden.png': 'banners',
	'farchievementslogo.png': 'backgrounds',
	'mixkit-tile-game-reveal-960.mp3': 'sounds',
	'mystery.jpg': 'icons',
	'standardIcon.PNG': 'icons',
	'standardIcon_bronze.webp': 'icons',
	'standardIcon_glowing_gold.webp': 'icons',
	'standardIcon_glowing_purple.webp': 'icons',
	'standardIcon_gold.webp': 'icons',
	'standardIcon_iron.webp': 'icons',
	'standardIcon_silver.webp': 'icons',
	'standardStinger_by_JFarenheit.mp3': 'sounds'
};
globalThis.farchievementsAssetPath = function (path) {
	return String(path ?? '').replace(/^(\/?modules\/farchievements\/)([^/?#]+)/, (match, root, file) =>
		Object.hasOwn(FARCHIEVEMENTS_MOVED_ASSETS, file) ? `${root}assets/${FARCHIEVEMENTS_MOVED_ASSETS[file]}/${file}` : match);
};

// Point the settings and achievements saved in this world at the new folders.
async function farchievementsUpdateAssetPaths() {
	for (const key of ['standarticon', 'standardBackground', 'bannerBackground', 'achievementStinger', 'achievementSound', 'mystery']) {
		const value = game.settings.get('farchievements', key);
		const moved = farchievementsAssetPath(value);
		if (value && moved !== value) await game.settings.set('farchievements', key, moved);
	}
	const stored = JSON.parse(game.settings.get('farchievements', 'achievementdataNEW') || '[]');
	const outdated = stored.some(entry => entry.image && farchievementsAssetPath(entry.image) !== entry.image);
	// Saving also numbers achievements from versions without ids.
	if (outdated || stored.some(entry => !Number.isInteger(entry.id))) await farchievementsSave(stored);
}

// Every save goes through here: each achievement gets a number that the module assigns
// and never hands out twice. Imported ids are only kept if they belong to the same achievement.
globalThis.farchievementsSave = async function (data, { imported = false } = {}) {
	const list = typeof data === 'string' ? JSON.parse(data) : data;
	let stored = [];
	try { stored = JSON.parse(game.settings.get('farchievements', 'achievementdataNEW') || '[]'); } catch (error) {}
	const known = new Map(stored.filter(entry => Number.isInteger(entry.id)).map(entry => [entry.id, entry]));
	const previous = Number(game.settings.get('farchievements', 'lastAchievementId')) || 0;
	let last = Math.max(previous, ...known.keys());

	// Also covers imports made from earlier versions.
	for (const entry of list) if (entry.image) entry.image = farchievementsAssetPath(entry.image);

	if (imported) for (const entry of list) {
		const namesake = stored.find(old => old.name === entry.name && Number.isInteger(old.id));
		const old = known.get(entry.id);
		if (namesake) entry.id = namesake.id;
		else if (!old || old.image !== entry.image || old.description !== entry.description) delete entry.id;
	}

	const used = new Set();
	for (const entry of list) {
		if (!known.has(entry.id) || used.has(entry.id)) entry.id = ++last;
		used.add(entry.id);
	}
	if (last !== previous) await game.settings.set('farchievements', 'lastAchievementId', last);
	await globalThis.farchievementsRewards?.settle(stored, list, { imported });
	return game.settings.set('farchievements', 'achievementdataNEW', JSON.stringify(list));
};
Hooks.once('init', function() {
	const debounceFn = globalThis.debounce ?? foundry?.utils?.debounce ?? ((fn) => fn);
	const debouncedReload = debounceFn(() => window.location.reload(), 100);
	game.settings.register('farchievements', 'EnableAchievementPopup', {
        name: 'Farchievements.Settings.EnableAchievementPopup.Text',
        hint: 'Farchievements.Settings.EnableAchievementPopup.Hint',
        scope: 'world',
        config: true,
        default: true,
        type: Boolean,
    });
    // New setting: Disable achievement banner
    game.settings.register('farchievements', 'DisableAchievementBanner', {
        name: 'Farchievements.Settings.DisableAchievementBanner.Text',
        hint: 'Farchievements.Settings.DisableAchievementBanner.Hint',
        scope: 'world',
        config: true,
        default: false,
        type: Boolean,
    });
	game.settings.register('farchievements', 'showAchOnStartup', {
        name: 'Farchievements.Settings.showAchOnStartup.Text',
        hint: 'Farchievements.Settings.showAchOnStartup.Hint',
        scope: 'client',
        config: true,
        default: false,
        type: Boolean,
    });
	game.settings.register('farchievements', 'EnableSidebarButton', {
        name: 'Farchievements.Settings.EnableSidebarButton.Text',
        hint: 'Farchievements.Settings.EnableSidebarButton.Hint',
        scope: 'world',
        config: true,
        default: true,
        type: Boolean,
		onChange: debouncedReload,
	});
	game.settings.register('farchievements', 'EnableScoreboard', {
        name: 'Farchievements.Settings.EnableScoreboard.Text',
        hint: 'Farchievements.Settings.EnableScoreboard.Hint',
        scope: 'world',
        config: true,
        default: true,
        type: Boolean,
	});
	if (game.modules.get('confetti')?.active === true)
	game.settings.register('farchievements', 'EnableConfettiSupport', {
        name: 'Farchievements.Settings.EnableConfettiSupport.Text',
		hint: 'Farchievements.Settings.EnableConfettiSupport.Hint',
        scope: 'world',
        config: true,
        default: true,
        type: Boolean,
    });
	game.settings.register('farchievements', 'EnableContextButton', {
        name: 'Farchievements.Settings.EnableContextButton.Text',
        hint: 'Farchievements.Settings.EnableContextButton.Hint',
        scope: 'world',
        config: true,
        default: true,
        type: Boolean,
    });
	game.settings.register('farchievements', 'OmniView', {
        name: 'Farchievements.Settings.OmniView.Text',
        hint: 'Farchievements.Settings.OmniView.Hint',
        scope: 'client',
        config: false,
		default: false,
		type: Boolean,
    });
	game.settings.register('farchievements', 'ListView', {
        name: 'Farchievements.Settings.ListView.Text',
        hint: 'Farchievements.Settings.ListView.Hint',
        scope: 'world',
        config: true,
		default: false,
		type: Boolean,
    });
	game.settings.register('farchievements', 'CardMode', {
        name: 'Farchievements.Settings.CardMode.Text',
        hint: 'Farchievements.Settings.CardMode.Hint',
        scope: 'client',
        config: true,
		default: true,
		type: Boolean,
    });
	game.settings.register('farchievements', 'SimulateBanner', {
        name: 'Farchievements.Settings.SimulateBanner.Text',
        hint: 'Farchievements.Settings.SimulateBanner.Hint',
        scope: 'client',
        config: true,
		default: false,
		type: Boolean,
    });
	game.settings.register('farchievements', 'chatMessage', {
        name: 'Farchievements.Settings.ChatMessage.Text',
        hint: 'Farchievements.Settings.ChatMessage.Hint',
        scope: 'world',
        config: true,
		default: true,
		type: Boolean,
    });
	game.settings.register('farchievements', 'loadPerPage', {
        name: 'Farchievements.Settings.loadPerPage.Text',
        hint: 'Farchievements.Settings.loadPerPage.Hint',
        scope: 'client',
        config: true,
		default: 50,
		type: Number,
		range: {
			min: 25,
			max: 150,
			step: 1
		}
    });
	game.settings.register('farchievements', 'currentPage', {
        name: 'Farchievements.Settings.currentPage.Text',
        hint: 'Farchievements.Settings.currentPage.Hint',
        scope: 'client',
        config: false,
		default: 1,
		type: Number,
    });
	game.settings.register('farchievements', 'GameSettingsButton', {
        name: 'Farchievements.Settings.GameSettingsButton.Text',
        hint: 'Farchievements.Settings.GameSettingsButton.Hint',
        scope: 'world',
        config: true,
        default: true,
        type: Boolean,
		onChange: debouncedReload,
    });
	game.settings.register('farchievements', 'AchievementWindowTitle', {
        name: 'Farchievements.Settings.AchievementWindowTitle.Text',
        hint: 'Farchievements.Settings.AchievementWindowTitle.Hint',
        scope: 'world',
        config: true,
        default: 'Your Achievements',
        type: String,
    });
	game.settings.register('farchievements', 'PlayerBackColor', {
        name: 'Farchievements.Settings.PlayerBackColor.Text',
        hint: 'Farchievements.Settings.PlayerBackColor.Hint',
        scope: 'world',
        config: true,
        default: true,
        type: Boolean,
    });
	game.settings.register('farchievements', 'HideUnknown', {
        name: 'Farchievements.Settings.HideUnknown.Text',
        hint: 'Farchievements.Settings.HideUnknown.Hint',
        scope: 'world',
        config: true,
        default: false,
        type: Boolean,
    });
	game.settings.register('farchievements', 'UnknownName', {
        name: 'Farchievements.Settings.UnknownName.Text',
        hint: 'Farchievements.Settings.UnknownName.Hint',
        scope: 'world',
        config: true,
        default: 'Unknown Achievement',
        type: String,
    });
	game.settings.register('farchievements', 'AlwaysShowName', {
        name: 'Farchievements.Settings.AlwaysShowName.Text',
        hint: 'Farchievements.Settings.AlwaysShowName.Hint',
        scope: 'world',
        config: true,
        default: false,
        type: Boolean,
    });
	game.settings.register('farchievements', 'UnknownDes', {
        name: 'Farchievements.Settings.UnknownDes.Text',
        hint: 'Farchievements.Settings.UnknownDes.Hint',
        scope: 'world',
        config: true,
        default: "",
        type: String,
    });
	game.settings.register('farchievements', 'AlwaysShowDes', {
        name: 'Farchievements.Settings.AlwaysShowDes.Text',
        hint: 'Farchievements.Settings.AlwaysShowDes.Hint',
        scope: 'world',
        config: true,
        default: false,
        type: Boolean,
    });
	game.settings.register('farchievements', 'ShowRewards', {
        name: 'Farchievements.Settings.ShowRewards.Text',
        hint: 'Farchievements.Settings.ShowRewards.Hint',
        scope: 'world',
        config: true,
        default: false,
        type: Boolean,
    });
	game.settings.register('farchievements', 'ShowSecretAsUnknown', {
        name: 'Farchievements.Settings.ShowSecretAsUnknown.Text',
        hint: 'Farchievements.Settings.ShowSecretAsUnknown.Hint',
        scope: 'world',
        config: true,
        default: false,
        type: Boolean,
    });
	game.settings.register('farchievements', 'DescriptionOnHover', {
        name: 'Farchievements.Settings.DescriptionOnHover.Text',
        hint: 'Farchievements.Settings.DescriptionOnHover.Hint',
        scope: 'world',
        config: true,
        default: true,
        type: Boolean,
    });
	game.settings.register('farchievements', 'achamount', {
        name: 'Farchievements.Settings.achamount.Text',
        hint: 'Farchievements.Settings.achamount.Hint',
        scope: 'world',
        config: false,
        default: "3",
        type: String,
    });
	game.settings.register('farchievements', 'standarticon', {
        name: 'Farchievements.Settings.standarticon.Text',
        hint: 'Farchievements.Settings.standarticon.Hint',
        scope: 'world',
        config: true,
        default: "modules/farchievements/assets/icons/standardIcon.PNG",
		type: String,
		filePicker: 'image',
    });	
	game.settings.register('farchievements', 'standardBackground', {
        name: 'Farchievements.Settings.standardBackground.Text',
        hint: 'Farchievements.Settings.standardBackground.Hint',
        scope: 'world',
        config: true,
        default: "modules/farchievements/assets/backgrounds/farchievementslogo.png",
		type: String,
		filePicker: 'image',
    });
	game.settings.register('farchievements', 'bannerBackground', {
        name: 'Farchievements.Settings.bannerBackground.Text',
        hint: 'Farchievements.Settings.bannerBackground.Hint',
        scope: 'world',
        config: true,
        default: "modules/farchievements/assets/banners/achievementbanner.jpg",
		type: String,
		filePicker: 'image',
    });
	game.settings.register('farchievements', 'bannerAnimation', {
        name: 'Farchievements.Settings.bannerAnimation.Text',
        hint: 'Farchievements.Settings.bannerAnimation.Hint',
        scope: 'world',
        config: true,
        default: "slidein",
        type: String,
		choices: {
			"slidein": "Farchievements.BannerAnim.slidein.Long",
			"fadeOut": "Farchievements.BannerAnim.fadeOut.Long",
			"xboxPop": "Farchievements.BannerAnim.xboxPop.Long",
			"psTrophy": "Farchievements.BannerAnim.psTrophy.Long",
			"darkSouls": "Farchievements.BannerAnim.darkSouls.Long",
			"cyberpunkGlitch": "Farchievements.BannerAnim.cyberpunkGlitch.Long",
			"skyrimReveal": "Farchievements.BannerAnim.skyrimReveal.Long",
		},
    });
	game.settings.register('farchievements', 'achievementStinger', {
        name: 'Farchievements.Settings.achievementStinger.Text',
		hint: 'Farchievements.Settings.achievementStinger.Hint',
        scope: 'world',
        config: true,
        default: "modules/farchievements/assets/sounds/standardStinger_by_JFarenheit.mp3",
		type: String,
		filePicker: 'audio',
	});
	game.settings.register('farchievements', 'achievementSound', {
        name: 'Farchievements.Settings.achievementSound.Text',
		hint: 'Farchievements.Settings.achievementSound.Hint',
        scope: 'world',
        config: true,
        default: "modules/farchievements/assets/sounds/mixkit-tile-game-reveal-960.mp3",
		type: String,
		filePicker: 'audio',
	});
	game.settings.register('farchievements', 'achievementStingerVolume', {
        name: 'Farchievements.Settings.achievementStingerVolume.Text',
        hint: 'Farchievements.Settings.achievementStingerVolume.Hint',
        scope: 'world',
        config: true,
        default: 0.1,
		type: Number,
		range: {
			min: 0,
			max: 1,
			step: 0.01
		}
    });
	game.settings.register('farchievements', 'achievementSoundVolume', {
        name: 'Farchievements.Settings.achievementSoundVolume.Text',
        hint: 'Farchievements.Settings.achievementSoundVolume.Hint',
        scope: 'world',
        config: true,
        default: 0.1,
		type: Number,
		range: {
			min: 0,
			max: 1,
			step: 0.01
		}
    });
	game.settings.register('farchievements', 'achpretext', {
        name: 'Farchievements.Settings.achpretext.Text',
        hint: 'Farchievements.Settings.achpretext.Hint',
        scope: 'world',
        config: true,
        default: "Achievement Gained: ",
        type: String,
    });
	game.settings.register('farchievements', 'greyscale', {
        name: 'Farchievements.Settings.greyscale.Text',
        hint: 'Farchievements.Settings.greyscale.Hint',
        scope: 'world',
        config: true,
        default: false,
        type: Boolean,
    });
	game.settings.register('farchievements', 'mystery', {
        name: 'Farchievements.Settings.mystery.Text',
        hint: 'Farchievements.Settings.mystery.Hint',
        scope: 'world',
        config: true,
        default: "modules/farchievements/assets/icons/mystery.jpg",
		type: String,
		filePicker: 'image',
    });
	game.settings.register('farchievements', 'achievementdata', {
        name: 'Farchievements.Settings.AchievementData.Text',
        hint: 'Farchievements.Settings.AchievementData.Hint',
        scope: 'world',
		config: false,
		default: "1:::Mounted////icons/sundries/misc/horseshoe-iron.webp////Acquire a mount.;;;2:::Translator////icons/sundries/scrolls/scroll-bound-blue-white.webp////Act as the party translator.;;;3:::Argumenter////icons/commodities/bones/beak-orange-green.webp////Argue with the DM over a dice roll.;;;4:::Bitte, Bitte Papa////icons/sundries/lights/candle-pillar-lit-yellow.webp////Ask a deity for a favor.;;;5:::Hardmode////icons/skills/wounds/injury-eyes-blood-red-pink.webp////Be deaf and blind simultaneously.;;;6:::You have no power here////icons/skills/wounds/injury-eyes-blood-red-pink.webp////Be ignored by the DM when citing rules.;;;7:::Special////icons/magic/unholy/silhouette-light-fire-blue.webp////Be the only person to roll 20 at a session;;;8:::Actor////icons/environment/people/spearfighter.webp////Beat a performance check while in disguise;;;9:::Deiety////icons/magic/holy/barrier-shield-winged-blue.webp////Become deified.;;;10:::Brute////icons/magic/earth/barrier-stone-brown-green.webp////Burst through a wall.;;;11:::Ouch////icons/skills/wounds/bone-broken-marrow-red.webp////Reach 0 HP twice in 1 encounter.;;;12:::Amazing Roleplayer////icons/skills/social/diplomacy-peace-alliance.webp////Roleplay your character exceptionally.;;;13:::(Un)advantage////icons/magic/control/voodoo-doll-pain-damage-purple.webp////Roll 2 1’s on an advantaged roll.;;;14:::Lucky////icons/magic/light/projectile-flare-blue.webp////Roll 2 20’s in a row.;;;15:::Never tell me the odds////icons/magic/control/buff-luck-fortune-clover-green.webp////Roll 2 20’s on a disadvantaged roll.;;;16:::Strongest in the Land////icons/skills/melee/unarmed-punch-fist.webp////Have a strength score over 20.;;;17:::Fastest in the Land////icons/magic/lightning/bolt-strike-cloud-gray.webp////Have a dexterity score over 20.;;;18:::Toughest in the Land////icons/magic/earth/strike-fist-stone-light.webp////Have a constitution score over 20.;;;19:::Smartest in the Land////icons/magic/control/silhouette-hold-beam-blue.webp////Have a intelligence score over 20.;;;20:::Wisest in the Land////icons/magic/nature/tree-elm-roots-brown.webp////Have a wisdom score over 20.;;;21:::The most Charming in the Land////icons/magic/unholy/strike-body-explode-disintegrate.webp////Have a charisma score over 20.;;;22:::I have nothing left to lose...////icons/magic/death/undead-skeleton-deformed-red.webp////...so the only path to choose is twisted. Be the sole survivor of a TPK;;;23:::Necromancer////icons/commodities/bones/bones-dragon-grey.webp////Raise the dead.;;;24:::Lorax////https://c.tenor.com/BzpCcZbxOAIAAAAd/lorax-the-lorax.gif////Speak for the trees;;;",
        type: String,
    });
	game.settings.register('farchievements', 'achievementdataNEW', {
        name: 'Farchievements.Settings.achievementdataNEW.Text',
        hint: 'Farchievements.Settings.achievementdataNEW.Hint',
        scope: 'world',
		config: true,
		default: '',
        type: String,
    });
	game.settings.register('farchievements', 'clientdataSYNC', {
        name: 'Farchievements.Settings.ClientDataList.Text',
        hint: 'Farchievements.Settings.ClientDataList.Hint',
        scope: 'world',
		config: false,
        default: "",
        type: String,
    });
	// Highest achievement id handed out in this world; ids are never reused.
	game.settings.register('farchievements', 'lastAchievementId', {
        scope: 'world',
        config: false,
        default: 0,
        type: Number,
    });
	// What this player has already been shown: {"world.user": {achievementId: times}}.
	game.settings.register('farchievements', 'seenById', {
        scope: 'client',
        config: false,
        default: "{}",
        type: String,
    });
	// Replaced by seenById; kept to carry over what players had already seen.
	game.settings.register('farchievements', 'seenCounts', {
        scope: 'client',
        config: false,
        default: "{}",
        type: String,
    });
	game.settings.register('farchievements', 'clientdata', {
        name: 'Farchievements.Settings.ClientData.Text',
        hint: 'Farchievements.Settings.ClientData.Hint',
        scope: 'client',
        config: false,
        default: "",
        type: String,
    });
	game.settings.register('farchievements', 'loadSettingsForPlayer', {
        name: 'Farchievements.Settings.loadSettingsForPlayer.Text',
        hint: 'Farchievements.Settings.loadSettingsForPlayer.Hint',
        scope: 'client',
        config: false,
        default: "",
        type: String,
    });
	game.settings.register('farchievements', 'lastSearchTerm', {
		name: 'Farchievements.Settings.lastSearchTerm.Text',
		hint: 'Farchievements.Settings.lastSearchTerm.Hint',
		scope: 'client',
		config: false,
		default: "",
		type: String,
	});
	
	game.settings.register('farchievements', 'lastSortType', {
		name: 'Farchievements.Settings.lastSortType.Text',
		hint: 'Farchievements.Settings.lastSortType.Hint',
		scope: 'client',
		config: false,
		default: "nameAsc",
		type: String,
	});	

	const orderedSettings = [
		"AchievementWindowTitle",
		"GameSettingsButton",
		"EnableSidebarButton",
		"EnableContextButton",
		"ListView",
		"CardMode",
		"loadPerPage",
		"PlayerBackColor",
		"EnableScoreboard",
		"HideUnknown",
		"UnknownName",
		"AlwaysShowName",
		"UnknownDes",
		"AlwaysShowDes",
		"DescriptionOnHover",
		"ShowSecretAsUnknown",
		"greyscale",
		"mystery",
		"standarticon",
		"standardBackground",
		"EnableAchievementPopup",
		"DisableAchievementBanner",
		"showAchOnStartup",
		"chatMessage",
		"EnableConfettiSupport",
		"SimulateBanner",
		"bannerAnimation",
		"achpretext",
		"bannerBackground",
		"achievementSound",
		"achievementSoundVolume",
		"achievementStinger",
		"achievementStingerVolume",
		"achievementdataNEW",
		"OmniView",
		"currentPage",
		"achamount",
		"achievementdata",
		"clientdataSYNC",
		"clientdata",
		"seenCounts",
		"loadSettingsForPlayer",
		"lastSearchTerm",
		"lastSortType",
	];
	for (const key of orderedSettings) {
		const id = `farchievements.${key}`;
		const setting = game.settings.settings.get(id);
		if (!setting) continue;
		game.settings.settings.delete(id);
		game.settings.settings.set(id, setting);
	}

});
window.FarchievementsApplication ??= globalThis.foundry?.applications?.api?.ApplicationV2 ?? globalThis.foundry?.applications?.api?.Application;
window.FarchievementsFormApplication ??= globalThis.foundry?.applications?.api?.ApplicationV2 ?? globalThis.foundry?.applications?.api?.Application;

class FarchievementsDialogV2 extends (globalThis.foundry?.applications?.api?.DialogV2 ?? class {}) {
	constructor(data = {}, options = {}) {
		const translatedButtons = Object.entries(data.buttons ?? {}).map(([action, button]) => ({
			action,
			label: button.label ?? action,
			icon: typeof button.icon === "string" ? button.icon.replace(/<[^>]*>/g, "").trim() : undefined,
			default: data.default === action,
			callback: button.callback
		}));
		const dialogOptions = {
			...options,
			classes: [...(options.classes ?? [])],
			window: {
				...(options.window ?? {}),
				title: data.title ?? options.window?.title,
				resizable: options.resizable ?? options.window?.resizable ?? false,
				contentClasses: [...(options.window?.contentClasses ?? [])]
			}
		};
		dialogOptions.content = data.content ?? "";
		dialogOptions.buttons = translatedButtons;
		if (data.render) dialogOptions.render = data.render;
		super(dialogOptions);
		this._farchievementsRenderCallback = data.render;
		this._farchievementsCloseCallback = data.close;
	}

	async _onRender(context, options) {
		await super._onRender(context, options);
		if (typeof this._farchievementsRenderCallback === "function") {
			this._farchievementsRenderCallback(this.window?.content ?? this.element, this);
		}
	}

	async _onClose(options) {
		if (typeof this._farchievementsCloseCallback === "function") {
			try { this._farchievementsCloseCallback(this.window?.content ?? this.element, this); } catch (error) { console.error("Farchievements | Dialog close callback failed", error); }
		}
		return super._onClose(options);
	}
}
window.FarchievementsDialogV2 ??= FarchievementsDialogV2;
class Achievements {
	static getSetting(key, fallback) {
		try {
			return game.settings.get('farchievements', key);
		} catch (error) {
			return fallback;
		}
	}

	static registerSettingsMenu() {
		if (game.settings.menus.has("farchievements.openAchievements")) return true;
		try {
			game.settings.registerMenu('farchievements', 'openAchievements', {
				name: game.i18n.localize('Farchievements.Achievements'),
				label: game.i18n.localize('Farchievements.Achievements'),
				hint: 'Farchievements.Settings.GameSettingsButton.Hint',
				icon: 'fas fa-medal',
				type: FarchievementsSettingsMenu,
				restricted: false,
			});
			return true;
		} catch (error) {
			console.error("Farchievements | Failed to register settings menu", error);
			return false;
		}
	}

	static getDialogClass() {
		return window.FarchievementsDialogV2;
	}

	static getRootElement(html) {
		if (html instanceof HTMLElement) return html;
		if (html?.[0] instanceof HTMLElement) return html[0];
		if (html?.element instanceof HTMLElement) return html.element;
		if (html?.element?.[0] instanceof HTMLElement) return html.element[0];
		if (html?.window?.content instanceof HTMLElement) return html.window.content;
		return document;
	}

	static bindOpenButton(button) {
		if (!button || button.dataset.farchievementsBound === "true") return;
		button.dataset.farchievementsBound = "true";
		button.addEventListener("click", Achievements.initializeAchievements);
	}

	static getSidebarTabs() {
		const sidebar = Achievements.getRootElement(ui?.sidebar);
		return sidebar.querySelector(".tabs .flexcol")
			?? sidebar.querySelector(".tabs.flexcol")
			?? sidebar.querySelector("#sidebar-tabs")
			?? sidebar.querySelector("nav#sidebar-tabs")
			?? sidebar.querySelector("nav.tabs")
			?? sidebar.querySelector(".tabs")
			?? document.querySelector("#sidebar .tabs .flexcol")
			?? document.querySelector("#sidebar .tabs")
			?? document.querySelector("#sidebar-tabs")
			?? document.querySelector("#ui-right .tabs .flexcol")
			?? document.querySelector("#ui-right .tabs");
	}

	static getSidebarSettingsItem(tabs) {
		if (!tabs) return null;
		const settingsControl = tabs.querySelector("[data-tab='settings'], [data-tab='settings-sidebar'], [data-app='settings'], [aria-controls='settings']");
		if (!settingsControl) return null;
		const settingsItem = settingsControl.closest("li");
		return settingsItem?.parentElement === tabs ? settingsItem : settingsControl;
	}

	static placeSidebarButton(control, tabs) {
		if (!control || !tabs) return;
		const settingsItem = Achievements.getSidebarSettingsItem(tabs);
		if (settingsItem?.parentElement === tabs) {
			if (control.nextElementSibling !== settingsItem) tabs.insertBefore(control, settingsItem);
			return;
		}

		const collapseItem = tabs.querySelector(".collapse")?.closest("li") ?? tabs.querySelector(".collapse");
		if (collapseItem?.parentElement === tabs) tabs.insertBefore(control, collapseItem);
		else if (control.parentElement !== tabs) tabs.append(control);
	}

    static addChatControl() {
		const existing = document.getElementById("farchievements-sidebar-button") ?? document.getElementById("achievements-button")?.closest("button,label,a");
		if (!Achievements.getSetting('EnableSidebarButton', true)) {
			existing?.closest("#farchievements-sidebar-item")?.remove();
			existing?.remove?.();
			return;
		}

		const tabsFlexcol = Achievements.getSidebarTabs();
		if (existing) {
			Achievements.bindOpenButton(existing);
			Achievements.placeSidebarButton(existing.closest("#farchievements-sidebar-item") ?? existing, tabsFlexcol);
			return;
		}

		if (!tabsFlexcol) return;

		const settingsItem = Achievements.getSidebarSettingsItem(tabsFlexcol);
		const useListItem = settingsItem?.tagName === "LI" || ["UL", "OL"].includes(tabsFlexcol.tagName) || Array.from(tabsFlexcol.children).some(child => child.tagName === "LI");
		const tableWrapper = useListItem ? document.createElement("li") : null;
		if (tableWrapper) tableWrapper.id = "farchievements-sidebar-item";
		let tableNode = document.createElement("button");
		tableNode.id = "farchievements-sidebar-button";
		tableNode.type = "button";
		tableNode.className = "AchievmentButtonLabelV13 ui-control plain icon fas fa-medal achievements-button";
		tableNode.title = game.i18n.localize('Farchievements.Achievements');
		tableNode.setAttribute("aria-label", game.i18n.localize('Farchievements.Achievements'));
		tableNode.dataset.tooltip = game.i18n.localize('Farchievements.Achievements');
		tableNode.innerHTML = `<i id="achievements-button" class="fas fa-medal achievements-button" style="display:none;"></i>`;
		Achievements.bindOpenButton(tableNode);
		if (tableWrapper) tableWrapper.append(tableNode);
		Achievements.placeSidebarButton(tableWrapper ?? tableNode, tabsFlexcol);
	}
	static addSettingsButton(html) {
		if (!Achievements.getSetting('GameSettingsButton', true)) return;

		const root = Achievements.getRootElement(html);
		const settingsContainer = root.querySelector("#settings-game")
			?? root.querySelector(".settings.flexcol")
			?? root.querySelector("#settings")
			?? root.querySelector("[data-tab='settings']")
			?? root.querySelector("[data-application-part='settings']")
			?? root.querySelector(".settings")
			?? document.querySelector("#settings-game")
			?? document.querySelector(".settings.flexcol")
			?? document.querySelector("#settings")
			?? document.querySelector("[data-tab='settings']")
			?? document.querySelector("[data-application-part='settings']")
			?? document.querySelector(".settings")
			?? Achievements.getRootElement(ui?.sidebar?.children?.get?.("settings"));

		if (!settingsContainer) return;

		const existing = settingsContainer.querySelector(".farchievements-open-button");
		if (existing) {
			Achievements.bindOpenButton(existing);
			return;
		}

		const button = document.createElement("button");
		if (!document.getElementById("SettingsAchievementsButton")) button.id = "SettingsAchievementsButton";
		button.className = "farchievements-open-button";
		button.type = "button";
		button.dataset.action = "farchievements";
		button.innerHTML = `<i class="fa-solid fa-medal" inert></i> ${game.i18n.localize('Farchievements.Achievements')}`;

		settingsContainer.appendChild(button);
		Achievements.bindOpenButton(button);
	}
	static async setDefaultAchievementView() {
		const defaultPlayer = game.user.isGM ? "" : game.user.id;
		if (game.settings.get('farchievements', 'loadSettingsForPlayer') !== defaultPlayer) {
			await game.settings.set('farchievements', 'loadSettingsForPlayer', defaultPlayer);
		}
	}
    static async initializeAchievements(event, options = {}) {
		event?.preventDefault?.();
		event?.stopPropagation?.();
		if (!options.preserveSelectedPlayer) await Achievements.setDefaultAchievementView();
        if (Achievements.AchievementsScreen === undefined) {
            Achievements.AchievementsScreen = new AchievementsScreen();
        }
        return Achievements.AchievementsScreen.openDialog();
    }
}
class AchievementsScreen extends window.FarchievementsApplication {
	static DEFAULT_OPTIONS = {
		id: "farchievements-achievements-screen",
		classes: ["achievementsscreen-window", "resizable"],
		position: { width: 1050, height: 630, top: 200, left: Math.max(20, (window.innerWidth / 2) - 510) },
		window: {
			title: "Farchievements",
			resizable: true,
			contentClasses: ["resizable"]
		}
	};

	async _renderHTML(context, options) {
		const templatePath = "modules/farchievements/AchievementsScreen.html";
		const templateData = {
			data: [],
			title: "Farchievements"
		};
		return foundry.applications.handlebars.renderTemplate(templatePath, templateData);
	}

	_replaceHTML(result, content, options) {
		$(content).html(result);
	}

	async _onRender(context, options) {
		await super._onRender(context, options);
		const root = this.window?.content ?? this.element;
		if (!root) return;
		const script = root.querySelector("#AchievementScript");
		if (script?.textContent) {
			try {
				window.eval(script.textContent);
			} catch (error) {
				console.error("Farchievements | Failed to initialise achievements window script", error);
			}
		}
		root.querySelectorAll("script").forEach(element => element.remove());
	}

	activateListeners(html) {
		const root = Achievements.getRootElement(html);
		root.querySelector('.SyncAch')?.addEventListener('click', () => ui.notifications.notify("SYNC"));
	}

	async _onClose(options) {
		const floatingBar = document.querySelector('body > .editmodebar.editmodebar-open');
		if (floatingBar) floatingBar.remove();
		return super._onClose(options);
	}

	openDialog() {
		try {
			if (this.rendered) this.close();
			return this.render({ force: true });
		} catch (error) {
			console.error("Farchievements | Failed to open achievements window", error);
			ui.notifications.error('Farchievements | ' + game.i18n.localize('Farchievements.Notification.OpenFailed'));
		}
	}
}
window.FarchievementsSettingsMenu ??= class extends window.FarchievementsFormApplication {
	static DEFAULT_OPTIONS = {
		id: "farchievements-settings-menu",
		window: { frame: false, positioned: false }
	};

	render(force, options) {
		Achievements.initializeAchievements();
		game.settings.sheet?.close?.();
		return this;
	}

	async _renderHTML() {
		return document.createElement("div");
	}

	_replaceHTML(result, content) {
		content.replaceChildren(result);
	}
}
globalThis.FarchievementsSettingsMenu = window.FarchievementsSettingsMenu;
class AchievementSync{
	static animationRunId = 0;
	static activeSound = null;

	static sleep(ms){
	  return new Promise(resolve => setTimeout(resolve, ms));
	}

	static stopSound(sound) {
		if (!sound) return;
		if (typeof sound.then === "function") {
			sound.then(s => AchievementSync.stopSound(s)).catch(() => {});
			return;
		}

		try {
			sound.stop?.({ fade: 0, delay: 0, volume: 0 });
		} catch (error) {
			console.warn("Farchievements | Audio stop failed:", error);
		}

		const element = sound.element ?? sound.sound?.element;
		if (element) {
			element.pause?.();
			element.currentTime = 0;
			element.src = "";
			element.load?.();
		}
	}

	static stopActiveBanner() {
		if (AchievementSync.activeSound) {
			AchievementSync.stopSound(AchievementSync.activeSound);
			AchievementSync.activeSound = null;
		}

		const banner = document.getElementById("FoundryAchievements");
		if (banner) {
			banner.classList.forEach(c => { if (c.startsWith('banner-card-')) banner.classList.remove(c); });
		}

		const bar = document.getElementById("Achievementbar");
		if (bar) {
			bar.style.setProperty("display", "none");
			bar.style.setProperty("animation-name", "none");
			bar.style.removeProperty("animation-duration");
			bar.classList.forEach(c => { if (c.startsWith('banner-anim-')) bar.classList.remove(c); });
			void bar.offsetWidth;
		}
	}

	static ensureBannerElements() {
		let bar = document.getElementById("Achievementbar");
		let banner = document.getElementById("FoundryAchievements");
		if (bar && banner) return { bar, banner };

		const bannerStyle = 'top: -200px; background-position: center!important; display: flex; background-size: 100% 100% !important;';
		bar = document.createElement("div");
		bar.id = "Achievementbar";
		bar.className = "Achievementbar";
		bar.style.display = "none";
		bar.innerHTML = `<div id="FoundryAchievements" class="FoundryAchievementsBanner" style="${bannerStyle}"><img id="AchievementIMG" class="AchievementIMG" src="modules/farchievements/assets/icons/standardIcon.PNG"></img><p class="AchievementText"><label class="AchievementTextLabel">${game.i18n.localize('Farchievements.NewAchievement')}</label> (${game.i18n.localize('Farchievements.Achievement')}) </p><i class="Shiny"></i></div>`;
		document.body.appendChild(bar);
		return { bar, banner: document.getElementById("FoundryAchievements") };
	}

	static seenKey() {
		return `${game.world.id}.${game.userId}`;
	}

	static readAllSeen() {
		try { return JSON.parse(game.settings.get('farchievements', 'seenById')) || {}; } catch (error) { return {}; }
	}

	static writeSeen(seen) {
		const all = AchievementSync.readAllSeen();
		all[AchievementSync.seenKey()] = seen;
		return game.settings.set('farchievements', 'seenById', JSON.stringify(all));
	}

	// First run after the change to ids: translate what had been remembered by name.
	static seenFromNames(achievements) {
		const names = new Set((game.settings.get('farchievements', 'clientdata') || "").split("||||%%%||||"));
		let counts = {};
		try { counts = JSON.parse(game.settings.get('farchievements', 'seenCounts'))?.[AchievementSync.seenKey()] ?? {}; } catch (error) {}
		const seen = {};
		for (const achievement of achievements) {
			if (names.has(achievement.name) && Achievement.countFor(achievement, game.userId)) seen[achievement.id] = counts[achievement.name] ?? 1;
		}
		return seen;
	}

	static markSeen(ids) {
		const achievements = JSON.parse(game.settings.get('farchievements', 'achievementdataNEW'));
		const seen = AchievementSync.readAllSeen()[AchievementSync.seenKey()] ?? {};
		for (const id of ids) {
			const achievement = achievements.find(entry => entry.id === id);
			if (achievement) seen[id] = Achievement.countFor(achievement, game.userId);
		}
		return AchievementSync.writeSeen(seen);
	}

	static async PlayAnimation(achievementIds) {
		const runId = ++AchievementSync.animationRunId;
		AchievementSync.stopActiveBanner();

		await AchievementSync.markSeen(achievementIds);
		
		let AchievementList = JSON.parse(game.settings.get('farchievements', 'achievementdataNEW'));
	
		let showPopup = game.settings.get('farchievements', 'EnableAchievementPopup');
		let disableBanner = game.settings.get('farchievements', 'DisableAchievementBanner');
		
		for (let i = 0; i < achievementIds.length; i++) {
			await AchievementSync.sleep(100);
			if (runId !== AchievementSync.animationRunId) return;
	
			let AchievementToGain = AchievementList.find(ach => ach.id === achievementIds[i]);
			if (AchievementToGain == null) continue;
	
			displayMyNewAchievementInChat(AchievementToGain.name);
	
			// Show Popup if enabled
			if (showPopup) {
				Farchievements.DisplayAchievementPopup(AchievementToGain.name);
			}
	
			// Skip banner if disabled
			if (disableBanner) continue;
			AchievementSync.stopActiveBanner();
			const { bar: achievementBar, banner: achievementBanner } = AchievementSync.ensureBannerElements();
	
			// Banner animation logic — prefer per-achievement override, fallback to global default.
			let name = AchievementToGain.name;
			let icon = AchievementToGain.image || game.settings.get('farchievements', 'standarticon');
			let anim = AchievementToGain.bannerAnimation || game.settings.get('farchievements', 'bannerAnimation');
			const _animMeta = (Farchievements && Farchievements.getBannerAnimMeta)
				? Farchievements.getBannerAnimMeta(anim)
				: { dur: 13, preDelay: 0, sound: 'stinger' };
			let dur = _animMeta.dur;
	
			const times = Achievement.countFor(AchievementToGain, game.userId);
			const suffix = times > 1 ? ` ×${times}` : "";
			achievementBanner.querySelector(".AchievementText").innerHTML = `<label class="AchievementTextLabel">${farchievementsSettingText("achpretext")}</label>` + name + suffix;
			achievementBanner.querySelector("#AchievementIMG").src = icon;
	
			if (AchievementToGain.glowing)
				achievementBanner.classList.add('glowingAch');
			else
				achievementBanner.classList.remove('glowingAch');
	
			// Swap per-animation style variant on the banner
			achievementBanner.classList.forEach(c => { if (c.startsWith('banner-style-') || c.startsWith('banner-card-')) achievementBanner.classList.remove(c); });
			achievementBanner.classList.add('banner-style-' + anim);
			achievementBar.classList.forEach(c => { if (c.startsWith('banner-anim-')) achievementBar.classList.remove(c); });
			achievementBar.classList.add('banner-anim-' + anim);

			achievementBar.style.setProperty("animation-name", anim);
			achievementBar.style.setProperty("animation-duration", `${dur}s`);
			
			let sound = (_animMeta.sound === 'sound') ? 'achievementSound' : 'achievementStinger';
			let volume = (_animMeta.sound === 'sound') ? 'achievementSoundVolume' : 'achievementStingerVolume';
			const _audio = foundry?.audio?.AudioHelper ?? globalThis.AudioHelper;
			try {
				const soundResult = _audio?.play?.({ src: game.settings.get('farchievements', sound), volume: game.settings.get('farchievements', volume), autoplay: true, loop: false }, false);
				AchievementSync.activeSound = soundResult;
				Promise.resolve(soundResult).then(playedSound => {
					if (runId !== AchievementSync.animationRunId) {
						AchievementSync.stopSound(playedSound);
						return;
					}
					AchievementSync.activeSound = playedSound;
				}).catch(err => console.warn("Farchievements | Audio playback failed:", err));
			} catch (err) {
				console.warn("Farchievements | Audio playback failed:", err);
			}
	
			if (_animMeta.preDelay) await AchievementSync.sleep(_animMeta.preDelay);
			if (runId !== AchievementSync.animationRunId) return;
			achievementBar.style.setProperty("display", "flex");
	
			if (game.modules.get('confetti')?.active === true && game.settings.get('farchievements', 'EnableConfettiSupport')) {
				for (let c = 0; c < 3; c++) {
					await AchievementSync.sleep(500);
					if (runId !== AchievementSync.animationRunId) return;
					const strength = window.confetti.confettiStrength.high;
					const shootConfettiProps = window.confetti.getShootConfettiProps(strength);
					window.confetti.handleShootConfetti(shootConfettiProps);
				}
			} else {
				await AchievementSync.sleep(dur * 1000);
				if (runId !== AchievementSync.animationRunId) return;
			}
			achievementBar.style.setProperty("display", "none");
			AchievementSync.activeSound = null;
		}
	}
	static SyncAchievements(skip = null, start = false){
		if(game.user.isGM){
			if(!game.ready) return; //IF GAME IS READY, ELSE CHANGES WOULDN'T BE SAVED
			//CHECK FOR NEW USERS
			if(document.getElementById('SyncAchUnsaved') != null){
				document.getElementById('SyncAchUnsaved').id = "SyncAch";
			}
			return;
		}
		else{//IF USER IS PLAYER
			//PLAY EVERY OWNED ACHIEVEMENT (OR REPETITION) NOT SHOWN YET, TRACKED BY ID
			let AchievementList = JSON.parse(game.settings.get('farchievements', 'achievementdataNEW') || '[]');
			// Wait until the GM's client has numbered the achievements.
			if (AchievementList.some(achievement => !Number.isInteger(achievement.id))) return;
			const seen = AchievementSync.readAllSeen()[AchievementSync.seenKey()] ?? AchievementSync.seenFromNames(AchievementList);
			const AchievementsToPlay = [];

			for (const achievement of AchievementList) {
				const count = Achievement.countFor(achievement, game.userId);
				if (!count) delete seen[achievement.id];
				else if (!(achievement.id in seen) || (achievement.repeatable && count > seen[achievement.id])) AchievementsToPlay.push(achievement.id);
				else seen[achievement.id] = count;
			}
			AchievementSync.writeSeen(seen);
			if(AchievementsToPlay.length){
				let amount = AchievementsToPlay.length;
				if(skip == true){
					AchievementSync.markSeen(AchievementsToPlay);
					return;
				}
				if(start && amount > 0){
					const DialogClass = Achievements.getDialogClass();
					if (!DialogClass) {
						AchievementSync.PlayAnimation(AchievementsToPlay);
						return;
					}
					let d = new DialogClass({
						title: `${game.i18n.localize('Farchievements.Html.SanitySaver.Title')}`,
						content: `${game.i18n.localize('Farchievements.Html.SanitySaver.Body1')} ` + amount + `${game.i18n.localize('Farchievements.Html.SanitySaver.Body2')}`,
						buttons: {
							one: {
								icon: '<i class="fas fa-check"></i>',
								label: `${game.i18n.localize('Farchievements.Html.SanitySaver.ButtonSeeAll')}`,
								callback: () => AchievementSync.PlayAnimation(AchievementsToPlay)
							},
							two: {
								icon: '<i class="fas fa-times"></i>',
								label: `${game.i18n.localize('Farchievements.Html.SanitySaver.ButtonSkip')}`,
								callback: () => {
									AchievementSync.markSeen(AchievementsToPlay);
								}
							}
						}
					});
					d.render(true);
				}
				else{
					AchievementSync.PlayAnimation(AchievementsToPlay);
				}
			}
			//PLAY LIST AS ANIMATION 
				if(document.getElementById("AchievementScript")!= null)//IF USER IS ON THE ACHIEVEMENTSSCREEN, RELOAD IT
					document.getElementById("AchievementScript").onclick();
		}
	}
}
Hooks.on('renderSceneNavigation', async function() {
        Achievements.addChatControl();
		let style = await game.settings.get("farchievements", "bannerBackground");
		let banner = "";
		
		if(style != "")
			banner = "background: url("+style+")!important;";
		
		let bannerstyle = 'top: -200px; '+banner+' background-position: center!important; display: flex;  background-size: 100% 100% !important;';
		var el = `<div id="Achievementbar" style="display: none;" class="Achievementbar"><div id="FoundryAchievements" class="FoundryAchievementsBanner" style="`+bannerstyle+`"><img id="AchievementIMG" class="AchievementIMG" src="modules/farchievements/assets/icons/standardIcon.PNG"></img><p class="AchievementText"><label class="AchievementTextLabel">${game.i18n.localize('Farchievements.NewAchievement')}</label> (${game.i18n.localize('Farchievements.Achievement')}) </p><i class="Shiny"></i></div></div>`;
		document.getElementById("notifications").innerHTML = el;
});
Hooks.on('renderSidebar', function() {
	Achievements.addChatControl();
});

Hooks.on('createChatMessage', async (chatMessage) => {
    if (!game.user.isGM) return;
    // With several GMs connected only one may count the roll.
    if (game.users.activeGM && game.users.activeGM.id !== game.user.id) return;

    if (chatMessage.rolls && chatMessage.rolls.length > 0) {

        const rollData = chatMessage.rolls[0];
        const rolledValue = rollData.total;

        // Foundry V14: ChatMessage.author identifies the user who made the roll.
        const userId = typeof chatMessage.author === "string"
            ? chatMessage.author
            : chatMessage.author?.id
              ?? (typeof chatMessage.user === "string" ? chatMessage.user : chatMessage.user?.id);

        if (!userId) {
            console.warn("Farchievements | Could not determine the user who made the roll.", chatMessage);
            return;
        }


        let achievementList;
        try {
            achievementList = JSON.parse(game.settings.get('farchievements', 'achievementdataNEW'));
        } catch (err) {
            console.error("Farchievements | Could not parse achievement data.", err);
            return;
        }

        if (!Array.isArray(achievementList)) return;

        let hasAchievementUpdated = false;
        let hasChainReset = false;

        achievementList.forEach((achievementData, achievementIndex) => {
            if (achievementData.progressType !== 'dice' && achievementData.progressType !== 'diceChain') return;


            // Copy every stored field, so none is lost when saving.
            const achievement = Object.assign(new Achievement(), achievementData);

            // Normalize malformed legacy data in memory.
            achievement.players ??= [];
            achievement.seenBy ??= [];
            achievement.playerDates ??= {};
            achievement.playerProgress ??= {};

            if (!rollData.formula.includes(String(achievement.diceType))) return;

            // Owned and not repeatable (or already at its maximum): nothing to do.
            if (!achievement.canEarn(userId)) return;


            const condition = achievement.progressRequired;
            const targetValue = parseInt(String(condition).replace(/^[<>]/, '').trim());

            const matchesCondition = String(condition).startsWith('<')
                ? rolledValue < targetValue
                : String(condition).startsWith('>')
                    ? rolledValue > targetValue
                    : rolledValue === targetValue;

            if (achievement.progressType === 'dice') {

                if (matchesCondition) {
                    achievement.earn(userId);
                    achievementList[achievementIndex] = achievement;
                    hasAchievementUpdated = true;
                }
            } else if (achievement.progressType === 'diceChain') {

                const previousProgress = achievement.getProgress(userId);
                const previousCount = achievement.getCount(userId);
                achievement.addProgress(userId, matchesCondition, true);

                // addProgress awards the achievement when the required chain is complete.
                if (achievement.getCount(userId) > previousCount) {
                    achievementList[achievementIndex] = achievement;
                    hasAchievementUpdated = true;
                } else if (matchesCondition) {
                    // Persist chain progress even before completion.
                    achievementList[achievementIndex] = achievement;
                    hasAchievementUpdated = true;
                } else if (previousProgress > 0) {
                    // A failed roll breaks the chain: persist the reset.
                    achievementList[achievementIndex] = achievement;
                    hasChainReset = true;
                }
            }
        });

        if (hasAchievementUpdated || hasChainReset) {
            await farchievementsSave(achievementList);
        }

        if (hasAchievementUpdated) SendSyncMessage();
    }
});

Hooks.on('ready', async function() {
	//START MIGRATION
	if(game.user.isGM && game.settings.get('farchievements', 'achievementdataNEW') == ""){
		await Farchievements.MigrateAchievements();
	}
	// Bring data saved by earlier versions up to date.
	if(game.user.isGM && (!game.users.activeGM || game.users.activeGM.id === game.user.id)){
		await farchievementsUpdateAssetPaths();
	}
	//sync achievements
	if(!game.user.isGM)
		AchievementSync.SyncAchievements(game.settings.get('farchievements', 'showAchOnStartup'), true);
});
Hooks.on('renderSettings', function(app, html) {
	Achievements.addSettingsButton(html);
	if(game.user.isGM){
		function WaitForReady(){
			let x = 0.1;  // 0.1 seconds
			// Do your thing here
			if(game.ready == true){
				AchievementSync.SyncAchievements();
			}
			else
			setTimeout(WaitForReady, x*1000);
		}
		WaitForReady();
	}
});
Hooks.on('renderSettingsConfig', function(app, html) {
	Achievements.addSettingsButton(html);
});
Hooks.on("createChatMessage", async function (message){
	if(message.content.includes('Achievements Synced'))
	AchievementSync.SyncAchievements();

if(message.content.includes("Farchievements-SyncRequest")){
	if(!game.user.isGM)return;
	let NAME = message.content.split("|")[1];
	let ACHIEVMENTNAME = message.content.split("|")[2];
	//==========================================
	let achData = game.settings.get('farchievements', 'achievementdata').split(';;;');
	let dataArray = game.settings.get('farchievements', 'clientdataSYNC').split("||");
	let Player, achievementID, dataArrayPlayer, toSYNC, PID;
	if(NAME != "")
	Player = game.users.getName(NAME);
	else{
	Player = game.user;
	}
	if(Player == null){
		ui.notifications.error(game.i18n.localize('Farchievements.Notification.Prefix') + game.i18n.localize('Farchievements.Notification.UserDoesNotExist'));
		return;
	}
	PID = dataArray.indexOf(dataArray.filter(entry => entry.includes(Player.id))[0]);
	achievementID = achData.filter(entry => entry.split("////")[0].includes(ACHIEVMENTNAME))[0][0];
	if(dataArray[PID] == "" || dataArray[PID] == null){ // IF NO DATA YET
				dataArrayPlayer = game.users._source[PID].id + ":" + achievementID + ",";
				dataArray[PID] = dataArrayPlayer;
				toSYNC = dataArray.join("||");
				//await game.settings.set('farchievements', 'clientdataSYNC', toSYNC);

				return;
	}
	else{
		dataArrayPlayer = dataArray[PID].split(":")[0] + ":" + dataArray[PID].split(":")[1] + achievementID + ",";
		dataArray[PID] = dataArrayPlayer;
		toSYNC = dataArray.join("||");
	}
	await game.settings.set('farchievements', 'clientdataSYNC', toSYNC);

	ChatMessage.create({
		user : game.user.id,
		content: 'Achievements Synced',
		blind: false,
		whisper : game.users.filter(u => u.isGM).map(u => u.id)
	});
	ui.notifications.notify(game.i18n.localize('Farchievements.AchievementsSynced'));
	AchievementSync.SyncAchievements();
}});
window.farchievements_DEBUG_Reset_EVERYTHING = async function resetSettings(){
	if(!game.user.isGM) return;
	await game.settings.set('farchievements', 'achievementdata', "1:::Mounted////systems/dnd5e/icons/items/inventory/horseshoe.jpg////Acquire a mount.;;;2:::Translator////systems/dnd5e/icons/items/inventory/note-scroll.jpg////Act as the party translator.;;;3:::Argumenter////systems/dnd5e/icons/items/inventory/monster-beak.jpg////Argue with the DM over a dice roll.;;;4:::Bitte, Bitte Papa////systems/dnd5e/icons/items/inventory/runestone-dwarven.jpg////Ask a deity for a favor.;;;5:::Hardmode////icons/skills/wounds/injury-eyes-blood-red-pink.webp////Be deaf and blind simultaneously.;;;6:::You have no power here////systems/dnd5e/icons/skills/blood_12.jpg////Be ignored by the DM when citing rules.;;;7:::Special////systems/dnd5e/icons/skills/green_27.jpg////Be the only person to roll 20 at a session;;;8:::Actor////systems/dnd5e/icons/skills/emerald_07.jpg////Beat a performance check while in disguise;;;9:::Deiety////systems/dnd5e/icons/skills/yellow_13.jpg////Become deified.;;;10:::Brute////icons/magic/earth/barrier-stone-brown-green.webp////Burst through a wall.;;;11:::Ouch////https://assets.forge-vtt.com/5fa2d7054f8a4cf1b34c8a38/Icons/spellbook_page1/SpellBook08_13.png////Reach 0 HP twice in 1 encounter.;;;12:::Amazing Roleplayer////icons/skills/social/diplomacy-peace-alliance.webp////Roleplay your character exceptionally.;;;13:::(Un)advantage////icons/magic/control/voodoo-doll-pain-damage-purple.webp////Roll 2 1’s on an advantaged roll.;;;14:::Lucky////icons/magic/light/projectile-flare-blue.webp////Roll 2 20’s in a row.;;;15:::Never tell me the odds////icons/magic/control/buff-luck-fortune-clover-green.webp////Roll 2 20’s on a disadvantaged roll.;;;16:::Strongest in the Land////icons/skills/melee/unarmed-punch-fist.webp////Have a strength score over 20.;;;17:::Fastest in the Land////icons/magic/lightning/bolt-strike-cloud-gray.webp////Have a dexterity score over 20.;;;18:::Toughest in the Land////icons/magic/earth/strike-fist-stone-light.webp////Have a constitution score over 20.;;;19:::Smartest in the Land////icons/magic/control/silhouette-hold-beam-blue.webp////Have a intelligence score over 20.;;;20:::Wisest in the Land////icons/magic/nature/tree-elm-roots-brown.webp////Have a wisdom score over 20.;;;21:::The most Charming in the Land////icons/magic/unholy/strike-body-explode-disintegrate.webp////Have a charisma score over 20.;;;22:::I've nothing left to lose...////icons/magic/death/undead-skeleton-deformed-red.webp////...so the only path to choose is twisted. Be the sole survivor of a TPK;;;23:::Necromancer////icons/commodities/bones/bones-dragon-grey.webp////Raise the dead.;;;24:::Lorax////https://c.tenor.com/BzpCcZbxOAIAAAAd/lorax-the-lorax.gif////Speak for the trees;;;");
	await game.settings.set('farchievements', 'achievementdataNEW',"");
	await game.settings.set('farchievements', 'clientdataSYNC',"");
	await game.settings.set('farchievements', 'clientdata', "");
	await game.settings.set('farchievements', 'seenById', "{}");
}
window.farchievements_DEBUG_Reset_PlayerAchievements = async function resetPlayers(){
	if(!game.user.isGM) return;
	await game.settings.set('farchievements', 'clientdataSYNC',"");
	await game.settings.set('farchievements', 'clientdata', "");
	await game.settings.set('farchievements', 'seenById', "{}");
	location.reload();
}
//PUBLICLY ACCESSIBLE FUNCTIONS		
window.Farchievements = class Farchievement{
	static Open (){
		$("#SettingsAchievementsButton").click()
	}
	static Render (){
		$("#SettingsAchievementsButton").click()
	}
	// Names based shortcuts over Award and Revoke (macros.js).
	static async AddAchievement(AchievementName, PlayerName){
		const player = game.users.getName(PlayerName);
		if (!player) return void ui.notifications.warn('Farchievements | ' + game.i18n.localize('Farchievements.Notification.CheckPlayer'));
		return window.Farchievements.Award(AchievementName, player.id);
	}
	static async RemoveAchievement(AchievementName, PlayerName) {
		const player = game.users.getName(PlayerName);
		if (!player) return void ui.notifications.warn('Farchievements | ' + game.i18n.localize('Farchievements.Notification.CheckPlayer'));
		return window.Farchievements.Revoke(AchievementName, player.id, { all: true });
	}
	static async MigrateAchievements(){
		await ui.notifications.notify('Farchievements | ' + game.i18n.localize('Farchievements.Notification.MigrationStart'));
		await game.settings.set('farchievements', 'currentPage', 1);
		let oldData = game.settings.get('farchievements', 'achievementdata');
		let oldDataArr = oldData.split(";;;");
		let oldClientData = game.settings.get('farchievements', 'clientdataSYNC');
		let oldClientDataArr = oldClientData.split("||");
		let newData = "";
		let AchievementList = [];
		for(let i = 0; i < oldDataArr.length -1; i++){//FOR EVERY OLD ACHIEVEMENT
			//constructor: name, description, image, players
			let playerslist = [];
			if(oldClientData != ""){
				for(let j = 0; j < oldClientDataArr.length -1; j++){//FOR EVERY CLIENT
					if(oldClientDataArr[j] == "")continue;
					if(oldClientDataArr[j].split(":")[1] == "")continue;
					
					let clientAchArray = oldClientDataArr[j].split(":")[1].split(",");
					for(let k = 0; k < clientAchArray.length-1; k++){//FOR EVERY ENTRY IN THE CLIENT ACHIEVEMENTS LIST
						if(clientAchArray[k] == i){
							playerslist.push(oldClientDataArr[j].split(":")[0]);
						}
					}
				}
			}
			
			let newAch = new Achievement(oldDataArr[i].split(":::")[1].split("////")[0], oldDataArr[i].split("////")[2], oldDataArr[i].split("////")[1], playerslist);
			if(AchievementList.find(ach => ach.name == newAch.name)){
				var number = AchievementList.filter(ach => ach.name.includes(newAch.name)).length
				newAch.name += "("+number+")"
			}
			AchievementList.push(newAch);
		}
		let data = JSON.stringify(AchievementList);
		//let TestData = JSON.parse(data);
		await farchievementsSave(data);
		await ui.notifications.notify('Farchievements | ' + game.i18n.localize('Farchievements.Notification.MigrationDone'));

	}
	static async debugAchievements(){
		return JSON.parse(game.settings.get('farchievements', 'achievementdataNEW'));
	}
}
// Per-animation timing & sound preference (dur in seconds, preDelay in ms).
window.Farchievements.getBannerAnimMeta = function (anim) {
    const table = {
        slidein:         { dur: 13, preDelay: 1800, sound: 'stinger' },
        fadeOut:         { dur: 5,  preDelay: 0,    sound: 'sound'   },
        xboxPop:         { dur: 4.8, preDelay: 0,   sound: 'sound'   },
        psTrophy:        { dur: 6,  preDelay: 0,    sound: 'sound'   },
        darkSouls:       { dur: 9,  preDelay: 400,  sound: 'stinger' },
        cyberpunkGlitch: { dur: 6,  preDelay: 0,    sound: 'stinger' },
        skyrimReveal:    { dur: 7,  preDelay: 0,    sound: 'stinger' },
    };
    return table[anim] || table.slidein;
};

window.Farchievements.DisplayAchievementPopup = function (achievementName, playerId = "") {
    let achievementList = JSON.parse(game.settings.get('farchievements', 'achievementdataNEW'));
    let achievement = achievementList.find(ach => ach.name === achievementName);
    
    if (!achievement) {
        ui.notifications.warn('Farchievements | ' + game.i18n.format('Farchievements.Notification.NotFound', { name: achievementName }));
        return;
    }

    // If a playerId is provided, check if they are in the achievement's players list
    let player = playerId ? game.users.get(playerId) : game.user;
    if (!player) {
        ui.notifications.warn('Farchievements | ' + game.i18n.format('Farchievements.Notification.PlayerNotFound', { id: playerId }));
        return;
    }

    // Players may only open achievements they own; the GM may open any.
    if (!game.user.isGM && !achievement.players?.includes(game.user.id)) {
        ui.notifications.warn('Farchievements | ' + game.i18n.format('Farchievements.Notification.DoesNotHave', { player: player.name }));
        return;
    }

    let receivedDate = achievement.playerDates?.[player.id] ? new Date(achievement.playerDates[player.id]) : null;
    let formattedDate = receivedDate
        ? receivedDate.toLocaleString(game.i18n.lang, { dateStyle: 'medium', timeStyle: 'short' })
        : null;

    let popupContent = `
        <div class="farchievements-popup" style="
            position: relative; 
            text-align: center; 
            padding: 20px; 
            border-radius: 10px;
            background: url('${achievement.image}') center/cover no-repeat;
            border: 3px solid ${achievement.color};
        ">
            <div style="
                position: absolute;
                top: 0;
                left: 0;
                width: 100%;
                height: 100%;
                background: rgb(0 0 0 / 84%);
                backdrop-filter: blur(15px);
                border-radius: 10px;
            "></div>
            <img class="farchievements-popup-img" src="${achievement.image}" alt="${achievement.name}" style="
                width: 100px; 
                height: 100px; 
                display: block; 
                margin: auto; 
                border-radius: 10px; 
                border: 1px solid ${achievement.color};
                position: relative;
            ">
            <h2 class="farchievements-popup-title" style="
                margin-top: 10px; 
                color: ${achievement.color};
                position: relative;
            ">${achievement.name}</h2>
            <p class="farchievements-popup-description" style="
                margin-top: 5px; 
                color: white;
                position: relative;
            ">${achievement.description}</p>
            ${achievement.repeatable && Achievement.countFor(achievement, player.id) > 1 ? `
            <p class="farchievements-popup-times" style="margin-top: 10px; color: white; position: relative;"><b>${game.i18n.localize('Farchievements.Html.TimesEarned')}:</b> ${Achievement.countFor(achievement, player.id)}</p>` : ""}
            ${formattedDate ? `
            <p class="farchievements-popup-date" style="
                margin-top: 10px; 
                color: white;
                font-size: 0.9em;
                position: relative;
            "><b>${game.i18n.localize('Farchievements.Popup.Received')}:</b> ${formattedDate}</p>` : ""}
        </div>
    `;

	const DialogClass = Achievements.getDialogClass();
	if (!DialogClass) return;
    new DialogClass({
        title: game.i18n.localize('Farchievements.Popup.Title'),
        content: popupContent,
        buttons: {
            close: {
                label: game.i18n.localize('Farchievements.Popup.Close'),
                callback: () => {}
            }
        }
    }).render(true);
};


async function addAchievementFromCommand(achievementID, PID) {
			let cleanPlayerID = game.users.contents.indexOf(game.users.get(PID)) - 1;
			let dataPlayerID = cleanPlayerID; //++xathick
			let player = game.users.get(PID);
			let playerName = player.name;
			let clientdataSYNC = game.settings.get('farchievements', 'clientdataSYNC'); //GET DATA
			let dataArray = clientdataSYNC.split("||"); //DATA TO ARRAY
			let dataArrayPlayer; //DATA TO ARRAY
			let toSYNC;
			let index = 0;
			for (index; index < dataArray.length; index++) {
				if (dataArray[index].split(":")[0] == PID) {
					dataPlayerID = index;
				}
				game.settings.get('farchievements', 'clientdataSYNC').split("||");
			}
			if (dataArray[dataPlayerID] == "" || dataArray[dataPlayerID] == 'NULL') { // IF NO DATA YET ADD ACHIEVEMENT
				dataArrayPlayer = game.users.contents[dataPlayerID]._id + ":" + achievementID + ",";
				dataArray[dataPlayerID] = dataArrayPlayer; //++xathick
				toSYNC = dataArray.join("||");
				await game.settings.set('farchievements', 'clientdataSYNC', toSYNC);
				if (document.getElementById('AchPlayerNav').className == "AchPlayerNav") //CHECK FOR EDITING WITHIN NORMAL WINDOW
				{
					await game.settings.set('farchievements', 'loadSettingsForPlayer', PID);
					$('#achsyncnormalmode').append('<i id="SyncAch2" onclick="SendSyncMessage()" class="fas fa-sync achievementsettings" title="' + game.i18n.localize('Farchievements.Html.PushChangesNow') + '"></i>');
					loadAchievements();
				}
				else
					loadAchievementsEditMode();
				return;
			}

			if (dataArray[dataPlayerID].split(":")[1].includes(',' + "" + achievementID + ',')) { //DETECT EXISTING ACHIEVEMENT, SKIP REST
				ui.notifications.notify('Farchievements | ' + game.i18n.localize('Farchievements.Notification.AlreadyHas'));
				return;
			}
			else if (dataArray[dataPlayerID].split(":")[1].split(",")[0] == "" + achievementID) { //FIRST ACHIEVEMENT IN DATA? => CHECK AGAIN SPECIAL FORMATTING
				ui.notifications.notify('Farchievements | ' + game.i18n.localize('Farchievements.Notification.AlreadyHas'));
				return;
			}
			else if (dataArray[dataPlayerID].split(":")[1].split(",")[dataArray[dataPlayerID].split(":")[1].split(",")[0].length + 1] == "" + achievementID) { //LAST ACHIEVEMENT IN DATA? => SPECIAL FORMATTING
				let toReplace = achievementID + ",";//REPLACE FIRST ENTRY IN DATA
				var firstDataArray = dataArray[dataPlayerID].split(":")[1].split(",");
				firstDataArray.pop();
				dataArray[dataPlayerID] = dataArray[dataPlayerID].split(":")[0] + ":" + firstDataArray;
				toSYNC = dataArray.join("||");
			}
			else {//IF IT DOESN'T EXIST ON THIS PLAYER YET, ADD THE ACHIEVEMENT
				dataArrayPlayer = dataArray[dataPlayerID].split(":")[0] + ":" + dataArray[dataPlayerID].split(":")[1] + achievementID + ",";
				dataArray[dataPlayerID] = dataArrayPlayer;
				toSYNC = dataArray.join("||");
			}
			if (document.getElementById('SyncAchUnsaved') != null) {
				if (document.getElementById('SyncAchUnsaved').value == toSYNC) {
					document.getElementById('SyncAchUnsaved').id = "SyncAch";
					document.getElementById('SyncAch').value = "";
				}
			}
			if (document.getElementById('SyncAch') != null) {
				document.getElementById('SyncAch').value = toSYNC;
				document.getElementById('SyncAch').id = "SyncAchUnsaved";
			}

			await game.settings.set('farchievements', 'clientdataSYNC', toSYNC);
			SendSyncMessage();
			//RELOAD ANY OPEN WINDOW
			if(document.getElementById('AchPlayerNav') == null) return;
			if (document.getElementById('AchPlayerNav').className == "AchPlayerNav") //CHECK FOR EDITING WITHIN NORMAL WINDOW
			{
				await game.settings.set('farchievements', 'loadSettingsForPlayer', PID);
				$('#achsyncnormalmode').append('<i id="SyncAch2" onclick="SendSyncMessage()" class="fas fa-sync achievementsettings" title="' + game.i18n.localize('Farchievements.Html.PushChangesNow') + '"></i>');
				window.loadAchievements();
			}
			else
				window.loadAchievementsEditMode();
}
async function removeAchievementFromCommand(achievementID, PID) {
			let cleanPlayerID = game.users.contents.indexOf(game.users.get(PID)) - 1;
			let dataPlayerID = cleanPlayerID; //++xathick
			let player = game.users.get(PID);
			let playerName = player.name;
			let clientdataSYNC = game.settings.get('farchievements', 'clientdataSYNC'); //GET DATA
			let dataArray = clientdataSYNC.split("||"); //DATA TO ARRAY
			let dataArrayPlayer; //DATA TO ARRAY
			let toSYNC;
			let index = 0;
			for (index; index < dataArray.length; index++) {
				if (dataArray[index].split(":")[0] == PID) {
					dataPlayerID = index;
				}
				game.settings.get('farchievements', 'clientdataSYNC').split("||");
			}
			if (dataArray[dataPlayerID] == "" || dataArray[dataPlayerID] == 'NULL') { // IF NO DATA YET ADD ACHIEVEMENT
				dataArrayPlayer = game.users.contents[dataPlayerID]._id + ":" + achievementID + ",";
				dataArray[dataPlayerID] = dataArrayPlayer; //++xathick
				toSYNC = dataArray.join("||");
				await game.settings.set('farchievements', 'clientdataSYNC', toSYNC);
				if (document.getElementById('AchPlayerNav').className == "AchPlayerNav") //CHECK FOR EDITING WITHIN NORMAL WINDOW
				{
					await game.settings.set('farchievements', 'loadSettingsForPlayer', PID);
					$('#achsyncnormalmode').append('<i id="SyncAch2" onclick="SendSyncMessage()" class="fas fa-sync achievementsettings" title="' + game.i18n.localize('Farchievements.Html.PushChangesNow') + '"></i>');
					loadAchievements();
				}
				else
					loadAchievementsEditMode();
				return;
			}

			if (dataArray[dataPlayerID].split(":")[1].includes(',' + "" + achievementID + ',')) { //DETECT EXISTING ACHIEVEMENT, REMOVE IT
				let toReplace = achievementID + ",";//REPLACE FROM WITHIN DATA
				dataArrayPlayer = dataArray[dataPlayerID].split(":")[0] + ":" + dataArray[dataPlayerID].split(":")[1].replace(toReplace, "");
				dataArray[dataPlayerID] = dataArrayPlayer;
				toSYNC = dataArray.join("||");
			}
			else if (dataArray[dataPlayerID].split(":")[1].split(",")[0] == "" + achievementID) { //FIRST ACHIEVEMENT IN DATA?
				let toReplace = achievementID + ",";//REPLACE FIRST ENTRY IN DATA
				var firstDataArray = dataArray[dataPlayerID].split(":")[1].split(",");
				firstDataArray.shift();
				dataArray[dataPlayerID] = dataArray[dataPlayerID].split(":")[0] + ":" + firstDataArray;
				toSYNC = dataArray.join("||");
			}
			else if (dataArray[dataPlayerID].split(":")[1].split(",")[dataArray[dataPlayerID].split(":")[1].split(",")[0].length + 1] == "" + achievementID) { //LAST ACHIEVEMENT IN DATA?
				let toReplace = achievementID + ",";//REPLACE FIRST ENTRY IN DATA
				var firstDataArray = dataArray[dataPlayerID].split(":")[1].split(",");
				firstDataArray.pop();
				dataArray[dataPlayerID] = dataArray[dataPlayerID].split(":")[0] + ":" + firstDataArray;
				toSYNC = dataArray.join("||");
			}
			if (document.getElementById('SyncAchUnsaved') != null) {
				if (document.getElementById('SyncAchUnsaved').value == toSYNC) {
					document.getElementById('SyncAchUnsaved').id = "SyncAch";
					document.getElementById('SyncAch').value = "";
				}
			}
			if (document.getElementById('SyncAch') != null) {
				document.getElementById('SyncAch').value = toSYNC;
				document.getElementById('SyncAch').id = "SyncAchUnsaved";
			}

			await game.settings.set('farchievements', 'clientdataSYNC', toSYNC);
			SendSyncMessage();
			//RELOAD ANY OPEN WINDOW
			if(document.getElementById('AchPlayerNav') == null) return;
			if (document.getElementById('AchPlayerNav').className == "AchPlayerNav") //CHECK FOR EDITING WITHIN NORMAL WINDOW
			{
				await game.settings.set('farchievements', 'loadSettingsForPlayer', PID);
				$('#achsyncnormalmode').append('<i id="SyncAch2" onclick="SendSyncMessage()" class="fas fa-sync achievementsettings" title="' + game.i18n.localize('Farchievements.Html.PushChangesNow') + '"></i>');
				window.loadAchievements();
			}
			else
				window.loadAchievementsEditMode();
}
async function displayMyNewAchievementInChat(newAchievements){
	if(!game.settings.get('farchievements', 'chatMessage')) return;
	let AchievementList = JSON.parse(game.settings.get('farchievements', 'achievementdataNEW'));
	if (!Array.isArray(newAchievements)) {
		if(newAchievements != ""){
			if (newAchievements === "" || newAchievements === " ") return; // Skip empty or space strings
			let achievementData = AchievementList.find(x=>x.name == newAchievements);
			const times = Achievement.countFor(achievementData, game.userId);
			const suffix = times > 1 ? ` ×${times}` : "";
			let displayContent = '<p class="achGainedChatText">'+game.i18n.localize('Farchievements.Chat.Gained')+'</p>'+ '<div class="AchievementChatDisplay"><img class="chatAchImg" src="'+achievementData.image+'"></img><b class="achNameChatP">'+newAchievements+suffix+'<b/> </div>';

			ChatMessage.create({
				content: displayContent,
				blind: false,
			});
		}
        return;
    }

    newAchievements.forEach(achievement => {
        if (achievement === "" || achievement === " ") return; // Skip empty or space strings
		let achievementData = AchievementList.find(x=>x.name == achievement);
		let displayContent = '<p class="achGainedChatText">'+game.i18n.localize('Farchievements.Chat.Gained')+'</p>'+ '<div class="AchievementChatDisplay"><img class="chatAchImg" src="'+achievementData.image+'"></img><b class="achNameChatP">'+achievement+'<b/> </div>';

        ChatMessage.create({
            content: displayContent,
            blind: false,
        });
    });
}

Hooks.on("renderChatMessageHTML", (chatMessage, html) => {
    if (html.querySelector(".achGainedChatText")) {
        html.classList.add("achievementChatDisplayMessage");
        // Older chat cards keep the icon's previous path.
        html.querySelectorAll("img").forEach(img => img.setAttribute("src", farchievementsAssetPath(img.getAttribute("src"))));
    }
});

function getFarchievementsUserIdFromContextTarget(target) {
	const element = target instanceof HTMLElement
		? target
		: target?.[0] instanceof HTMLElement
			? target[0]
			: target?.currentTarget instanceof HTMLElement
				? target.currentTarget
				: null;
	if (!element) return null;
	return element.dataset?.userId
		?? element.getAttribute?.("data-user-id")
		?? element.closest?.(".player")?.dataset?.userId
		?? null;
}

async function openFarchievementsForUser(userId) {
	if (!game.user.isGM || !userId || userId === game.user.id || !game.users.get(userId)) return;
	await game.settings.set('farchievements', 'loadSettingsForPlayer', userId);
	Achievements.initializeAchievements(null, { preserveSelectedPlayer: true });
}

// Window helpers for macros.js.
globalThis.farchievementsInternals = {
	open: () => Achievements.initializeAchievements(null),
	openForUser: userId => openFarchievementsForUser(userId),
	refresh: () => { if (Achievements.AchievementsScreen?.rendered) Achievements.AchievementsScreen.render(); }
};

Hooks.on("getUserContextOptions", (...args) => {
	const options = args.find(Array.isArray);
	if (!options || options.some(option => option.id === "farchievements-view-achievements")) return;
	options.push({
		id: "farchievements-view-achievements",
		label: "Farchievements.ViewAchievements",
		name: game.i18n.localize('Farchievements.ViewAchievements'),
		icon: '<i class="fas fa-medal"></i>',
		visible: li => {
			const userId = getFarchievementsUserIdFromContextTarget(li);
			return Achievements.getSetting('EnableContextButton', true) && game.user.isGM && !!userId && userId !== game.user.id;
		},
		condition: li => {
			const userId = getFarchievementsUserIdFromContextTarget(li);
			return Achievements.getSetting('EnableContextButton', true) && game.user.isGM && !!userId && userId !== game.user.id;
		},
		onClick: (event, li) => openFarchievementsForUser(getFarchievementsUserIdFromContextTarget(li ?? event)),
		callback: li => openFarchievementsForUser(getFarchievementsUserIdFromContextTarget(li))
	});
});

Hooks.once('ready', () => {
	Achievements.registerSettingsMenu();
	if(game.version < 13) return;
	const useUserContextHook = Number.parseInt(game.version) >= 14;
    function addContextButton() {
		if (!Achievements.getSetting('EnableContextButton', true)) return;
        let contextMenu = document.getElementsByClassName("context-items")[0];

        if (contextMenu && !document.getElementById("contextAchievement")) {
            let playerElement = contextMenu.closest('.player');

            if (playerElement) {
                let id = playerElement.getAttribute("data-user-id");

                if (id !== game.user.id && game.user.isGM) { // Ensure it's not the user's own achievements
                    let contextItem = document.createElement("li");
                    contextItem.className = "context-item";
                    contextItem.id = "contextAchievement";
                    contextItem.innerHTML = `<i class="fas fa-medal"></i> ${game.i18n.localize('Farchievements.ViewAchievements')}`;

                    contextItem.onclick = async () => {
                        await game.settings.set('farchievements', 'loadSettingsForPlayer', id);
                        Achievements.initializeAchievements(null, { preserveSelectedPlayer: true });
                    };

                    contextMenu.appendChild(contextItem);
                }
            }
        }
    }

    function refreshData() {
		Achievements.addChatControl();
		Achievements.addSettingsButton();
        if (!useUserContextHook) addContextButton();
        setTimeout(refreshData, 100); // Runs every 0.1 seconds
    }

    refreshData(); // Starts periodic execution for context menu updates
});



async function SendSyncMessage() {
	ChatMessage.create({
		user: game.user._id,
		content: "Achievements Synced",
		blind: false,
		whisper: game.users.filter(u => u.isGM).map(u => u.id)
	});

	if(document.getElementById('achsyncnormalmode') != null)
		if (document.getElementById('achsyncnormalmode').innerHTML != "") 
			document.getElementById('achsyncnormalmode').innerHTML = "";
 }

// Expose the sync handler to inline onclick handlers in the dynamically evaluated template.
globalThis.SendSyncMessage ??= SendSyncMessage;

class Achievement {
    constructor(
        name, description, image, points = 1, glowing = false, color="#f7ff9e", players, seenBy = [], playerDates = {}, 
        progressRequired = 0, progressType = "standard", playerProgress = {}, chainLength = 2, diceType = "d20",
		secret = false, bannerAnimation = undefined, cardStyle = undefined
    ) {
        this.name = name;
        this.description = description;
        this.image = image;
		this.points = points;
		this.glowing = glowing;
		this.color = color;
        this.players = players;
        this.seenBy = seenBy;
        this.playerDates = playerDates;
        this.progressRequired = progressRequired;
        this.progressType = progressType;
        this.playerProgress = playerProgress; // Track player progress, used for both standard and chain
		this.diceType = diceType;
		this.chainLength = chainLength; //The Amount of times a player needs to roll the value required for a chain
		this.secret = secret;
		this.bannerAnimation = bannerAnimation;
		this.cardStyle = cardStyle;
    }

    // How many times a player has earned a stored achievement (0 = not owned).
    static countFor(data, playerId) {
        if (!data?.players?.includes(playerId)) return 0;
        if (!data.repeatable) return 1;
        return Math.max(1, parseInt(data.playerCounts?.[playerId], 10) || 1);
    }

    getCount(playerId) {
        return Achievement.countFor(this, playerId);
    }

    // Empty or invalid maximum means unlimited.
    getMaxTimes() {
        const max = parseInt(this.maxTimes, 10);
        return max > 0 ? max : Infinity;
    }

    canEarn(playerId) {
        const count = this.getCount(playerId);
        return count === 0 || (!!this.repeatable && count < this.getMaxTimes());
    }

    // Award the achievement once more (the first time, or a repetition).
    earn(playerId) {
        if (!this.canEarn(playerId)) return false;
        const count = this.getCount(playerId);
        if (count === 0) {
            this.addPlayer(playerId);
        } else {
            this.playerCounts ??= {};
            this.playerCounts[playerId] = count + 1;
        }
        return true;
    }

    // Take one repetition back; the last one removes the achievement.
    unearn(playerId) {
        const count = this.getCount(playerId);
        if (count > 1) this.playerCounts[playerId] = count - 1;
        else if (count === 1) this.removePlayer(playerId);
    }

    // Method to add progress for a player
    addProgress(playerId, progress, isChain = false) {
        if (!this.playerProgress[playerId]) {
            this.playerProgress[playerId] = 0; // Initialize player's progress if it doesn't exist
        }

        if (isChain) {
            // Handle chain progress
            if (progress) {
                this.playerProgress[playerId] += 1; // Increment chain on success
                
                // progressRequired is the roll condition; chainLength is how many in a row.
                if (this.playerProgress[playerId] >= this.getChainLength()) {
                    this.earn(playerId); // Award achievement if chain is complete
                    // A repeatable achievement starts a new chain.
                    if (this.repeatable) this.playerProgress[playerId] = 0;
                }
            } else {
                this.playerProgress[playerId] = 0; // Reset chain on failure
            }
        } else if (this.repeatable) {
            // Repeatable counter: each full counter is one more repetition and
            // lowering it never takes away what was already earned.
            const required = Math.max(1, parseInt(this.progressRequired, 10) || 1);
            let value = Math.max(0, (Number(this.playerProgress[playerId]) || 0) + progress);
            while (value >= required && this.earn(playerId)) value -= required;
            this.playerProgress[playerId] = Math.min(value, required);
        } else {
            // Standard progress
            this.playerProgress[playerId] = Math.max(0, Math.min(this.playerProgress[playerId] + progress, this.progressRequired));

            // Check if the progress is equal to or greater than the required progress
            if (this.playerProgress[playerId] >= this.progressRequired) {
                this.addPlayer(playerId);
            } else if (this.playerProgress[playerId] < this.progressRequired) {
                // If the progress is below the required progress, remove the player from the achievement
                this.removePlayer(playerId);
            }

        }
    }

    getChainLength() {
        return Math.max(1, parseInt(this.chainLength, 10) || 2);
    }

    // Method to check progress for a player
    getProgress(playerId) {
        return this.playerProgress[playerId] || 0;
    }

    // Method to add a player to the achievement
    addPlayer(playerId) {
		// Ensure the players array is defined
		if (!Array.isArray(this.players)) {
			this.players = [];
		}
	
		let dateAchieved = new Date().toISOString();
		if (!this.players.includes(playerId)) {
			this.players.push(playerId);
			this.playerDates[playerId] = dateAchieved; // Store the date the player obtained the achievement
			if (this.progressType === "diceChain") {
				this.playerProgress[playerId] = this.getChainLength();
			}
		}
	}
    // Method to remove a player from the achievement
    removePlayer(playerId) {
        const playerIndex = this.players.indexOf(playerId);
        if (playerIndex > -1) {
            this.players.splice(playerIndex, 1); // Remove the player from the players array
            delete this.playerDates[playerId]; // Remove the associated date from playerDates
            delete this.playerCounts?.[playerId];
        }

        const seenByIndex = this.seenBy.indexOf(playerId);
        if (seenByIndex > -1) {
            this.seenBy.splice(seenByIndex, 1); // Remove the player from the seenBy array if present
        }
		if(this.progressType == "diceChain")
			this.playerProgress[playerId] = 0;
    }
	// Method to mark that a player has seen the achievement animation
	markSeen(playerId) {
		if (!this.seenBy.includes(playerId)) {
			this.seenBy.push(playerId); // Add player to seenBy array if they haven't seen it yet
		}
	}
}





// Expose the achievement model to the dynamically evaluated editor template.
globalThis.Achievement ??= Achievement;
