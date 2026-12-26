#!/usr/bin/env bash
# Waits until the other GitHub runners of this PC (the one of MilkFlint4) have no
# job, for at most 4 hours: the memory is not enough for two firmware builds.
set -euo pipefail

own=${RUNNER_WORKSPACE:?this runs in a GitHub job}
own=${own%/_work/*}
quiet=0
for ((i = 0; i < 480; i++)); do
	if pgrep -af '/bin(\.[^/]*)?/Runner\.Worker ' | grep -vF " $own/" | grep -q .; then
		((i % 20)) || echo "Another runner of this PC has a job. Waiting."
		quiet=0
	else
		# its next job starts a few seconds after this one
		quiet=$((quiet + 1))
		[ "$quiet" -lt 2 ] || exit 0
	fi
	sleep 30
done
echo "::error::The other runner was busy for 4 hours"
exit 1
