// Achievement rewards: XP, coins, items and features for the player's assigned character.
// An achievement holds `rewards`; the world setting `rewardLedger` remembers, by achievement id and
// player, how many times each reward has been handed out (or queued), so it is never given twice.
(() => {
const MODULE_ID = 'farchievements';
const COINS = ['pp', 'gp', 'ep', 'sp', 'cp'];

const t = key => game.i18n.localize(`Farchievements.Rewards.${key}`);
const format = (key, data) => game.i18n.format(`Farchievements.Rewards.${key}`, data);
const escape = value => String(value ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const clone = value => JSON.parse(JSON.stringify(value));
const whole = value => Math.max(0, Math.floor(Number(value) || 0));
const readList = () => JSON.parse(game.settings.get(MODULE_ID, 'achievementdataNEW') || '[]');
const readLedger = () => {
	try { return JSON.parse(game.settings.get(MODULE_ID, 'rewardLedger')) || {}; } catch (error) { return {}; }
};
const writeLedger = ledger => game.settings.set(MODULE_ID, 'rewardLedger', JSON.stringify(ledger));
const players = () => game.users.filter(user => !user.isGM);
const gmIds = () => game.users.filter(user => user.isGM).map(user => user.id);

// Ledger changes and deliveries each run one at a time.
const serial = () => {
	let chain = Promise.resolve();
	return task => {
		const result = chain.then(task);
		chain = result.catch(() => {});
		return result;
	};
};
const inLedger = serial();
const inDelivery = serial();

const hasReward = rewards => !!rewards && (whole(rewards.xp) > 0
	|| COINS.some(coin => whole(rewards.currency?.[coin]) > 0) || rewards.items?.length > 0);

const coinLabel = coin => {
	const key = globalThis.CONFIG?.DND5E?.currencies?.[coin]?.abbreviation;
	return key ? game.i18n.localize(key) : coin;
};

function describe(rewards, times = 1) {
	const parts = [];
	if (whole(rewards?.xp)) parts.push(`${whole(rewards.xp) * times} ${t('XP')}`);
	for (const coin of COINS) {
		if (whole(rewards?.currency?.[coin])) parts.push(`${whole(rewards.currency[coin]) * times} ${coinLabel(coin)}`);
	}
	for (const item of rewards?.items ?? []) {
		const quantity = Math.max(1, whole(item.quantity)) * times;
		parts.push(quantity > 1 ? `${quantity}× ${item.name}` : item.name);
	}
	return parts;
}

// Called before every save. Whoever already owned an achievement without a reward (or with a
// first-time-only reward already given) is owed nothing, even if the reward changes now.
function settle(previous, next, { imported = false } = {}) {
	return inLedger(async () => {
		const ledger = readLedger();
		let changed = false;
		const mark = (achievement, onlyIfGiven) => {
			if (!Number.isInteger(achievement.id)) return;
			for (const userId of achievement.players ?? []) {
				const count = Achievement.countFor(achievement, userId);
				const given = ledger[achievement.id]?.[userId] ?? 0;
				if (count <= given || (onlyIfGiven && !given)) continue;
				(ledger[achievement.id] ??= {})[userId] = count;
				changed = true;
			}
		};
		for (const achievement of previous) {
			if (!hasReward(achievement.rewards)) mark(achievement, false);
			else if (!(achievement.rewards.every && achievement.repeatable)) mark(achievement, true);
		}
		// Importing a list hands out nothing for what its players already had.
		if (imported) for (const achievement of next) mark(achievement, false);
		if (changed) await writeLedger(ledger);
	});
}

// ---- delivery ------------------------------------------------------------

async function addItem(actor, reward, times, problems) {
	const source = await fromUuid(reward.uuid);
	if (!source || source.documentName !== 'Item') return void problems.push(format('NotFound', { item: reward.name }));

	const data = source.pack ? game.items.fromCompendium(source) : source.toObject();
	for (const key of ['_id', 'folder', 'sort', 'ownership']) delete data[key];
	if (source.pack) data._stats = { ...data._stats, compendiumSource: source.uuid };
	data.flags = { ...data.flags, [MODULE_ID]: { ...data.flags?.[MODULE_ID], source: reward.uuid } };
	data.system ??= {};
	delete data.system.container;
	if ('equipped' in data.system) data.system.equipped = false;
	if ('attuned' in data.system) data.system.attuned = false;

	const quantity = Math.max(1, whole(reward.quantity)) * times;
	const physical = 'quantity' in data.system;
	if (physical) data.system.quantity = quantity;
	// Features and spells are not stacked: one copy is enough.
	else if (actor.items.some(item => item.flags?.[MODULE_ID]?.source === reward.uuid
		|| item.uuid === reward.uuid || (item.type === data.type && item.name === data.name))) {
		return void problems.push(format('AlreadyHas', { item: reward.name }));
	}

	// Features that ask for choices (advancement) go through dnd5e's own window.
	const Manager = globalThis.dnd5e?.applications?.advancement?.AdvancementManager;
	if (Manager && actor.system.metadata?.supportsAdvancement && !foundry.utils.isEmpty(data.system.advancement)
		&& !game.settings.get('dnd5e', 'disableAdvancements')) {
		const manager = Manager.forNewItem(actor, data);
		if (manager.steps.length) {
			await new Promise(resolve => {
				manager.addEventListener('close', resolve, { once: true });
				manager.render(true);
			});
			if (!actor.items.some(item => item.flags?.[MODULE_ID]?.source === reward.uuid)) {
				problems.push(format('NotAdded', { item: reward.name }));
			}
			return;
		}
	}

	const createWithContents = CONFIG.Item.documentClass.createWithContents;
	if (data.type === 'container' && createWithContents) {
		// Bags come with what is inside them, one bag per unit.
		data.system.quantity = 1;
		for (let i = 0; i < quantity; i++) {
			const bag = await createWithContents.call(CONFIG.Item.documentClass, [source], { transformFirst: () => clone(data) });
			await actor.createEmbeddedDocuments('Item', bag, { keepId: true });
		}
		return;
	}
	await actor.createEmbeddedDocuments('Item', [data]);
}

// Puts the reward on the sheet. Returns what could not be given.
async function deliver(job, actor) {
	const { rewards, times } = job;
	const problems = [];
	const update = {};
	const xp = whole(rewards.xp) * times;
	if (xp) {
		const current = actor.system.details?.xp?.value;
		if (current == null) problems.push(t('NoXP'));
		else update['system.details.xp.value'] = Number(current) + xp;
	}
	const coins = COINS.filter(coin => whole(rewards.currency?.[coin]));
	if (coins.some(coin => actor.system.currency?.[coin] == null)) problems.push(t('NoCurrency'));
	for (const coin of coins) {
		const current = actor.system.currency?.[coin];
		if (current != null) update[`system.currency.${coin}`] = Number(current) + whole(rewards.currency[coin]) * times;
	}
	if (Object.keys(update).length) await actor.update(update);

	for (const item of rewards.items ?? []) {
		try {
			await addItem(actor, item, times, problems);
		} catch (error) {
			console.error('Farchievements | Failed to add a reward item', error);
			problems.push(format('ItemFailed', { item: item.name }));
		}
	}
	return problems;
}

async function deliverAndAnnounce(job, actor) {
	try {
		const problems = await deliver(job, actor);
		const list = entries => `<ul>${entries.map(entry => `<li>${escape(entry)}</li>`).join('')}</ul>`;
		await ChatMessage.create({
			content: `<div class="farchRewardChat"><p>${format('Received', { actor: escape(actor.name), achievement: escape(job.name) })}</p>`
				+ list(describe(job.rewards, job.times))
				+ (problems.length ? `<p><b>${t('Problems')}</b></p>${list(problems)}` : '') + '</div>',
			whisper: [...new Set([job.userId, ...gmIds()])]
		});
		if (problems.length) ui.notifications.warn('Farchievements | ' + problems.join(' · '));
	} catch (error) {
		console.error('Farchievements | Failed to deliver a reward', error);
		ui.notifications.error('Farchievements | ' + format('Failed', { player: game.users.get(job.userId)?.name ?? '?' }));
	}
}

// Card for the GM: deliveries that need confirmation, or a player without a character.
function createCard(job) {
	const player = game.users.get(job.userId);
	return ChatMessage.create({
		content: `<div class="farchRewardCard"><h3>${t('CardTitle')}</h3>`
			+ `<p>${escape(player?.name)} · ${escape(job.name)}</p>`
			+ `<ul>${describe(job.rewards, job.times).map(entry => `<li>${escape(entry)}</li>`).join('')}</ul>`
			+ (player?.character ? '' : `<p><em>${format('NoCharacter', { player: escape(player?.name) })}</em></p>`)
			+ `<button type="button" class="farchGiveReward"><i class="fas fa-gift"></i> ${t('Deliver')}</button></div>`,
		whisper: gmIds(),
		flags: { [MODULE_ID]: { reward: { ...job, delivered: false } } }
	});
}

const busy = new Set();

async function deliverFromCard(message) {
	if (!game.user.isGM || busy.has(message.id)) return;
	busy.add(message.id);
	try {
		const job = message.flags?.[MODULE_ID]?.reward;
		if (!job || job.delivered) return;
		const player = game.users.get(job.userId);
		const actor = player?.character;
		if (!actor) return void ui.notifications.warn('Farchievements | ' + format('NoCharacter', { player: player?.name ?? '?' }));
		const achievement = readList().find(entry => entry.id === job.id);
		if (!Achievement.countFor(achievement, job.userId)) {
			const sure = await foundry.applications.api.DialogV2.confirm({
				window: { title: t('CardTitle') },
				content: `<p>${format('StillDeliver', { player: escape(player.name), achievement: escape(job.name) })}</p>`,
				rejectClose: false
			});
			if (!sure) return;
		}
		await message.update({ [`flags.${MODULE_ID}.reward.delivered`]: true });
		await inDelivery(() => deliverAndAnnounce(job, actor));
	} finally {
		busy.delete(message.id);
	}
}

// Hands out whatever is owed. Only one GM does it.
async function process() {
	if (!game.user.isGM || (game.users.activeGM && game.users.activeGM.id !== game.user.id)) return;
	const jobs = await inLedger(async () => {
		const ledger = readLedger();
		const owed = [];
		for (const achievement of readList()) {
			if (!Number.isInteger(achievement.id) || !hasReward(achievement.rewards)) continue;
			for (const user of players()) {
				const count = Achievement.countFor(achievement, user.id);
				if (!count) continue;
				const target = achievement.rewards.every && achievement.repeatable ? count : 1;
				const given = ledger[achievement.id]?.[user.id] ?? 0;
				if (target <= given) continue;
				(ledger[achievement.id] ??= {})[user.id] = target;
				owed.push({ id: achievement.id, name: achievement.name, userId: user.id, times: target - given, rewards: clone(achievement.rewards) });
			}
		}
		if (owed.length) await writeLedger(ledger);
		return owed;
	});
	for (const job of jobs) {
		await inDelivery(async () => {
			const actor = game.users.get(job.userId)?.character;
			if (job.rewards.delivery === 'confirm' || !actor) await createCard(job);
			else await deliverAndAnnounce(job, actor);
		});
	}
}

// ---- editor window -------------------------------------------------------

function summary(achievement) {
	return hasReward(achievement.rewards) ? escape(describe(achievement.rewards).join(', ')) : t('Add');
}

function dialogContent(achievement, rewards) {
	const number = (name, label, value) =>
		`<div class="form-group"><label>${label}</label><input type="number" name="${name}" min="0" step="1" value="${whole(value) || ''}" placeholder="0"></div>`;
	const option = (value, label, selected) => `<option value="${value}" ${selected ? 'selected' : ''}>${label}</option>`;
	const sheet = game.system.id !== 'dnd5e' ? '' : number('xp', t('XP'), rewards.xp)
		+ `<fieldset class="farchRewardCoins"><legend>${t('Currency')}</legend>${COINS.map(coin =>
			`<label>${escape(coinLabel(coin))}<input type="number" name="${coin}" min="0" step="1" value="${whole(rewards.currency?.[coin]) || ''}" placeholder="0"></label>`).join('')}</fieldset>`;
	return `<div class="farchRewards">${sheet}
		<fieldset class="farchRewardDrop"><legend>${t('Items')}</legend><p>${t('Drop')}</p><ul></ul></fieldset>
		<div class="form-group"><label>${t('Delivery')}</label><select name="delivery">
			${option('auto', t('Auto'), rewards.delivery !== 'confirm')}${option('confirm', t('Confirm'), rewards.delivery === 'confirm')}</select></div>
		${achievement.repeatable ? `<div class="form-group"><label>${t('Repeat')}</label><select name="every">
			${option('', t('FirstOnly'), !rewards.every)}${option('yes', t('EveryTime'), !!rewards.every)}</select></div>` : ''}
		<p class="hint">${t('Note')}</p></div>`;
}

function setupDrop(root, items) {
	const zone = root.querySelector('.farchRewardDrop');
	const list = zone.querySelector('ul');
	const draw = () => {
		list.innerHTML = items.map((item, index) => `<li data-index="${index}"><img src="${escape(item.img)}"><span>${escape(item.name)}</span>
			<input type="number" min="1" step="1" value="${Math.max(1, whole(item.quantity))}" title="${t('Quantity')}">
			<button type="button" title="${t('Remove')}"><i class="fas fa-trash"></i></button></li>`).join('');
	};
	list.addEventListener('change', event => {
		const row = event.target.closest('li');
		if (row) items[row.dataset.index].quantity = Math.max(1, whole(event.target.value));
	});
	list.addEventListener('click', event => {
		const button = event.target.closest('button');
		if (!button) return;
		items.splice(button.closest('li').dataset.index, 1);
		draw();
	});
	zone.addEventListener('dragover', event => event.preventDefault());
	zone.addEventListener('drop', async event => {
		event.preventDefault();
		event.stopPropagation();
		const editor = foundry.applications?.ux?.TextEditor?.implementation ?? globalThis.TextEditor;
		const dropped = editor.getDragEventData(event);
		const source = dropped?.type === 'Item' && dropped.uuid ? await fromUuid(dropped.uuid) : null;
		if (!source) return void ui.notifications.warn('Farchievements | ' + t('NotAnItem'));
		if (items.some(item => item.uuid === dropped.uuid)) return;
		items.push({ uuid: dropped.uuid, name: source.name, img: source.img, quantity: 1 });
		draw();
	});
	draw();
}

async function edit(id) {
	if (!game.user.isGM) return;
	const achievement = readList().find(entry => entry.id === id);
	if (!achievement) return;
	const rewards = clone(achievement.rewards ?? {});
	const items = rewards.items ?? [];
	const result = await foundry.applications.api.DialogV2.wait({
		window: { title: format('Title', { name: achievement.name }) },
		position: { width: 460 },
		content: dialogContent(achievement, rewards),
		rejectClose: false,
		render: (event, dialog) => setupDrop(dialog.element ?? dialog, items),
		buttons: [
			{
				action: 'save', label: t('Save'), icon: 'fas fa-save', default: true,
				callback: (event, button) => {
					const value = name => button.form.elements.namedItem(name)?.value;
					// Fields that are not shown (XP and coins outside dnd5e) keep what they had.
					const keep = (name, old) => value(name) === undefined ? whole(old) : whole(value(name));
					return {
						xp: keep('xp', rewards.xp),
						currency: Object.fromEntries(COINS.map(coin => [coin, keep(coin, rewards.currency?.[coin])])),
						items,
						delivery: value('delivery') === 'confirm' ? 'confirm' : 'auto',
						every: value('every') === undefined ? !!rewards.every : value('every') === 'yes'
					};
				}
			},
			{ action: 'cancel', label: t('Cancel'), icon: 'fas fa-times', callback: () => null }
		]
	});
	if (!result || typeof result !== 'object') return;

	// Read again: the list may have changed while the window was open.
	const list = readList();
	const current = list.find(entry => entry.id === id);
	if (!current) return;
	if (hasReward(result)) current.rewards = result;
	else delete current.rewards;
	await farchievementsSave(list);
	globalThis.farchievementsInternals?.refresh();
}

globalThis.farchievementsRewards = { settle, process, edit, summary, has: achievement => hasReward(achievement?.rewards) };

Hooks.once('init', () => {
	game.settings.register(MODULE_ID, 'rewardLedger', { scope: 'world', config: false, type: String, default: '{}' });
});

// Rewards are handed out when the change is pushed to the players, so a mis-click can still be undone.
Hooks.on('createChatMessage', message => {
	if (message.content.includes('Achievements Synced')) process();
});
// Anything left unpushed is handled when the GM joins.
Hooks.once('ready', () => process());

Hooks.on('renderChatMessageHTML', (message, html) => {
	const job = message.flags?.[MODULE_ID]?.reward;
	const button = job && html.querySelector('.farchGiveReward');
	if (!button) return;
	if (job.delivered) {
		button.disabled = true;
		button.innerHTML = `<i class="fas fa-check"></i> ${t('Delivered')}`;
	} else button.addEventListener('click', () => deliverFromCard(message));
});
})();
