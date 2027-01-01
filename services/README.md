# Java 21 service contracts

[GeeTestingPlatform](../README.md) · [Local setup](../README.md#run-the-13-contributor-suites) · [Technical documentation](https://github.com/Project-Gee-MH-Advocacy/GeeTechnicalDocumentation/blob/main/documentation/examples/GeeTestingPlatform.md)

From the repository root, run the contracts with JDK 21. No package install or cloud profile is needed.

```sh
java services/Run.java
```

The [runner](Run.java) compiles with `--release 21` in a temporary directory. A separate JVM runs 36 service cases and five operator exercises with an empty environment, the base Java module and a [read-only policy](offline.policy) denying network access. JDK 21 prints its standard Security Manager deprecation warning when it applies this policy.

The [fixtures](doubles/) keep object versions, tags, queue messages, login grants, model replies and mail delivery in memory. Short text markers stand in for recordings and images. The pagination check follows page references in a generated in-memory PDF.

| Shared IDs | Cases | Coverage |
| --- | ---: | --- |
| [Member sign-in](cases/AccessChecks.java) | 8 | Challenge replay, setup, expiry, revoked grants, origin, role and rate checks |
| [Mail](cases/AccessChecks.java) | 2 | Destination, verified mailbox, duplicate entries and rejected aliases |
| [Model activation](cases/ModelChecks.java) | 4 | Quota, regional routing, logging, request shape and cooldown |
| [Watch](cases/ModelChecks.java) | 9 | Model identity, reply filtering, failed delivery, alerts and idempotence |
| [Advocacy](cases/SourceChecks.java) | 5 | Source changes, conflicts, missing references and expiry |
| [Processing](cases/ProcessingChecks.java) | 8 | Intake, scanning, versions, queue delivery, permissions, draft copies and pagination |

Five [operator exercises](cases/Exercises.java) cover 100 isolated drafts, 24 record revisions, storage and queue controls, alarm and backup outcomes, and speech labels. Synthetic checks cannot verify deployed AWS settings, backups, transcription, email or a live authentication service.

## Compare an authorized checkout

Maintainers can set `GEE_SOURCE_ROOT` to a clean, reviewed release checkout and run `java services/Run.java` directly. In that mode the runner reads the shared case IDs, clears inherited credentials and calls the checkout's Java test launcher once with `all`. The private implementation supplies its own fixtures and assertions. The runner requires a successful exit and exactly one `PASS <case_id>` line for each of the 36 shared IDs. A missing, duplicate, unexpected, skipped or failed case blocks verification.

Review the private launcher before running it. Its code executes locally outside the public fixture JVM's policy. Keep private source, accounts, records and results outside this repository. The ordinary `npm run test:services` command always selects the public fixtures.
