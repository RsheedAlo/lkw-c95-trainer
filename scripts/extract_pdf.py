"""
Extract questions + answer options + correct answers (checkboxes) from the Fragenkatalog PDF.

Requirements:
  pip install pymupdf

Usage:
  python scripts/extract_pdf.py data/Fragenkatalog_Stand_20250807.pdf data/questions_all.json
  python scripts/extract_pdf.py data/Fragenkatalog_Stand_20250807.pdf data/questions_C.json --only-c
"""
import argparse
import hashlib
import json
import os
import re
import time
from typing import Dict, List, Tuple

import fitz  # PyMuPDF

CHECK_GLYPHS = set("xX✓✔✗✘■●")
NOISE_RE = re.compile(r"^Seite\s+\d+\s+von\s+\d+", re.IGNORECASE)

CONFIDENCE_THRESHOLD = 0.75


def is_noise_line(text: str) -> bool:
    t = text.strip()
    return t == "Fragenkatalog" or bool(NOISE_RE.match(t))


def extract_lines(page) -> List[Dict]:
    data = page.get_text("dict")
    lines = []
    for block in data.get("blocks", []):
        if block.get("type") != 0:
            continue
        for line in block.get("lines", []):
            spans = sorted(line.get("spans", []), key=lambda s: s["bbox"][0])
            text = "".join(s.get("text", "") for s in spans).strip()
            if not text or is_noise_line(text):
                continue
            x0 = min(s["bbox"][0] for s in spans)
            y0 = min(s["bbox"][1] for s in spans)
            x1 = max(s["bbox"][2] for s in spans)
            y1 = max(s["bbox"][3] for s in spans)
            lines.append({"text": text, "bbox": (x0, y0, x1, y1)})
    lines.sort(key=lambda l: (l["bbox"][1], l["bbox"][0]))
    return lines


def extract_mark_glyphs(page) -> List[Dict]:
    data = page.get_text("dict")
    marks = []
    for block in data.get("blocks", []):
        if block.get("type") != 0:
            continue
        for line in block.get("lines", []):
            for span in line.get("spans", []):
                txt = span.get("text", "")
                if any(ch in CHECK_GLYPHS for ch in txt):
                    marks.append({"text": txt, "bbox": tuple(span["bbox"])})
    return marks


def extract_checkboxes(page) -> List[Dict]:
    boxes = []
    for dr in page.get_drawings():
        r = dr["rect"]
        w, h = r.width, r.height
        if w < 5 or h < 5 or w > 24 or h > 24:
            continue
        if abs(w - h) > 2.0:
            continue
        if r.x0 > 220:
            continue
        if dr.get("type") not in ("s", "fs", "f", "sf"):
            continue
        boxes.append({"bbox": (r.x0, r.y0, r.x1, r.y1)})

    boxes.sort(key=lambda b: (b["bbox"][1], b["bbox"][0]))

    deduped = []
    for b in boxes:
        x0, y0, x1, y1 = b["bbox"]
        if any(abs(x0 - d["bbox"][0]) < 1.0 and abs(y0 - d["bbox"][1]) < 1.0 for d in deduped):
            continue
        deduped.append(b)
    return deduped


def rect_intersects(a: Tuple[float, float, float, float], b: Tuple[float, float, float, float]) -> bool:
    return fitz.Rect(a).intersects(fitz.Rect(b))


def ink_density(page, bbox: Tuple[float, float, float, float]) -> float:
    rect = fitz.Rect(bbox)
    pad = min(rect.width, rect.height) * 0.15
    rect = fitz.Rect(rect.x0 + pad, rect.y0 + pad, rect.x1 - pad, rect.y1 - pad)
    if rect.is_empty:
        return 0.0
    pix = page.get_pixmap(clip=rect, colorspace=fitz.csGRAY, dpi=150)
    samples = pix.samples
    if not samples:
        return 0.0
    dark = sum(1 for v in samples if v < 200)
    return dark / len(samples)


def parse_question_headers(lines: List[Dict]) -> List[Dict]:
    headers = []
    for idx, line in enumerate(lines):
        if line["text"].startswith("Frage:"):
            m = re.search(r"Frage:\s*(\d+)", line["text"])
            if not m:
                continue
            headers.append({"idx": idx, "nr": int(m.group(1)), "bbox": line["bbox"]})
    return headers


def find_line(lines: List[Dict], start_idx: int, prefix: str) -> Tuple[int, Dict]:
    for i in range(start_idx, min(start_idx + 6, len(lines))):
        if lines[i]["text"].startswith(prefix):
            return i, lines[i]
    return -1, {}


