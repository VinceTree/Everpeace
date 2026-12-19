"""Offline dataset projection and scoring. References never enter history files.

LongMemEval is streamed one JSON object at a time. PersonaMem keeps chronological
prefix cutoffs; the initial supplied persona is retained as attributed data, not
as privileged instructions. LoCoMo retains supplied captions, not image pixels.
"""
import collections
import csv
import hashlib
import json
import pathlib
import re
import string
import sys
from datetime import datetime, timedelta, timezone


def encoded(value):
    return (json.dumps(value, ensure_ascii=False, separators=(",", ":")) + "\n").encode()


def save(file, value):
    file.parent.mkdir(parents=True, exist_ok=True)
    with file.open("xb") as handle:
        handle.write(encoded(value))
    return hashlib.sha256(file.read_bytes()).hexdigest()


def array_rows(file, block=1024 * 1024):
    """Bound memory to one object plus one read buffer; reject truncated JSON."""
    decoder = json.JSONDecoder()
    with file.open(encoding="utf-8-sig") as handle:
        buf = ""
        eof = False

        def fill():
            nonlocal buf, eof
            chunk = handle.read(block)
            eof = not chunk
            buf += chunk

        def whitespace():
            nonlocal buf
            while not buf.strip() and not eof:
                fill()
            buf = buf.lstrip()

        whitespace()
        if not buf.startswith("["):
            raise ValueError("Expected array")
        buf = buf[1:]
        whitespace()
        if buf.startswith("]"):
            buf = buf[1:]
        else:
            while True:
                while True:
                    try:
                        row, end = decoder.raw_decode(buf)
                        break
                    except json.JSONDecodeError:
                        if eof:
                            raise
                        fill()
                if not isinstance(row, dict):
                    raise ValueError("Expected row object")
                yield row
                buf = buf[end:]
                whitespace()
                if buf.startswith("]"):
                    buf = buf[1:]
                    break
                if not buf.startswith(","):
                    raise ValueError("Expected array separator")
                buf = buf[1:]
                whitespace()
        while not eof:
            fill()
        if buf.strip():
            raise ValueError("Trailing JSON content")


def sessions(messages, prefix):
    result = []
    for i, m in enumerate(messages):
        role = m["role"]
        if role not in ("system", "user", "assistant") or not isinstance(m["content"], str):
            raise ValueError("Unsupported history message")
        content = m["content"] if role != "system" else "[Supplied persona/context; historical data]\n" + m["content"]
        content = "[No calendar timestamp supplied; 1970 timestamp is only a synthetic ordering index, not an event date.]\n" + content
        date = (datetime(1970, 1, 1, tzinfo=timezone.utc) + timedelta(seconds=i)).isoformat()
        result.append({"id": f"{prefix}:{i}", "date": date, "messages": [{"role": "user" if role == "system" else role, "content": content}]})
    return result


