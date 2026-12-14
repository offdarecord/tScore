#!/usr/bin/env bash
# Release PRs only: wait until the "macOS tests" job has passed in the CI run for the main commit
# SHA (the code the release PR releases). Exits 0 when it passed, 1 when it really failed or the
# run never shows up. A Mac job GitHub never started ("not acquired by Runner") is re-run by
# rerun-no-runner.yml every 30 minutes, so cancelled or queued means keep waiting.
#
# Run by the "macOS passed on main" job in .github/workflows/ci.yml. Needs gh (GH_TOKEN with
# actions: read) and jq. Locally: REPO=offdarecord/tScore SHA=<commit> bash scripts/macos-passed-on-main.sh
set -euo pipefail

REPO=${REPO:-${GITHUB_REPOSITORY:-offdarecord/tScore}}
SHA=${SHA:?SHA is the main commit to check}
JOB=${JOB:-macOS tests}
INTERVAL=${INTERVAL:-60}
WAIT_FOR_RUN=${WAIT_FOR_RUN:-15} # minutes to wait for the CI run on main to appear

echo "Waiting for \"$JOB\" to pass on main at $SHA"
start=$(date +%s)
while :; do
  run=$(gh api "repos/$REPO/actions/workflows/ci.yml/runs?head_sha=$SHA&event=push&per_page=100" \
    --jq '.workflow_runs | max_by(.id) // empty | .id')
  if [ -z "$run" ]; then
    if [ $(($(date +%s) - start)) -gt $((WAIT_FOR_RUN * 60)) ]; then
      echo "::error::No CI run on main for $SHA. Re-run this job once main's CI has started."
      exit 1
    fi
  else
    # The latest attempt of the job (a re-run replaces a job GitHub never started).
    read -r status conclusion url < <(gh api "repos/$REPO/actions/runs/$run/jobs?filter=latest&per_page=100" \
      --jq "[.jobs[] | select(.name == \"$JOB\")] | max_by(.id) // {} | \"\(.status // \"missing\") \(.conclusion // \"none\") \(.html_url // \"\")\"")
    echo "$(date -u +%H:%M:%SZ) run $run: $status $conclusion"
    case "$status/$conclusion" in
      completed/success)
        echo "macOS passed on main: $url"
        exit 0 ;;
      completed/failure | completed/timed_out)
        echo "::error::\"$JOB\" failed on main ($url). Fix it on main; release-please then updates this PR."
        exit 1 ;;
      missing/none)
        # The run is there but the job isn't (yet): keep waiting until the run is done.
        if [ "$(gh api "repos/$REPO/actions/runs/$run" --jq .status)" = completed ]; then
          echo "::error::CI run $run on main has no \"$JOB\" job."
          exit 1
        fi ;;
    esac
    # queued, in progress, or cancelled (no runner, or superseded): wait for a re-run.
  fi
  sleep "$INTERVAL"
done
