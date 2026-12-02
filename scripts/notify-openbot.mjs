// Sends a signed GitHub event to the OpenBot webhook routine.
//
// OpenBot's contract (docs/webhooks.md): 202 means the host saved the event,
// 200 means this delivery ID was already seen, 429 and 503 mean "retry later",
// and "the relay does not keep requests while the host is offline. If you do not
// retry, the event is lost." A retry must reuse the delivery ID and the body and
// take a new timestamp and signature, so a late retry cannot start a second run.
//
// The retry window here is bounded by the workflow's job timeout. When OpenBot is
// down longer than that, the job fails and GitHub's own failed-run notification
// is the backstop.

import { createHash, createHmac, randomUUID } from "node:crypto";
import fs from "node:fs";
import { pathToFileURL } from "node:url";

const RETRY_STATUSES = new Set([408, 425, 429, 500, 502, 503, 504]);

const DEPLOY_CHECK_RUN_NAME = "Workers Builds: baobivanphat-v3";

function eventData(name, event) {
  const data = {
    event: name,
    action: event.action ?? null,
    repository: { full_name: event.repository?.full_name ?? "" },
  };

  if (name === "pull_request") {
    Object.assign(data, {
      number: event.pull_request?.number ?? event.number ?? null,
      title: event.pull_request?.title ?? null,
      draft: event.pull_request?.draft ?? null,
      state: event.pull_request?.state ?? null,
      merged: event.pull_request?.merged ?? null,
      head_sha: event.pull_request?.head?.sha ?? null,
      url: event.pull_request?.html_url ?? null,
      author: event.pull_request?.user?.login ?? null,
    });
  } else if (name === "workflow_run") {
    const run = event.workflow_run ?? {};
    Object.assign(data, {
      name: run.name ?? null,
      conclusion: run.conclusion ?? null,
      status: run.status ?? null,
      event: run.event ?? null,
      run_id: run.id ?? null,
      run_attempt: run.run_attempt ?? null,
      head_branch: run.head_branch ?? null,
      head_sha: run.head_sha ?? null,
      url: run.html_url ?? null,
      number: run.pull_requests?.[0]?.number ?? null,
    });
  } else if (name === "pull_request_review") {
    Object.assign(data, {
      number: event.pull_request?.number ?? null,
      head_sha: event.pull_request?.head?.sha ?? null,
      state: event.review?.state ?? null,
      url: event.review?.html_url ?? null,
      reviewer: event.review?.user?.login ?? null,
    });
  } else if (name === "check_run") {
    const checkRun = event.check_run ?? {};
    Object.assign(data, {
      name: checkRun.name ?? null,
      conclusion: checkRun.conclusion ?? null,
      status: checkRun.status ?? null,
      check_run_id: checkRun.id ?? null,
      head_sha: checkRun.head_sha ?? null,
      head_branch: checkRun.check_suite?.head_branch ?? null,
      url: checkRun.html_url ?? null,
      details_url: checkRun.details_url ?? null,
      summary: checkRun.output?.summary ?? null,
    });
  }

  return data;
}

// A failed check run on an open pull request is worth waking OpenBot. Anything
// else is not: a closed or merged pull request already has its own event, a fork
// run is refused rather than broken, and a run that is not tied to a pull request
// is main's own build.
export function shouldSend(name, event, { pullRequestState, log = console.log } = {}) {
  if (name === "workflow_run") {
    const run = event.workflow_run ?? {};
    if (run.conclusion !== "failure") {
      log(`workflow run conclusion ${run.conclusion}; skipping.`);
      return false;
    }
    if (run.event !== "pull_request") {
      log(`workflow run was started by ${run.event}; skipping.`);
      return false;
    }
    if (run.head_repository?.fork === true) {
      log("workflow run is from a fork; skipping.");
      return false;
    }
    if (pullRequestState !== "open") {
      log(`pull request state ${pullRequestState ?? "unknown"}; skipping.`);
      return false;
    }
  }

  if (name === "pull_request_review") {
    const state = event.review?.state;
    if (state !== "changes_requested") {
      log(`review state ${state}; skipping.`);
      return false;
    }
  }

  if (name === "check_run") {
    const checkRun = event.check_run ?? {};
    if (checkRun.name !== DEPLOY_CHECK_RUN_NAME) {
      log(`check run name ${checkRun.name}; skipping.`);
      return false;
    }
    if (checkRun.conclusion !== "failure") {
      log(`check run conclusion ${checkRun.conclusion}; skipping.`);
      return false;
    }
  }

  return true;
}

export function deliveryKeyFor(eventName, event) {
  if (eventName === "workflow_run") {
    const runId = event.workflow_run?.id;
    // One notification per workflow run: a retry, a re-delivery and a re-run all
    // reuse the id, so OpenBot answers 200 and does not start a second run.
    return runId != null ? `ci-failure:${runId}` : null;
  }

  if (eventName === "pull_request") {
    const number = event.pull_request?.number ?? event.number;
    const headSha = event.pull_request?.head?.sha;
    if (number != null && typeof headSha === "string" && headSha !== "") {
      return `merged:${number}:${headSha}`;
    }
    return null;
  }

  if (eventName === "pull_request_review") {
    const reviewId = event.review?.id;
    return reviewId != null ? `review:${reviewId}` : null;
  }

  if (eventName === "check_run") {
    const checkRunId = event.check_run?.id;
    // One notification per failed deploy check run: a re-delivery reuses the
    // id, so OpenBot answers 200 and does not start a second run.
    return checkRunId != null ? `deploy-failure:${checkRunId}` : null;
  }

  return null;
}

