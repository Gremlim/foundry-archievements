// GM macros and the script API behind them.
// The macros only call these functions, so module updates also reach macros already created.

const MODULE_ID = 'farchievements';
const MACROS_VERSION = 1;
const MACROS = [
	{ key: 'award', img: 'icons/svg/upgrade.svg' },
	{ key: 'revoke', img: 'icons/svg/downgrade.svg' },
	{ key: 'progress', img: 'icons/svg/clockwork.svg' },
	{ key: 'viewPlayer', img: 'icons/svg/eye.svg' },
	{ key: 'scoreboard', img: 'icons/svg/statue.svg' },
	{ key: 'sync', img: 'icons/svg/regen.svg' },
	{ key: 'open', img: 'icons/svg/book.svg' }
];

const t = key => game.i18n.localize(`Farchievements.${key}`);
const format = (key, data) => game.i18n.format(`Farchievements.${key}`, data);
const escape = value => String(value ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const warn = message => ui.notifications.warn('Farchievements | ' + message);
const info = message => ui.notifications.notify('Farchievements | ' + message);

const players = () => game.users.filter(user => !user.isGM);
const readAchievements = () => JSON.parse(game.settings.get(MODULE_ID, 'achievementdataNEW') || '[]');
// Stored achievements are plain objects; give them back their methods and missing fields.
const revive = data => {
	const achievement = Object.assign(new Achievement(), data);
	achievement.players ??= [];
	return achievement;
};

// Apply `change` to one stored achievement for several players and push the result.
async function changeAchievement(name, playerIds, change) {
	if (!game.user.isGM) return null;
	const list = readAchievements();
	const index = list.findIndex(entry => entry.name === name);
	if (index < 0) {
		warn(format('Notification.NotFound', { name }));
		return null;
	}
	const achievement = revive(list[index]);
	const changed = [playerIds].flat().filter(id => {
		if (!game.users.get(id)) return false;
		const before = JSON.stringify([achievement.getCount(id), achievement.playerProgress?.[id] ?? 0]);
		change(achievement, id);
		return before !== JSON.stringify([achievement.getCount(id), achievement.playerProgress?.[id] ?? 0]);
	});
	if (changed.length) {
		list[index] = achievement;
		await farchievementsSave(list);
		await SendSyncMessage();
		globalThis.farchievementsInternals?.refresh();
	}
	return changed;
}

const award = (name, playerIds) => changeAchievement(name, playerIds, (achievement, id) => achievement.earn(id));

// Takes one repetition back, or the whole achievement when `all` is true.
const revoke = (name, playerIds, { all = false } = {}) => changeAchievement(name, playerIds, (achievement, id) => {
	if (!achievement.getCount(id)) return;
	if (all) achievement.removePlayer(id);
	else achievement.unearn(id);
	// A full counter would award it again on the next step.
	if (!achievement.getCount(id) && achievement.progressType === 'count') achievement.playerProgress[id] = 0;
});

const progress = (name, playerIds, amount) => changeAchievement(name, playerIds, (achievement, id) => {
	const step = Number(amount) || 0;
	if (achievement.progressType === 'count' && step) achievement.addProgress(id, step);
});

function scores() {
	const list = readAchievements();
	return players().map(user => {
		let points = 0, total = 0;
		for (const achievement of list) {
			const times = Achievement.countFor(achievement, user.id);
			if (!times) continue;
			total += times;
			points += (achievement.points != null ? +achievement.points : 1) * times;
		}
		return { id: user.id, name: user.name, points, total };
	}).sort((a, b) => b.points - a.points);
}

// ---- dialogs -------------------------------------------------------------

const field = (label, control) => `<div class="form-group"><label>${label}</label>${control}</div>`;
const select = (name, entries) => `<select name="${name}">${entries.map(([value, text]) => `<option value="${escape(value)}">${escape(text)}</option>`).join('')}</select>`;
const playerChecks = () => `<fieldset><legend>${t('Macros.Players')}</legend>${players().map(user =>
	`<label style="display:flex;align-items:center;gap:.4em"><input type="checkbox" name="player" value="${escape(user.id)}"> ${escape(user.name)}</label>`).join('')}</fieldset>`;

// Resolves with the form values, or null when the dialog is cancelled or closed.
async function ask(title, content) {
	const result = await foundry.applications.api.DialogV2.wait({
		window: { title },
		content,
		rejectClose: false,
		buttons: [
			{
				action: 'ok', label: t('Macros.Accept'), icon: 'fas fa-check', default: true,
				callback: (event, button) => {
					const form = button.form;
					return {
						achievement: form.elements.namedItem('achievement')?.value,
						players: [...form.querySelectorAll('input[name="player"]:checked')].map(input => input.value),
						player: form.elements.namedItem('viewPlayer')?.value,
						amount: form.elements.namedItem('amount')?.value,
						all: !!form.elements.namedItem('all')?.checked
					};
				}
			},
			{ action: 'cancel', label: t('Macros.Cancel'), icon: 'fas fa-times', callback: () => null }
		]
	});
	return result && typeof result === 'object' ? result : null;
}

async function achievementDialog(key, extra = '', filter = () => true) {
	const list = readAchievements().filter(filter);
	if (!list.length) return void warn(t(key === 'progress' ? 'Macros.NoCounters' : 'Macros.NoAchievements'));
	if (!players().length) return void warn(t('Macros.NoPlayers'));
	const content = field(t('Achievement'), select('achievement', list.map(entry => [entry.name, entry.name]))) + extra + playerChecks();
	const data = await ask(t(`Macros.${key}`), content);
	if (!data) return null;
	if (!data.players.length) return void warn(t('Macros.ChoosePlayer'));
	return data;
}

function report(changed, name) {
	if (!changed) return;
	if (!changed.length) return void info(t('Macros.Unchanged'));
	info(format('Macros.Done', { achievement: name, players: changed.map(id => game.users.get(id).name).join(', ') }));
}

// Entry points used by the macros. All of them are for the GM only.
const dialogs = {
	async award() {
		const data = await achievementDialog('award');
		if (data) report(await award(data.achievement, data.players), data.achievement);
	},
	async revoke() {
		const data = await achievementDialog('revoke',
			field(t('Macros.AllRepetitions'), '<input type="checkbox" name="all">'));
		if (data) report(await revoke(data.achievement, data.players, { all: data.all }), data.achievement);
	},
	async progress() {
		const data = await achievementDialog('progress',
			field(t('Macros.Amount'), '<input type="number" name="amount" value="1" step="1">'),
			entry => entry.progressType === 'count');
		if (data) report(await progress(data.achievement, data.players, data.amount), data.achievement);
	},
	async viewPlayer() {
		if (!players().length) return void warn(t('Macros.NoPlayers'));
		const data = await ask(t('Macros.viewPlayer'),
			field(t('Macros.Player'), select('viewPlayer', players().map(user => [user.id, user.name]))));
		if (data) await globalThis.farchievementsInternals.openForUser(data.player);
	},
	async scoreboard() {
		const rows = scores().map((entry, index) =>
			`<li><b>${index + 1}. ${escape(entry.name)}</b>: ${format('Macros.ScoreLine', { points: entry.points, total: entry.total })}</li>`);
		if (!rows.length) return void warn(t('Macros.NoPlayers'));
		await ChatMessage.create({ content: `<h3>${t('Html.Scoreboard')}</h3><ul style="list-style:none;padding:0">${rows.join('')}</ul>` });
	},
	async sync() {
		await SendSyncMessage();
		info(t('AchievementsSynced'));
	},
	async open() {
		await globalThis.farchievementsInternals.open();
	}
};
const gmDialogs = Object.fromEntries(Object.entries(dialogs).map(([key, run]) => [key, async () => {
	if (!game.user.isGM) return void warn(t('Macros.GMOnly'));
	return run();
}]));

// ---- macro creation ------------------------------------------------------

// Creates the macros that are missing. Returns how many were created.
async function createMacros() {
	if (!game.user.isGM) return 0;
	const missing = MACROS.filter(({ key }) => !game.macros.find(macro => macro.flags?.[MODULE_ID]?.macro === key));
	if (!missing.length) return 0;
	const folder = game.folders.find(entry => entry.type === 'Macro' && entry.flags?.[MODULE_ID]?.macros)
		?? await Folder.create({ name: 'Farchievements', type: 'Macro', flags: { [MODULE_ID]: { macros: true } } });
	await Macro.create(missing.map(({ key, img }) => ({
		name: t(`Macros.${key}`),
		type: 'script',
		img,
		command: `await Farchievements.Macros.${key}();`,
		folder: folder?.id ?? null,
		ownership: { default: 0 },
		flags: { [MODULE_ID]: { macro: key } }
	})));
	return missing.length;
}

Hooks.once('init', () => {
	// Public API: Farchievements.Award / Revoke / Progress / Scores / CreateMacros.
	Object.assign(window.Farchievements, {
		Award: award,
		Revoke: revoke,
		Progress: progress,
		Scores: scores,
		CreateMacros: createMacros,
		Macros: gmDialogs
	});

	game.settings.register(MODULE_ID, 'macrosVersion', { scope: 'world', config: false, type: Number, default: 0 });

	const Base = foundry.applications?.api?.ApplicationV2 ?? class {};
	class RestoreMacros extends Base {
		render() {
			createMacros().then(count => info(count ? format('Macros.Restored', { count }) : t('Macros.NothingToRestore')));
			return this;
		}
	}
	game.settings.registerMenu(MODULE_ID, 'restoreMacros', {
		name: 'Farchievements.Macros.RestoreName',
		label: 'Farchievements.Macros.RestoreLabel',
		hint: 'Farchievements.Macros.RestoreHint',
		icon: 'fas fa-scroll',
		type: RestoreMacros,
		restricted: true
	});
});

// Created once per world, so a macro the GM deletes is not brought back.
Hooks.once('ready', async () => {
	if (!game.user.isGM) return;
	if (game.users.activeGM && game.users.activeGM.id !== game.user.id) return;
	if (game.settings.get(MODULE_ID, 'macrosVersion') >= MACROS_VERSION) return;
	try {
		await createMacros();
		await game.settings.set(MODULE_ID, 'macrosVersion', MACROS_VERSION);
	} catch (error) {
		console.error('Farchievements | Failed to create the GM macros', error);
	}
});