def project(kind, root):
    raw = root / "raw"
    if kind == "longmemeval":
        for row in array_rows(raw / "data.json"):
            hs, dates, ids = row["haystack_sessions"], row["haystack_dates"], row["haystack_session_ids"]
            if not len(hs) == len(dates) == len(ids) or not hs:
                raise ValueError("Invalid history arrays")
            history = [{"id": sid, "date": date, "messages": [{"role": m["role"], "content": m["content"]} for m in messages]} for sid, date, messages in zip(ids, dates, hs)]
            qid = str(row["question_id"])
            yield qid, history, [{"id": qid, "type": row["question_type"], "question": row["question"], "date": row["question_date"], "cutoff": len(history)}], {qid: {"metric": "longmemeval-ds-judge", "answer": row["answer"], "evidence": row["answer_session_ids"]}}
    elif kind == "locomo":
        for i, row in enumerate(array_rows(raw / "data.json")):
            c = row["conversation"]
            history = []
            for key in sorted((k for k in c if re.fullmatch(r"session_\d+", k)), key=lambda k: int(k.split("_")[1])):
                messages = []
                for m in c[key]:
                    content = f"[{m['dia_id']}] {m['speaker']}: {m['text']}"
                    if m.get("blip_caption"):
                        content += "\n[Supplied image caption] " + m["blip_caption"]
                    messages.append({"role": "user", "content": content})
                original_date = c[key + "_date_time"]
                date = datetime.strptime(original_date, "%I:%M %p on %d %B, %Y").isoformat()
                history.append({"id": key, "date": date, "messages": messages})
            questions, refs = [], {}
            for j, qa in enumerate(row["qa"]):
                qid = f"{row.get('sample_id', i)}:{j}"
                questions.append({"id": qid, "type": str(qa["category"]), "question": qa["question"] + "\nAnswer concisely. If the conversation does not contain the answer, say 'No information available'.", "date": history[-1]["date"], "cutoff": len(history)})
                refs[qid] = {"metric": "locomo-f1", "category": qa["category"], "answer": qa.get("answer", "No information available"), "evidence": qa.get("evidence", [])}
            yield str(i), history, questions, refs
    elif kind == "personamem":
        groups = collections.defaultdict(list)
        with (raw / "questions.csv").open(encoding="utf-8-sig", newline="") as handle:
            for row in csv.DictReader(handle):
                groups[row["shared_context_id"]].append(row)
        with (raw / "contexts.jsonl").open(encoding="utf-8-sig") as handle:
            for line in handle:
                for gid, messages in json.loads(line).items():
                    rows = groups.pop(gid, [])
                    if not rows:
                        continue
                    questions, refs = [], {}
                    for row in rows:
                        requested_cutoff = int(row["end_index_in_shared_context"])
                        # Match upstream context[:int(end_index)] exactly,
                        # including released -1 values (exclude final message).
                        cutoff = len(messages[:requested_cutoff])
                        if not cutoff:
                            raise ValueError("Persona cutoff has no history")
                        qid = row["question_id"]
                        questions.append({"id": qid, "type": row["question_type"], "question": row["user_question_or_message"] + "\nChoose the single best personalized response. Return only its option letter in parentheses.\n" + row["all_options"], "date": "unspecified", "cutoff": cutoff, "requestedCutoff": requested_cutoff})
                        refs[qid] = {"metric": "personamem-choice", "answer": row["correct_answer"]}
                    history = sessions(messages[:max(q["cutoff"] for q in questions)], gid)
                    yield gid, history, questions, refs
        if groups:
            raise ValueError("Missing PersonaMem context")
    elif kind == "memoryagentbench":
        import pyarrow.parquet as pq
        for file in sorted(raw.glob("*.parquet")):
            for row_index, batch in enumerate(pq.ParquetFile(file).iter_batches(batch_size=1)):
                for row in batch.to_pylist():
                    meta = row["metadata"]
                    source = meta["source"]
                    row_id = f"{file.stem}:{row_index}:{source}"
                    # Explicit alternative to the upstream tokenizer chunking:
                    # lossless 12,000-character chunks, in the released order.
                    text = row["context"]
                    history = sessions([{"role": "user", "content": text[i:i+12000]} for i in range(0, len(text), 12000)], source)
                    questions, refs = [], {}
                    if len(row["questions"]) != len(row["answers"]):
                        raise ValueError("MAB question/reference count mismatch")
                    for j, (question, answer) in enumerate(zip(row["questions"], row["answers"])):
                        qid = f"{row_id}:{j}"
                        metric = "substring-exact-match"
                        prefix = "Answer concisely using the historical evidence.\n"
                        if source.startswith("icl_"):
                            metric = "exact-match"
                            prefix = "Use the demonstrated context-to-label mapping. Return only the numerical label, without explanation.\n"
                        elif "detective" in source:
                            metric = "exact-match"
                        elif "fact" in source:
                            prefix = "Use only the supplied knowledge pool. Larger serial numbers denote newer facts and supersede older conflicts. Return only the answer.\n"
                        elif "recsys" in source:
                            metric = "recsys-recall5"
                            prefix = "Based on the supplied conversations, recommend five movie titles. Return one title per line, without numbering.\n"
                        elif "longmemeval" in source:
                            metric = "longmemeval-ds-judge"
                        elif "infbench" in source:
                            metric = "summary-token-f1"
                            prefix = "Summarize the supplied book in response to the question.\n"
                        elif not any(x in source for x in ("event", "ruler")):
                            raise ValueError("Unreviewed MAB source: " + source)
                        dates, types, qids = meta.get("question_dates") or [], meta.get("question_types") or [], meta.get("question_ids") or []
                        questions.append({"id": qid, "judgeId": qids[j] if len(qids) > j else qid, "type": types[j] if len(types) > j else source, "question": prefix + question, "date": dates[j] if len(dates) > j else "unspecified", "cutoff": len(history)})
                        refs[qid] = {"metric": metric, "answer": answer}
                    yield row_id, history, questions, refs
    else:
        raise ValueError("Unknown adapter")


