# v2 employee import to v3 production

Date: 2026-11-03

Source read: live v2 D1 database `baobivanphat-db`, using a read-only `select` over
`employees` ordered by `code`. No data was written to v2.

Target: live v3 D1 database `baobivanphat-v3`, production.

Deployed Worker version: `f6880f79-2a78-4211-bc20-71428763f0f3`.

Seed endpoint: not enabled. The production deploy bindings were `DB` and `BETTER_AUTH_URL` only.

## Import result

```text
employee rows          35
user rows              35
account rows           35
must_change_password   35
blank short_name       0
blank employee.phone   0
```

## v2 source roles to v3 roles

```text
v2 role            count  v3 role
worker             18     technician
Admin              1      director
technician         5      technician
sales              5      sales
accountant         4      accountant
workshop_manager   1      workshop_manager
director           1      director
TOTAL              35
```

## v3 production role counts

```text
accountant         4
director           2
sales              5
technician         23
workshop_manager   1
warehouse          0
TOTAL              35
```

## Sign-in proof

Imported row:

```text
code                   NV-00001
short_name             GiangTran
role                   accountant
phone                  0705***809
must_change_password   1
```

The shared temporary password is the fixture password already defined in
`src/modules/access/service/seed.ts`; it is not repeated in this log.

```text
POST /api/auth/sign-in/phone-number  -> 200
GET  /api/access/me                  -> 409
{"error":"must_change_password"}
```

## Data note

Eight v2 employees, `NV-00028` through `NV-00035`, have no phone. Their v3
`employee.phone` and `user.phone_number` hold the employee code as a deterministic
placeholder, and `use_app` stays 0. Replace those placeholders with real numbers
before those people sign in.
