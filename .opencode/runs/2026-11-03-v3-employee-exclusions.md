# v3 employee exclusions

Date: 2026-11-03

Target: production D1 database `baobivanphat-v3`.

Action: delete the `NV-00012` and `NV-00031` identities, and clear the session table. v2 was not
touched.

## Deleted identities

```text
code       name                 phone       user_id
NV-00012   Nguyễn Quỳnh Anh     0335676487  156c69ac-d763-4786-bcb9-ae9f95f3d20f
NV-00031   Nguyễn Văn Điều      NV-00031   89fd8023-333e-4af6-af4f-6f6414ee2d5b
```

`NV-00031` carried the eight-character import placeholder `NV-00031` instead of a phone number.

## Production state

```text
employee rows   33
user rows       33
account rows    33
session rows    0
```

```text
technician         21
director           2
sales              5
accountant         4
workshop_manager   1
warehouse          0
TOTAL              33
```

Absence checks:

```text
employee rows for NV-00012 or NV-00031        0
user rows with phone 0335676487 or NV-00031   0
account rows for the two deleted user ids     0
```

## Sign-in probes

```text
POST /api/auth/sign-in/phone-number  0335676487  -> 401  {"error":"wrong_credentials"}
POST /api/auth/sign-in/phone-number  NV-00031    -> 401  {"error":"wrong_credentials"}
```

The session table remained empty after both probes.

## Audit trail

`sign_in_attempt` was not deleted or edited. It holds 5 rows after the two probes; each probe added
its own `wrong_password` row for its phone.

## Import guard

`scripts/import-v2-employees.mjs` hard-codes `EXCLUDED_CODES = ["NV-00012", "NV-00031"]`.

Dry run against the live v2 and v3 databases:

```json
{
  "v2Rows": 35,
  "excluded": ["NV-00012", "NV-00031"],
  "alreadyPresent": 33,
  "toInsert": 0
}
```

The same result with `--apply`: `toInsert: 0`, `nothing to insert`. A rerun cannot recreate either
code.
