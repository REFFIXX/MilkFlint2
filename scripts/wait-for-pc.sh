#!/usr/bin/env bash
# Waits until the other GitHub runners of this PC have no job, for at most 4 hours:
# the memory is not enough for two firmware builds. A runner that only waits, as this
# one does, does not count, or two of them would wait for each other. When more than
# one waits, the first by name goes first, so they do not start together.
set -euo pipefail

own=${RUNNER_WORKSPACE:?this runs in a GitHub job}
own=${own%/_work/*}

# The runners with a job that does more than wait
busy() {
	local root pid cwd waiting=" "
	for pid in $(pgrep -f 'scripts/wait-for-(pc|milkflint2)\.sh' || true); do
		cwd=$(readlink "/proc/$pid/cwd" 2>/dev/null) || continue
		waiting+="${cwd%%/_work/*} "
	done
	for pid in $(pgrep -f '/bin(\.[^/]*)?/Runner\.Worker ' || true); do
		root=$(tr '\0' ' ' <"/proc/$pid/cmdline" 2>/dev/null) || continue
		root=${root%%/bin*}
		[ "$root" != "$own" ] || continue
		[[ "$waiting" == *" $root "* && "$own" < "$root" ]] || echo "$root"
	done
}

quiet=0
for ((i = 0; i < 960; i++)); do
	others=$(busy)
	if [ -n "$others" ]; then
		((i % 40)) || echo "Waiting for: $(echo $others | xargs -n1 basename | sort -u | xargs)"
		quiet=0
	else
		# its next job starts a few seconds after this one
		quiet=$((quiet + 1))
		[ "$quiet" -lt 2 ] || exit 0
	fi
	sleep 15
done
echo "::error::The other runners were busy for 4 hours"
exit 1
