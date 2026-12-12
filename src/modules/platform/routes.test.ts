import { DatabaseSync } from "node:sqlite";

import { describe, expect, it } from "vitest";

import { createApp } from "../../../api/app.ts";
import { freshDatabase } from "../../testing/db.ts";
import type { Env } from "./public.ts";
import { routes as accessRoutes } from "../access/routes.ts";
import { createCredentialUser } from "./service/auth.ts";
import { routes as platformRoutes } from "./routes.ts";

function isolatedEnv(env: Env): Env {
  return { ...env, BETTER_AUTH_SECRET: `test-secret-${crypto.randomUUID()}` };
}

function openApp(env: Env) {
  return createApp([
    { routes: accessRoutes },
    { routes: platformRoutes },
  ]);
}

function countUsers(db: DatabaseSync): number {
  const row = db.prepare('select count(*) as total from "user"').get() as {
    total: number;
  };
  return Number(row.total);
}

function countSessions(db: DatabaseSync): number {
  const row = db.prepare("select count(*) as total from session").get() as {
    total: number;
  };
  return Number(row.total);
}

function postJson(url: string, body: unknown): RequestInit {
  return {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  };
}

describe("public email/password auth routes", () => {
  it("POST /api/auth/sign-in/email answers 404 and creates no session", async () => {
    const { db, env: rawEnv } = freshDatabase("v3-auth-routes-");
    const env = isolatedEnv(rawEnv);
    const app = openApp(env);
    await createCredentialUser(env, {
      name: "Ke toan",
      email: "0901000002@baobivanphat.invalid",
      password: "correct horse battery",
      phone: "0901000002",
    });
    const sessionsBefore = countSessions(db);
    const response = await app.request(
      "http://localhost/api/auth/sign-in/email",
      postJson("http://localhost/api/auth/sign-in/email", {
        email: "0901000002@baobivanphat.invalid",
        password: "correct horse battery",
      }),
      env,
    );
    expect(response.status).toBe(404);
    expect(countSessions(db)).toBe(sessionsBefore);
  });

  it("POST /api/auth/sign-up/email answers 404 and creates no user row", async () => {
    const { db, env: rawEnv } = freshDatabase("v3-auth-routes-");
    const env = isolatedEnv(rawEnv);
    const app = openApp(env);
    const usersBefore = countUsers(db);
    const response = await app.request(
      "http://localhost/api/auth/sign-up/email",
      postJson("http://localhost/api/auth/sign-up/email", {
        name: "Nguoi la",
        email: "stranger@example.invalid",
        password: "correct horse battery",
      }),
      env,
    );
    expect(response.status).toBe(404);
    expect(countUsers(db)).toBe(usersBefore);
  });

  it("the email password-reset pair answers 404", async () => {
    const { env: rawEnv } = freshDatabase("v3-auth-routes-");
    const env = isolatedEnv(rawEnv);
    const app = openApp(env);
    for (const path of [
      "/api/auth/request-password-reset",
      "/api/auth/reset-password",
    ]) {
      const response = await app.request(
        `http://localhost${path}`,
        postJson(path, { email: "0901000002@baobivanphat.invalid" }),
        env,
      );
      expect(response.status).toBe(404);
    }
  });

  it("the public phone OTP and password-reset endpoints answer 404", async () => {
    const { env: rawEnv } = freshDatabase("v3-auth-routes-");
    const env = isolatedEnv(rawEnv);
    const app = openApp(env);
    for (const path of [
      "/api/auth/phone-number/send-otp",
      "/api/auth/phone-number/verify",
      "/api/auth/phone-number/request-password-reset",
      "/api/auth/phone-number/reset-password",
    ]) {
      const response = await app.request(
        `http://localhost${path}`,
        postJson(path, { phoneNumber: "0901000002", code: "000000" }),
        env,
      );
      expect(response.status).toBe(404);
    }
  });

  it("internal credential creation still works and phone sign-in still answers", async () => {
    const { env: rawEnv } = freshDatabase("v3-auth-routes-");
    const env = isolatedEnv(rawEnv);
    const app = openApp(env);
    const created = await createCredentialUser(env, {
      name: "Ke toan",
      email: "0901000002@baobivanphat.invalid",
      password: "correct horse battery",
      phone: "0901000002",
    });
    expect(typeof created.userId).toBe("string");
    const response = await app.request(
      "http://localhost/api/auth/sign-in/phone-number",
      postJson("http://localhost/api/auth/sign-in/phone-number", {
        phoneNumber: "0901000002",
        password: "correct horse battery",
      }),
      env,
    );
    expect(response.status).toBe(200);
  });
});