export function deliveryIdFor(eventName, event) {
  const key = deliveryKeyFor(eventName, event);
  if (key === null) return randomUUID();

  const hex = createHash("sha256").update(key).digest("hex");
  return [
    hex.slice(0, 8),
    hex.slice(8, 12),
    hex.slice(12, 16),
    hex.slice(16, 20),
    hex.slice(20, 32),
  ].join("-");
}

function signed(secret, deliveryId, body, nowMs) {
  const timestamp = String(Math.floor(nowMs / 1000));
  const signature = createHmac("sha256", secret)
    .update(`${timestamp}.${deliveryId}.${body}`)
    .digest("hex");
  return { timestamp, signature };
}

function backoffMs(attempt, baseMs, capMs) {
  const ceiling = Math.min(capMs, baseMs * 2 ** (attempt - 1));
  return Math.round(ceiling * (0.5 + Math.random() * 0.5));
}

export async function deliver({
  url,
  secret,
  eventName,
  event,
  attempts = 4,
  baseMs = 5_000,
  capMs = 20_000,
  sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
  fetchImpl = fetch,
  now = () => Date.now(),
  log = console.log,
  error = console.error,
}) {
  const deliveryId = deliveryIdFor(eventName, event);
  const payload = eventData(eventName, event);
  const body = JSON.stringify({
    type: `github.${eventName}`,
    occurredAt: new Date(now()).toISOString(),
    data: payload,
  });

  let lastFailure = "no attempt";

  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    const { timestamp, signature } = signed(secret, deliveryId, body, now());

    try {
      const response = await fetchImpl(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-OpenBot-Timestamp": timestamp,
          "X-OpenBot-Delivery-Id": deliveryId,
          "X-OpenBot-Signature": `sha256=${signature}`,
        },
        body,
      });

      if (response.status === 200 || response.status === 202) {
        log(
          `OpenBot accepted the event ${response.status} on attempt ${attempt} (delivery ${deliveryId})`,
        );
        return { ok: true, attempts: attempt, status: response.status, deliveryId };
      }

      const text = await response.text();
      lastFailure = `HTTP ${response.status} ${text}`.trim();

      if (!RETRY_STATUSES.has(response.status)) {
        error(`OpenBot refused the event permanently: ${lastFailure}`);
        return { ok: false, attempts: attempt, status: response.status, deliveryId };
      }
    } catch (cause) {
      lastFailure = cause instanceof Error ? cause.message : String(cause);
    }

    if (attempt === attempts) break;

    const waitMs = backoffMs(attempt, baseMs, capMs);
    log(`attempt ${attempt} failed (${lastFailure}); retrying in ${Math.round(waitMs / 1000)}s`);
    await sleep(waitMs);
  }

  error(
    `OpenBot did not accept the event after ${attempts} attempts: ${lastFailure} (delivery ${deliveryId})`,
  );
  return { ok: false, attempts, status: null, deliveryId };
}

export function targetFor(eventName) {
  const specific = {
    pull_request: "OPENBOT_PR_MERGED_URL",
    pull_request_review: "OPENBOT_REVIEW_URL",
    workflow_run: "OPENBOT_CHECK_FAILED_URL",
    check_run: "OPENBOT_DEPLOY_FAILED_URL",
  }[eventName];

  // GitHub Actions passes an unset secret as an empty string, which must fall
  // through to the next URL instead of posting to nowhere.
  const firstNonEmpty = (values) => {
    for (const value of values) {
      if (typeof value === "string" && value !== "") return value;
    }
    return undefined;
  };

  return {
    url: firstNonEmpty([
      specific ? process.env[specific] : undefined,
      eventName === "check_run" ? process.env.OPENBOT_CHECK_FAILED_URL : undefined,
      process.env.OPENBOT_WEBHOOK_URL,
    ]),
    secret: process.env.OPENBOT_WEBHOOK_SECRET,
  };
}

async function main() {
  const eventName = process.env.GITHUB_EVENT_NAME ?? process.env.EVENT_NAME;
  const { url, secret } = targetFor(eventName);

  if (!url || !secret) {
    console.log("OpenBot webhook secrets are not set; skipping.");
    return;
  }
  if (!eventName) {
    throw new Error("GITHUB_EVENT_NAME is not set");
  }

  const event = JSON.parse(fs.readFileSync(process.env.GITHUB_EVENT_PATH, "utf8"));
  const numberFromEnv = (name) => {
    const raw = process.env[name];
    if (raw === undefined || raw === "") return undefined;
    const value = Number(raw);
    return Number.isFinite(value) ? value : undefined;
  };

  if (!shouldSend(eventName, event, { pullRequestState: process.env.OPENBOT_CI_PR_STATE })) {
    return;
  }

  // GitHub sometimes leaves workflow_run.pull_requests empty even for a pull
  // request run. The workflow resolves the number with the API and passes it, so
  // the payload still names the pull request it is about.
  const run = event.workflow_run;
  const pullRequestNumber = numberFromEnv("OPENBOT_CI_PR_NUMBER");
  if (eventName === "workflow_run" && run && !run.pull_requests?.length && pullRequestNumber != null) {
    event.workflow_run = { ...run, pull_requests: [{ number: pullRequestNumber }] };
  }

  const result = await deliver({
    url,
    secret,
    eventName,
    event,
    attempts: numberFromEnv("OPENBOT_NOTIFY_ATTEMPTS"),
    baseMs: numberFromEnv("OPENBOT_NOTIFY_BASE_MS"),
    capMs: numberFromEnv("OPENBOT_NOTIFY_CAP_MS"),
  });

  if (!result.ok) process.exit(1);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((cause) => {
    console.error(cause);
    process.exit(1);
  });
}
