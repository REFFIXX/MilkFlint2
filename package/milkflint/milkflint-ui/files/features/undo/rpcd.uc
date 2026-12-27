// rpcd plugin for the automatic undo (ui/src/lib/undo.ts).
'use strict';

import { readfile, unlink } from 'fs';
import * as undo from '/usr/libexec/milkflint/undo.uc';

return {
	'milkflint.undo': {
		// what waits for a confirmation, and what was undone and nobody saw yet
		status: {
			call: function() {
				let undone = null;
				try { undone = json(readfile(undo.UNDONE) ?? 'null'); }
				catch (e) { undone = null; }
				return { left: undo.left(), trial: undo.load()?.trial === true, undone };
			}
		},
		arm: {
			args: { configs: [], seconds: 60, trial: false },
			call: function(req) {
				const configs = req.args.configs, seconds = req.args.seconds;
				if (type(configs) != 'array' || !length(configs) || length(configs) > 20 ||
				    length(filter(configs, (c) => type(c) != 'string' || !match(c, undo.NAME))))
					return { error: 'invalid configs' };
				if (type(seconds) != 'int' || seconds < 30 || seconds > 1200)
					return { error: 'invalid seconds' };
				// its copy is the only way back for the person who tries something
				if (undo.load()?.trial === true && undo.left() > 0)
					return { error: 'trial' };
				const id = undo.arm(configs, seconds, req.args.trial === true);
				if (id == null)
					return { error: 'The router could not keep a copy of the settings.' };
				system([ 'start-stop-daemon', '-S', '-b', '-x', '/usr/libexec/milkflint/undo-timer', '--', id ]);
				return { armed: true };
			}
		},
		// the person doesn't want what they tried
		revert: {
			call: function() {
				return { ok: undo.load()?.trial === true && undo.hurry() };
			}
		},
		// keep: the person's own word. Without it, a change on trial stays on trial.
		// in_time: false if there was nothing to confirm any more
		confirm: {
			args: { keep: false },
			call: function(req) {
				const s = undo.load();
				if (s?.trial === true && req.args.keep !== true)
					return { in_time: true, trial: true };
				const in_time = s != null;
				undo.clear();
				return { in_time };
			}
		},
		seen: {
			call: function() {
				unlink(undo.UNDONE);
				return { ok: true };
			}
		}
	}
};
