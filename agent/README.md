# GeeTestingPlatform agent contract

[GeeTestingPlatform](../README.md) · [Local setup](../README.md#run-the-13-contributor-suites) · [Technical documentation](https://github.com/Project-Gee-MH-Advocacy/GeeTechnicalDocumentation/blob/main/documentation/examples/GeeTestingPlatform.md)

The [Java consumer contract](src/com/projectgee/testing/AgentContract.java) exercises a synthetic
development handler with a fixed library question. It checks exactly what a caller can see after
success, withheld evidence, cancellation, interruption and recovery.

The public adapter sends the original scenario-only messages. The private build also exercises
versioned requests, validates the response envelope and checks legacy compatibility. Keep these counts
separate when recording results. See the [DEV contract](https://github.com/Project-Gee-MH-Advocacy/GeeTechnicalDocumentation#java-development-stack).

## 1. Run the offline suite

From the repository root, use Bash and JDK 21.

```bash
bash agent/test.sh
```

Expect the compiler version and `Gee agent consumer contract checks passed`. The wrapper removes its
temporary classes on exit. A compile warning or an accepted mutation fails the run. No account,
network, private checkout or model is required.

The [mutation tests](test/com/projectgee/testing/AgentContractTest.java) first run a conforming stub.
They then omit fields, alter citations, change the coverage type, leak an extra answer on failure,
accept malformed requests and break recovery. Each faulty stub must trigger an assertion.
The offline suite tests the contract itself. Run the same verifier against the actual adapter separately.

## 2. Connect a development adapter

Compile the contract source alongside the integration test. Pass a bounded, synchronous
`Function<Map<String, Object>, Map<String, Object>>` to the verifier. The adapter owns timeouts.
The verifier calls it sequentially, using the same instance throughout the run.

```java
com.projectgee.testing.AgentContract.verify(handler::handle);
```

```mermaid
flowchart TD
    accTitle: Development handler contract
    accDescr: Check a fixed answer, exercise negative cases and repeat the original request to detect stale state.
    A["Ready fixture"] --> B{"Exact answer and evidence?"}
    B -->|Yes| C["Failures and malformed requests"]
    C --> D{"Only the expected outcome?"}
    D -->|Yes| E["Repeat ready fixture"]
    E --> F{"Original reply restored?"}
    F -->|Yes| G["Pass"]
    B -->|No| H["Fail with a case label"]
    D -->|No| H
    F -->|No| H
```

The first and last requests both use `{"scenario":"map"}`. Each valid request contains exactly
one case-sensitive string field. The ready response must match these five fields.

```json
{
  "outcome": "ready",
  "answer": "Printed maps are available at the welcome desk.",
  "ask": "Could you explain where to find a map?",
  "citations": ["guide"],
  "coveragePercent": 100
}
```

Coverage is a Java `Integer` for this fixed evidence example. The contract makes no probability estimate.
All other responses contain only `outcome`. Even an empty additional field fails.

| Scenario                                           | Required outcome |
| -------------------------------------------------- | ---------------- |
| unsupported, missing, stale, unsafe, unknown       | unavailable      |
| Empty map, wrong key, extra field or invalid value | unavailable      |
| cancel                                             | cancelled        |
| timeout                                            | timed_out        |
| interrupted                                        | interrupted      |

Invalid values include a number, null, padded text and uppercase text. For example,
`{"scenario":"map","extra":true}` must return `{"outcome":"unavailable"}`.

## 3. Diagnose a failure

The first mismatch, null response, adapter runtime exception or assertion triggers an `AssertionError`
with a fixed case label. The verifier never logs a map or forwards an adapter exception.
Use the label to reproduce the synthetic case. Do not capture live conversations or private logs.

Keep the last compatible contract revision pinned in each consumer. If a producer change breaks the
contract, restore the matching pair and rerun the adapter verification. Review any intentional change
to the response shape together with the stub, negative cases and this guide.