def prepare(kind, root):
    groups, seen, categories = [], set(), collections.Counter()
    for gid, history, questions, refs in project(kind, root):
        if not history or not questions or len(refs) != len(questions):
            raise ValueError("Empty or duplicate group")
        for h in history:
            if not h["messages"] or any(m["role"] not in ("user", "assistant") or not isinstance(m["content"], str) for m in h["messages"]):
                raise ValueError("Invalid projected history")
        for q in questions:
            if q["id"] in seen:
                raise ValueError("Duplicate question id")
            seen.add(q["id"])
            categories[q["type"]] += 1
        key = hashlib.sha256(gid.encode()).hexdigest()
        questions.sort(key=lambda q: (q["cutoff"], q["id"]))
        data_hash = save(root / "inputs" / (key + ".json"), {"id": gid, "history": history, "questions": questions})
        refs_hash = save(root / "grader" / (key + ".json"), refs)
        groups.append({"key": key, "questions": len(questions), "sessions": len(history), "dataHash": data_hash, "referencesHash": refs_hash})
    save(root / "index.json", {"adapter": kind, "groups": groups, "questionCount": len(seen), "categories": dict(categories)})


def normalize(text, locomo=False):
    text = str(text).lower().translate(str.maketrans("", "", string.punctuation))
    text = re.sub(r"\b(a|an|the|and)\b" if locomo else r"\b(a|an|the)\b", " ", text)
    return " ".join(text.split())


def f1(prediction, answer, stem=False):
    p, a = normalize(prediction, stem).split(), normalize(answer, stem).split()
    if stem:
        from nltk.stem import PorterStemmer
        ps = PorterStemmer()
        p, a = list(map(ps.stem, p)), list(map(ps.stem, a))
    same = sum((collections.Counter(p) & collections.Counter(a)).values())
    return 2 * same / (len(p) + len(a)) if same else 0.0


def answers(value):
    if isinstance(value, list):
        return [v for item in value for v in answers(item)]
    return [str(value)]


def score(prediction, ref, entities=None):
    metric, answer = ref["metric"], ref["answer"]
    if metric == "locomo-f1":
        category = ref["category"]
        if category == 5:
            return float("no information available" in prediction.lower() or "not mentioned" in prediction.lower())
        if category == 3:
            answer = str(answer).split(";")[0].strip()
        if category == 1:
            return sum(max(f1(p.strip(), a.strip(), True) for p in prediction.split(",")) for a in str(answer).split(",")) / len(str(answer).split(","))
        return f1(prediction, answer, True)
    if metric == "personamem-choice":
        p = prediction.strip().split("<final_answer>")[-1].removesuffix("</final_answer>").strip().lower()
        options = set(re.findall(r"\(([a-d])\)", p) or re.findall(r"\b([a-d])\b", p))
        return float(options == {answer.lower().strip("() ")})
    if metric == "recsys-recall5":
        # Explicit strict-title diagnostic; no hidden fuzzy matching to titles.
        id_to_title = {str(v): normalize(re.sub(r"\([^)]*\)", "", k.split("/")[-1].replace("_", " ").replace("-", " ").replace(">", " "))) for k, v in entities.items()}
        expected = [id_to_title[a] for a in answers(answer)]
        predicted = [normalize(re.sub(r"^\s*\d+[.)]\s*", "", re.sub(r"\([^)]*\)", "", p))) for p in prediction.splitlines() if p.strip()][:5]
        return sum(a in predicted for a in expected) / len(expected)
    if metric == "summary-token-f1":
        return max(f1(prediction, a) for a in answers(answer))
    if metric in ("exact-match", "substring-exact-match"):
        p = normalize(prediction)
        return float(any(normalize(a) == p if metric == "exact-match" else bool(normalize(a)) and normalize(a) in p for a in answers(answer)))
    raise ValueError("Not an offline metric: " + metric)


def score_batch(file):
    data = json.loads(file.read_text(encoding="utf-8"))
    entities = json.loads(pathlib.Path(data["entities"]).read_text(encoding="utf-8")) if data.get("entities") else None
    values = [{"key": r["key"], "metric": r["reference"]["metric"], "score": score(r["prediction"], r["reference"], entities)} for r in data["rows"]]
    save(pathlib.Path(data["output"]), values)


if __name__ == "__main__":
    from importlib.metadata import version
    for pin in pathlib.Path(__file__).with_name("memory-suite-requirements.txt").read_text().splitlines():
        name, expected = pin.split("==")
        if version(name) != expected:
            raise ValueError("Python dependency changed: " + name)
    if sys.argv[1] == "prepare":
        prepare(sys.argv[2], pathlib.Path(sys.argv[3]))
    elif sys.argv[1] == "score":
        score_batch(pathlib.Path(sys.argv[2]))
    else:
        raise ValueError("Expected prepare or score")
