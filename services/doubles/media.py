"""A tiny PDF fixture used to check draft, approval and pagination assertions."""
from io import BytesIO
from reportlab.pdfgen.canvas import Canvas


def valid_size(value):
    return type(value) is int and 0 < value <= 20_000_000_000


def page_uid(record, index):
    return f"{record['id']}/{record['seq']}/{index}"


def detect(data):
    if not data or b"\x00" in data:
        raise ValueError("Invalid sample")
    head = data.partition(b":")[0].decode()
    return head if head in {"image", "video", "audio"} else "text"


def process(kind, data, record):
    notes = data.decode().splitlines()
    output = BytesIO()
    pdf = Canvas(output)
    pages = []
    for start in range(0, len(notes), 40):
        if record["draft"]:
            pdf.drawString(40, 800, "DRAFT")
        else:
            pages.append(page_uid(record, len(pages) + 1))
            pdf.drawString(40, 800, pages[-1])
            pdf.drawString(40, 780, "DO NOT SHARE OR REDISTRIBUTE")
        for line, text in enumerate(notes[start:start + 40]):
            pdf.drawString(40, 750 - line * 16, text)
        pdf.showPage()
    pdf.save()
    return {"copy.pdf": output.getvalue()}, {"pageUIDs": pages, "kind": kind}
