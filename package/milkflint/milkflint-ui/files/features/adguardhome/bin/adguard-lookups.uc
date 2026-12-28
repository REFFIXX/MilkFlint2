// The newest lookups in AdGuard Home's query log, for the live log of its page. AdGuard Home answers
// from its memory, so nothing here reads querylog.json, which can be hundreds of MB.
'use strict';

import * as agh from '/usr/libexec/milkflint/adguardhome.uc';

export const MOST = 100;
const API_S = 3;

// every byte that is not plain goes as %XX
function encoded(text) {
	let out = '';
	for (let i = 0; i < length(text); i++) {
		const c = substr(text, i, 1);
		out += match(c, /^[A-Za-z0-9._-]$/s) ? c : sprintf('%%%02X', ord(text, i));
	}
	return out;
}

const text = (v) => type(v) == 'string' ? v : '';

/** One line of the log, small: what the page shows, and no more. */
export function lookup_of(e) {
	const reason = text(e.reason);
	const first = type(e.answer) == 'array' ? e.answer[0] : null;
	const value = first?.value;
	return {
		time: text(e.time),
		name: text(e.question?.unicode_name) || text(e.question?.name),
		type: text(e.question?.type),
		client: text(e.client),
		client_name: text(e.client_info?.name),
		blocked: match(reason, /^Filtered/) != null,
		reason,
		rule: text(e.rules?.[0]?.text) || text(e.rule),
		service: text(e.service_name),
		status: text(e.status),
		// an MX answer is an object
		answer: type(value) == 'object' ? text(value.value) : text(value),
		cached: e.cached == true,
		ms: +(e.elapsedMs ?? 0) || 0,
	};
};

/** { items } newest first; { off: true } when its log is turned off; { error } */
export function lookups(search, blocked) {
	search = trim(text(search));
	if (length(search) > 120 || match(search, /[[:cntrl:]]/))
		return { error: 'search' };
	const reply = agh.api('GET', `/control/querylog?limit=${MOST}&search=${encoded(search)}&response_status=${blocked ? 'filtered' : 'all'}`, null, API_S);
	if (type(reply?.data) != 'array')
		return { error: 'log' };
	const items = [];
	for (let e in reply.data) {
		const item = lookup_of(e);
		// "filtered" has the names that a rule lets through too
		if (!blocked || item.blocked)
			push(items, item);
	}
	if (!length(items) && agh.api('GET', '/control/querylog/config', null, API_S)?.enabled === false)
		return { items, off: true };
	return { items };
};
