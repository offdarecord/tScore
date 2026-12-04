#!/usr/bin/env bash
# Re-run CI and Release jobs that GitHub never started because no runner was free
# ("The job was not acquired by Runner…", common for macOS arm64). That isn't a test failure,
# so it's safe to try again. Only the latest run on each branch is re-run, only failed or
# cancelled jobs are re-run, and a run is given up after MAX_ATTEMPTS attempts.
#
# Run by .github/workflows/rerun-no-runner.yml every 30 minutes. Locally: DRY_RUN=1 to only list.
# Needs gh (GH_TOKEN with actions: write) and jq.
set -euo pipefail

REPO=${REPO:-${GITHUB_REPOSITORY:-offdarecord/tScore}}
HOURS=${HOURS:-12}
MAX_ATTEMPTS=${MAX_ATTEMPTS:-12}
DRY_RUN=${DRY_RUN:-0}
since=$(date -u -d "$HOURS hours ago" +%Y-%m-%dT%H:%M:%SZ)

for workflow in ci.yml release.yml; do
  # The latest run on each branch, if it finished failed or cancelled and has attempts left.
  candidates=$(gh api "repos/$REPO/actions/workflows/$workflow/runs?created=>=$since&per_page=100" --jq "
    .workflow_runs | group_by(.head_branch) | map(max_by(.id)) | .[]
    | select(.status == \"completed\" and (.conclusion == \"failure\" or .conclusion == \"cancelled\"))
    | select(.run_attempt < $MAX_ATTEMPTS)
    | [.id, .run_attempt, .head_branch, .event, (.pull_requests[0].number // \"\")] | @tsv")

  while IFS=$'\t' read -r run attempt branch event pr; do
    [ -z "$run" ] && continue
    # A PR run only while the PR is still open.
    if [ "$event" = pull_request ] && [ -n "$pr" ]; then
      state=$(gh api "repos/$REPO/pulls/$pr" --jq .state)
      [ "$state" = open ] || continue
    fi
    jobs=$(gh api "repos/$REPO/actions/runs/$run/jobs?filter=latest&per_page=100" \
      --jq '.jobs[] | select(.conclusion == "failure" or .conclusion == "cancelled") | "\(.id)\t\(.name)"')
    no_runner=""
    others=()
    while IFS=$'\t' read -r job name; do
      [ -z "$job" ] && continue
      if gh api "repos/$REPO/check-runs/$job/annotations" --jq '.[].message' |
        grep -q "not acquired by Runner"; then
        no_runner="${no_runner:+$no_runner, }$name"
      else
        others+=("$name")
      fi
    done <<< "$jobs"
    [ -z "$no_runner" ] && continue
    # Any other failed job must be the summary of a shard that never started ("macOS app
    # end-to-end" for "macOS app end-to-end shard 2/3"). Otherwise a test really failed: leave it.
    real=""
    for name in "${others[@]}"; do
      [[ ", $no_runner" == *", $name shard "* ]] || real="${real:+$real, }$name"
    done
    if [ -n "$real" ]; then
      echo "$workflow run $run ($branch): no runner for $no_runner, but $real failed: leaving it"
      continue
    fi
    echo "$workflow run $run ($branch, attempt $attempt): no runner for $no_runner"
    if [ "$DRY_RUN" != 1 ]; then
      gh run rerun "$run" --failed --repo "$REPO"
      echo "  re-running its failed jobs"
    fi
  done <<< "$candidates"
done
