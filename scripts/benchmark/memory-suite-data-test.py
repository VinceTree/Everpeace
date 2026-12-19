import importlib.util
import json
import pathlib
import tempfile
import unittest

spec = importlib.util.spec_from_file_location("suite_data", pathlib.Path(__file__).with_name("memory-suite-data.py"))
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)


class DataTests(unittest.TestCase):
    def test_stream_boundaries_and_unicode(self):
        with tempfile.TemporaryDirectory() as folder:
            file = pathlib.Path(folder) / "rows.json"
            rows = [{"text": "汉字 }, [ \\\" abc"}, {"nested": [1, 2, {"a": "b"}]}]
            file.write_text(json.dumps(rows, ensure_ascii=False), encoding="utf-8")
            for size in (1, 3, 10, 100):
                self.assertEqual(list(m.array_rows(file, size)), rows)

    def test_malformed_streams_fail(self):
        with tempfile.TemporaryDirectory() as folder:
            file = pathlib.Path(folder) / "rows.json"
            for text in ('[{"a":1}', '[{},]', '[{}]junk', '[{} {}]', '[]{}'):
                file.write_text(text)
                with self.assertRaises(ValueError):
                    list(m.array_rows(file, 1))

    def test_choices_reject_ambiguous_answer(self):
        ref = {"metric": "personamem-choice", "answer": "(c)"}
        self.assertEqual(m.score("(c)", ref), 1)
        self.assertEqual(m.score("(a) or (c)", ref), 0)

    def test_locomo_abstention_and_multihop(self):
        self.assertEqual(m.score("No information available", {"metric":"locomo-f1", "category":5, "answer":"x"}), 1)
        self.assertEqual(m.score("dogs, cats", {"metric":"locomo-f1", "category":1, "answer":"dog, cat"}), 1)

    def test_empty_references_do_not_pass_substring(self):
        self.assertEqual(m.score("anything", {"metric":"substring-exact-match", "answer":[""]}), 0)

    def test_persona_cutoff_excludes_future_messages_and_reference_labels(self):
        import csv
        with tempfile.TemporaryDirectory() as folder:
            root = pathlib.Path(folder)
            (root / "raw").mkdir()
            (root / "raw/contexts.jsonl").write_text(json.dumps({"p":[{"role":"system","content":"persona"},{"role":"user","content":"earlier"},{"role":"user","content":"future secret"}]}), encoding="utf-8")
            row = {"question_id":"q", "shared_context_id":"p", "end_index_in_shared_context":"-1", "question_type":"recall", "user_question_or_message":"hello", "all_options":"(a) one (b) two", "correct_answer":"(b)"}
            with (root / "raw/questions.csv").open("w", newline="") as f:
                w=csv.DictWriter(f, fieldnames=list(row)); w.writeheader(); w.writerow(row)
            m.prepare("personamem",root)
            input_text = next((root / "inputs").glob("*.json")).read_text()
            self.assertNotIn("future secret",input_text)
            self.assertNotIn("correct_answer",input_text)
            self.assertEqual(json.loads(input_text)["questions"][0]["cutoff"],2)
            self.assertEqual(json.loads(input_text)["questions"][0]["requestedCutoff"],-1)


if __name__ == "__main__":
    unittest.main()
