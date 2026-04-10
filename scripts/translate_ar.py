"""
Translate questions to Arabic and write a new JSON file.

This is a *build step* so the website stays fully offline afterwards.

Requirements:
  pip install openai

Usage:
  export OPENAI_API_KEY="..."
  python scripts/translate_ar.py data/questions_C.json data/questions_C_ar.json

Tip:
  Run it in batches and checkpoint often (the file can be big).
"""
import argparse, json, os, time
from openai import OpenAI

SYSTEM = "You translate driving theory questions from German to Arabic. Keep meaning exact, keep it short and clear."
USER_TEMPLATE = """Translate to Modern Standard Arabic (MSA).
Return STRICT JSON ONLY with keys: frage_ar, answers_ar (array).
Do not add extra keys.

Frage (DE): {frage}
Antworten (DE):
{answers}
"""

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("in_json")
    ap.add_argument("out_json")
    ap.add_argument("--model", default=os.getenv("OPENAI_MODEL","gpt-4o-mini"))
    ap.add_argument("--sleep", type=float, default=0.0)
    args = ap.parse_args()

    client = OpenAI()

    with open(args.in_json, "r", encoding="utf-8") as f:
        data = json.load(f)

    out = []
    for idx, q in enumerate(data, 1):
        if q.get("frage_ar") and any(q.get("answers_ar") or []):
            out.append(q); continue

        answers = "\\n".join([f"{chr(65+i)}. {a}" for i,a in enumerate(q["answers_de"])])
        prompt = USER_TEMPLATE.format(frage=q["frage_de"], answers=answers)

        resp = client.chat.completions.create(
            model=args.model,
            messages=[
                {"role":"system","content":SYSTEM},
                {"role":"user","content":prompt},
            ],
            temperature=0
        )

        # model returns JSON string
        txt = resp.choices[0].message.content.strip()
        try:
            tr = json.loads(txt)
            q["frage_ar"] = tr.get("frage_ar","")
            q["answers_ar"] = tr.get("answers_ar", [""]*len(q["answers_de"]))
        except Exception:
            # keep empty if parsing failed
            pass

        out.append(q)

        if idx % 25 == 0:
            print(f"{idx}/{len(data)} done...")

        if args.sleep:
            time.sleep(args.sleep)

    with open(args.out_json, "w", encoding="utf-8") as f:
        json.dump(out, f, ensure_ascii=False, indent=2)

    print(f"Saved -> {args.out_json}")

if __name__ == "__main__":
    main()
