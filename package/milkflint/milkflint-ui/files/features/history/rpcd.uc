// rpcd plugin for the History page: every change of the settings, and the way back.
'use strict';

import * as history from '/usr/libexec/milkflint/history.uc';
import * as undo from '/usr/libexec/milkflint/undo.uc';

function id_of(req) {
	const id = `${req.args.id ?? ''}`;
	return match(id, history.ID) ? id : null;
}

return {
	'milkflint.history': {
		list: {
			call: function() {
				return { steps: map(history.steps(), (s) => ({ id: s.id, at: s.at, page: s.page ?? '', configs: s.configs })) };
			}
		},
		changes: {
			args: { id: 0 },
			call: function(req) {
				const id = id_of(req);
				const c = id == null ? null : history.changes(id);
				return c == null ? { error: 'This step is not there any more.' } : { changes: c };
			}
		},
		// a page saved something, or was closed
		note: {
			args: { page: '' },
			call: function(req) {
				const page = req.args.page;
				if (type(page) != 'string' || (page != '' && !match(page, history.PAGE)))
					return { error: 'invalid page' };
				return { ok: true, step: history.note(page)?.id ?? null };
			}
		},
		go_back: {
			args: { id: 0 },
			call: function(req) {
				const id = id_of(req);
				if (id == null)
					return { error: 'invalid step' };
				const r = history.go_back(id) ?? { error: 'The router could not do this now.' };
				if (r.ok && length(r.configs))
					undo.apply(r.configs);
				return r;
			}
		},
		clear: {
			call: function() {
				return { ok: history.clear() == true };
			}
		}
	}
};