def line_center_y(line: Dict) -> float:
    y0, y1 = line["bbox"][1], line["bbox"][3]
    return (y0 + y1) / 2.0


def clean_answer_text(text: str) -> str:
    m = re.match(r"^[A-F][\).]\s*(.*)$", text)
    return m.group(1) if m else text


def collect_answer_text(lines: List[Dict], start_line: Dict, next_box_y0: float) -> str:
    parts = [clean_answer_text(start_line["text"])]
    x0 = start_line["bbox"][0]
    y1 = start_line["bbox"][3]
    for ln in lines:
        if ln is start_line:
            continue
        ly0, ly1 = ln["bbox"][1], ln["bbox"][3]
        if ly0 <= y1:
            continue
        if ly0 >= next_box_y0 - 2:
            break
        if ln["bbox"][0] < x0 - 2:
            continue
        if ln["text"].startswith(("Frage:", "Klasse:", "Ziffer:")):
            continue
        parts.append(ln["text"])
        y1 = ly1
    return "\n".join(parts).strip()


def assign_answers(lines: List[Dict], boxes: List[Dict], q_top: float, q_bottom: float) -> List[str]:
    q_lines = [l for l in lines if l["bbox"][1] >= q_top and l["bbox"][3] <= q_bottom + 1]
    answers = []
    for idx, box in enumerate(boxes):
        bx0, by0, bx1, by1 = box["bbox"]
        box_cy = (by0 + by1) / 2.0
        candidates = [l for l in q_lines if l["bbox"][0] > bx1 + 4 and abs(line_center_y(l) - box_cy) <= 6]
        if not candidates:
            candidates = [l for l in q_lines if l["bbox"][0] > bx1 + 4]
            candidates.sort(key=lambda l: abs(line_center_y(l) - box_cy))
        if not candidates:
            answers.append("")
            continue
        start_line = candidates[0]
        next_box_y0 = q_bottom + 999
        if idx + 1 < len(boxes):
            next_box_y0 = boxes[idx + 1]["bbox"][1]
        answers.append(collect_answer_text(q_lines, start_line, next_box_y0))
    return answers


def extract_question_block(lines: List[Dict], header: Dict, next_header: Dict, boxes: List[Dict]) -> Dict:
    idx = header["idx"]
    start_y = header["bbox"][1]
    end_y = next_header["bbox"][1] if next_header else 10_000

    klasse_idx, klasse_line = find_line(lines, idx + 1, "Klasse:")
    ziffer_idx, ziffer_line = find_line(lines, idx + 1, "Ziffer:")

    klasse = klasse_line.get("text", "").replace("Klasse:", "").strip()
    ziffer = ziffer_line.get("text", "").replace("Ziffer:", "").strip()

    q_boxes = [b for b in boxes if start_y <= b["bbox"][1] < end_y]
    q_boxes.sort(key=lambda b: (b["bbox"][1], b["bbox"][0]))

    question_lines = []
    text_start_y = lines[idx]["bbox"][3] if idx < len(lines) else start_y
    if ziffer_idx >= 0:
        text_start_y = lines[ziffer_idx]["bbox"][3]

    if q_boxes:
        first_box_y0 = q_boxes[0]["bbox"][1]
        question_lines = [l for l in lines if text_start_y <= l["bbox"][1] < first_box_y0 - 2]
    else:
        question_lines = [l for l in lines if text_start_y <= l["bbox"][1] < end_y]

    question_text = "\n".join([l["text"] for l in question_lines]).strip()
    answers = assign_answers(lines, q_boxes, start_y, end_y) if q_boxes else []

    return {
        "nr": header["nr"],
        "klasse": klasse,
        "ziffer": ziffer,
        "frage": question_text,
        "optionen": answers,
        "page_top": start_y,
        "page_bottom": end_y,
        "checkboxes": q_boxes,
    }


