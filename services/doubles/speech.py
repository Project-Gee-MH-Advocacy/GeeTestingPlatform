"""Artificial speech markers only. No recordings or remote transcription."""


def extract(sample):
    return sample.partition(b":voice:")[2]


def turns(report):
    items = report["results"]["items"]
    return [{"speaker": row["label"], "text": row["text"],
             "start": float(row["start"]), "end": float(row["end"])} for row in items]
