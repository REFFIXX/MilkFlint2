// rpcd plugin for the Terminal page: starts bin/terminal, which has the shells. It
// runs only while somebody has a terminal open.
'use strict';

import { connect } from 'ubus';

const SHELLS = 'milkflint.terminal.shell';

return {
	'milkflint.terminal': {
		start: {
			call: function() {
				const c = connect();
				if (!length(c?.list(SHELLS) ?? []))
					system('setsid /usr/libexec/milkflint/terminal </dev/null >/dev/null 2>&1 &');
				c?.disconnect();
				return { ok: true };
			}
		}
	}
};