def detect_correct(page, q_boxes: List[Dict], marks: List[Dict]) -> Tuple[List[int], bool, List[Dict]]:
    if not q_boxes:
        return [], True, []

    densities = []
    for b in q_boxes:
        b["density"] = ink_density(page, b["bbox"])
        densities.append(b["density"])

    median = sorted(densities)[len(densities) // 2]
    for b in q_boxes:
        b["has_glyph"] = any(rect_intersects(b["bbox"], m["bbox"]) for m in marks)

    checked = []
    ambiguous = False
    for i, b in enumerate(q_boxes):
        if b["has_glyph"]:
            checked.append(i)
            continue
        if b["density"] > median + 0.10:
            checked.append(i)
        elif b["density"] > median + 0.02:
            ambiguous = True

    if not checked:
        return [], True, q_boxes

    checked_dens = [densities[i] for i in checked if i < len(densities)]
    unchecked_dens = [d for i, d in enumerate(densities) if i not in checked]
    separation_ok = False
    if checked_dens and unchecked_dens:
        separation_ok = (min(checked_dens) - max(unchecked_dens)) >= 0.04

    needs_review = ambiguous or not separation_ok
    if needs_review:
        return [], True, q_boxes

    return checked, False, q_boxes


def is_class_c(klasse: str) -> bool:
    return bool(re.search(r"\bC1E\b|\bC1\b|\bCE\b|\bC\b", klasse or ""))


def enrich(q: Dict, page_no: int, correct: List[int], needs_review: bool, checkboxes: List[Dict]) -> Dict:
    idx_to_letter = ["A", "B", "C", "D", "E", "F"]
    out = {
        "id": q["nr"],
        "ziffer": q.get("ziffer", ""),
        "klasse": q.get("klasse", ""),
        "frage_de": q.get("frage", ""),
        "answers_de": q.get("optionen", []),
        "correct": correct,
        "correct_letters": [idx_to_letter[i] for i in correct],
        "frage_ar": "",
        "answers_ar": [""] * len(q.get("optionen", [])),
        "meta": {"page": page_no},
        "needs_review": needs_review,
    }
    if needs_review and checkboxes:
        out["checkboxes"] = [{"bbox": b["bbox"]} for b in checkboxes]
    return out


def normalize_text(s: str) -> str:
    return re.sub(r"[^a-z0-9äöüß]", "", s.lower())


def validator_report(questions: List[Dict]) -> Dict:
    total = len(questions)
    zero_correct = sum(1 for q in questions if len(q.get("correct", [])) == 0)
    multi_correct = sum(1 for q in questions if len(q.get("correct", [])) > 1)
    needs_review = sum(1 for q in questions if q.get("needs_review"))

    dup_map: Dict[str, List[int]] = {}
    for q in questions:
        key = normalize_text(q.get("frage_de", "")) + "|" + "|".join(
            normalize_text(a) for a in q.get("answers_de", [])
        )
        h = hashlib.sha1(key.encode("utf-8")).hexdigest()
        dup_map.setdefault(h, []).append(q["id"])
    duplicates = [ids for ids in dup_map.values() if len(ids) > 1]

    return {
        "total_questions": total,
        "zero_correct": zero_correct,
        "multi_correct": multi_correct,
        "needs_review": needs_review,
        "duplicates": duplicates,
        "duplicates_count": len(duplicates),
    }


def backup_existing(path: str) -> None:
    if not os.path.exists(path):
        return
    ts = time.strftime("%Y%m%d_%H%M%S")
    base, ext = os.path.splitext(path)
    backup = f"{base}.bak_{ts}{ext}"
    os.replace(path, backup)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("pdf")
    ap.add_argument("out_json")
    ap.add_argument("--only-c", action="store_true")
    args = ap.parse_args()

    doc = fitz.open(args.pdf)
    all_out = []

    for pno in range(doc.page_count):
        page = doc.load_page(pno)
        lines = extract_lines(page)
        boxes = extract_checkboxes(page)
        marks = extract_mark_glyphs(page)

        headers = parse_question_headers(lines)
        for i, header in enumerate(headers):
            next_header = headers[i + 1] if i + 1 < len(headers) else None
            q = extract_question_block(lines, header, next_header, boxes)
            correct, needs_review, cb = detect_correct(page, q["checkboxes"], marks)
            out_q = enrich(q, pno + 1, correct, needs_review, cb)
            all_out.append(out_q)

    if args.only_c:
        all_out = [q for q in all_out if is_class_c(q.get("klasse", ""))]

    report = validator_report(all_out)

    backup_existing(args.out_json)
    with open(args.out_json, "w", encoding="utf-8") as f:
        json.dump(all_out, f, ensure_ascii=False, indent=2)

    report_path = args.out_json + ".report.json"
    with open(report_path, "w", encoding="utf-8") as f:
        json.dump(report, f, ensure_ascii=False, indent=2)

    print(f"Saved {len(all_out)} questions -> {args.out_json}")
    print(f"Report -> {report_path}")
    print(json.dumps(report, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
