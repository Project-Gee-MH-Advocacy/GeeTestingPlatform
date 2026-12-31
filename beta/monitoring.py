"""Validate fictional request payloads against local botocore models without creating a client."""
import os
import sys

from botocore.exceptions import ParamValidationError
from botocore.session import get_session
from botocore.validate import validate_parameters


def offline(event, args):
    if event in {"socket.connect", "socket.sendto", "socket.getaddrinfo"}:
        raise RuntimeError("Monitoring tests are offline")


def check():
    if not __debug__:
        raise RuntimeError("Disable Python optimization for tests")
    sys.addaudithook(offline)
    os.environ.update(AWS_CONFIG_FILE=os.devnull, AWS_SHARED_CREDENTIALS_FILE=os.devnull,
                      AWS_EC2_METADATA_DISABLED="true", BOTO_CONFIG=os.devnull)
    session = get_session()
    alarm_spec = session.get_service_model("cloudwatch").operation_model("PutMetricAlarm").input_shape
    budget_spec = session.get_service_model("budgets").operation_model("CreateBudget").input_shape

    account = "0" * 12
    for name, metric, threshold in (("api", "5xx", 2), ("delay", "Latency", 2000),
                                    ("handler", "Errors", 1), ("answers", "Errors", 1)):
        function = metric == "Errors"
        alarm = dict(AlarmName=name, MetricName=metric,
                     Namespace="AWS/Lambda" if function else "AWS/ApiGateway",
                     Dimensions=[dict(Name="FunctionName" if function else "ApiId", Value="test-" + name)],
                     Period=300, EvaluationPeriods=1, Threshold=threshold,
                     ComparisonOperator="GreaterThanOrEqualToThreshold", TreatMissingData="missing",
                     AlarmActions=[f"arn:aws:sns:ca-central-1:{account}:synthetic"])
        alarm.update(dict(ExtendedStatistic="p95") if name == "delay" else dict(Statistic="Sum"))
        validate_parameters(alarm, alarm_spec)

    alerts = [dict(Notification=dict(NotificationType="ACTUAL", ComparisonOperator="GREATER_THAN",
                                     Threshold=value, ThresholdType="PERCENTAGE"),
                   Subscribers=[dict(SubscriptionType="EMAIL", Address="test@example.invalid")])
              for value in (50, 80, 100)]
    budget = dict(AccountId=account, Budget=dict(BudgetName="test", BudgetType="COST",
                  TimeUnit="MONTHLY", BudgetLimit=dict(Amount="10", Unit="USD")),
                  NotificationsWithSubscribers=alerts)
    validate_parameters(budget, budget_spec)

    for data, shape, key in ((alarm, alarm_spec, "AlarmName"), (budget, budget_spec, "AccountId")):
        incomplete = data.copy()
        del incomplete[key]
        try:
            validate_parameters(incomplete, shape)
        except ParamValidationError:
            continue
        raise AssertionError(f"Accepted missing {key}")


if __name__ == "__main__":
    check()
