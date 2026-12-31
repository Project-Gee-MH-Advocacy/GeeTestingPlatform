# Service contracts

[GeeTestingPlatform](../README.md) · [Local setup](../README.md#run-the-13-contributor-suites) · [Technical documentation](https://github.com/Project-Gee-MH-Advocacy/GeeTechnicalDocumentation/blob/main/examples/GeeTestingPlatform.md)

From the repository root, use Python 3.12 in a virtual environment.

```sh
python3 -m pip install -r services/requirements.txt
python3 services/run.py
```

The default run executes 36 shared cases and five simulated operator exercises. The runner
clears AWS environment settings, disables the local AWS profile and rejects Python network connections.
Moto models DynamoDB, queue messages and object versions. In-memory doubles represent login,
mail, model replies, account changes and review decisions. The media inputs are short text markers.
The pagination check creates and reads a real temporary PDF in memory.

| Shared cases | Coverage |
| --- | --- |
| 8 member sign-in | Challenge replay, setup, expiry, revoked grants, origin, role and rate checks |
| 2 mail | Mock destination, verified mailbox, duplicate entries and rejected aliases |
| 4 model activation | Quota, regional routing, logging, SDK request shape and cooldown |
| 9 watch | Model identity, reply filtering, failed delivery, alerts and idempotence |
| 5 advocacy | Source changes, conflicts, missing references and expiry |
| 8 processing | Intake, scanning, version checks, queue delivery, permissions, draft copies and pagination |

The extra exercises model batch isolation for 100 drafts, record restore across 24 revisions,
storage and queue controls, alarm and backup outcomes, and speech labels. These check the expected
behaviour on synthetic inputs. They cannot verify deployment settings, backups, real transcription,
actual mailbox delivery, or a live authentication service.

## Optional checkout comparison

Maintainers can run the same 36 shared cases against an authorized local release checkout by
setting `GEE_SOURCE_ROOT` to the directory containing `outputs/`. Install the release's
`outputs/AWS/dev/requirements.txt` in that environment too. This selects the checkout's
implementation and fictional fixtures instead of the public doubles. The five synthetic
operator exercises are separate from this comparison. The runner never starts a live DEV test.

Review code before running it alongside any private checkout. Keep that checkout separate from
public pull requests and do not copy its sources, media, account settings or artifacts here.
