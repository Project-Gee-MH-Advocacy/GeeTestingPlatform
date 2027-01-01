import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;

/** Mutate one template field at a time and verify failures at the CLI boundary. */
final class TemplatesTest extends PlatformTest {
    private static final String JSON = """
        {"Parameters":{"Bucket":{}},"Resources":{
          "Queue":{"Type":"AWS::SQS::Queue"},
          "Worker":{"Type":"AWS::Lambda::Function","Properties":{
            "Runtime":"java21","Handler":"fixture.Worker::run",
            "Code":{"S3Bucket":{"Ref":"Bucket"},"S3Key":"worker.zip"},
            "Tags":[{"Ref":"AWS::Region"},{"Fn::GetAtt":["Queue","Arn"]}]}}}}
        """;
    private static final String YAML = """
        # Synthetic package

        Parameters:
          Bucket:
            Type: String
        Resources:
          Queue:
            Type: AWS::SQS::Queue
          Worker:
            Type: AWS::Lambda::Function
            Properties:
              Runtime: java21
              Handler: fixture.Worker::run
              Code:
                S3Bucket: !Ref Bucket
                S3Key: worker.zip
                S3ObjectVersion: !Ref AWS::Region
        Outputs:
          QueueArn:
            Value: !GetAtt Queue.Arn
        """;

    private static void reject(Path file, String text) throws Exception {
        Files.writeString(file, text);
        invalid(() -> Templates.main(new String[]{file.toString()}));
    }

    private static void mutate(Path file, String original, String token, String... replacements) throws Exception {
        check(original.contains(token));
        for (String replacement : replacements) reject(file, original.replace(token, replacement));
    }

    static void run() throws Exception {
        Path file = Files.createTempFile("gee-template-", ".txt");
        try {
            invalid(() -> Templates.main(new String[0]));
            for (String text : List.of(JSON, YAML, "{\"Resources\":{\"Q\":{\"Type\":\"AWS::SQS::Queue\"}}}")) {
                Files.writeString(file, text);
                Templates.main(new String[]{file.toString()});
            }
            reject(file, "{}");
            reject(file, "{\"Resources\":{}}");
            mutate(file, JSON, "\"Worker\"", "\"bad-id\"");
            mutate(file, JSON, "\"Type\"", "\"Unknown\"");
            mutate(file, JSON, "AWS::SQS::Queue", "Queue");
            for (String key : List.of("Properties", "Code", "S3Bucket", "S3Key")) {
                mutate(file, JSON, key, "Missing");
            }
            mutate(file, JSON, "\"S3Key\"", "\"ZipFile\":\"inline\",\"S3Key\"");
            mutate(file, JSON, "\"Ref\":\"Bucket\"", "\"Ref\":\"Missing\"");
            mutate(file, JSON, "[\"Queue\",\"Arn\"]", "[\"Queue\"]", "[\"Missing\",\"Arn\"]");
            for (String text : List.of(JSON, YAML)) {
                mutate(file, text, "java21", "java17");
                mutate(file, text, "fixture.Worker::run", "invalid");
            }
            for (String broken : List.of("Resources:", "Resources:\n    Type: AWS::SQS::Queue", "Resources:\n Q:",
                    "Resources:\n\tBad:", "Resources:\n  ZipFile: inline", "Bad-Section:", "NoColon",
                    "Resources:\nResources:", "Resources:\n  bad-id:", "Resources:\n  NoColon",
                    "Parameters:\n  A:\nResources:\n  A:", "Resources:\n  Q:\n    Nothing: value")) {
                reject(file, broken);
            }
            mutate(file, YAML, "AWS::SQS::Queue", "Queue", "AWS::SQS::Queue\n    Type: AWS::SQS::Queue");
            mutate(file, YAML, "Handler: fixture.Worker::run", "Missing: handler",
                    "Handler: fixture.Worker::run\n      Handler: fixture.Worker::run");
            mutate(file, YAML, "S3ObjectVersion:", "Missing:");
            mutate(file, YAML, "!Ref Bucket", "!Ref Missing");
        } finally {
            Files.deleteIfExists(file);
        }
    }
}
