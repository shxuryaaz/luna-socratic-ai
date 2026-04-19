"""
Two-layer mistake predictor:
  Layer 1: regex rules — fast, tied to user's weak categories
  Layer 2: TF-IDF cosine similarity against stored code snippets corpus
"""
import re
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity
import numpy as np

CATEGORIES = [
    "null_handling",
    "off_by_one",
    "logic_error",
    "wrong_type",
    "syntax",
    "missing_import",
]

RULES = {
    "null_handling": [
        re.compile(r"\w+\[['\"]\w+['\"]\]\[['\"]\w+['\"]\]"),
        re.compile(r"\w+\[['\"]\w+['\"]\](?!\s*=)"),
    ],
    "off_by_one": [
        re.compile(r"\b\w+\[\w+\s*\+\s*1\]"),
        re.compile(r"range\(\s*1\s*,\s*\w+\s*\+\s*1\s*\)"),
        re.compile(r"while\s+\w+\s*<=\s*len\("),
    ],
    "wrong_type": [
        re.compile(r"=\s*['\"]0['\"]"),
        re.compile(r"=\s*None\n.*\+= "),
    ],
    "syntax": [
        re.compile(r"def\s+\w+\s*\((?![^)]*\))"),
        re.compile(r"class\s+\w+\s*\n"),
    ],
}

MESSAGES = {
    "null_handling": "You've made {n} null/key-access mistakes before — add a .get() guard here.",
    "off_by_one": "You've hit {n} off-by-one errors before — check if this index can exceed bounds.",
    "logic_error": "You've made {n} logic errors before — double-check this condition.",
    "wrong_type": "You've had {n} type mismatch errors — ensure operands are the same type.",
    "syntax": "You've made {n} syntax mistakes — verify parentheses and colons.",
    "missing_import": "You've forgotten imports {n} times — check all names are imported.",
}


class Predictor:
    def __init__(self):
        self._vectorizer: TfidfVectorizer | None = None
        self._matrix = None
        self._snippet_categories: list[str] = []

    def fit(self, snippets: list[str], categories: list[str]):
        if not snippets:
            self._vectorizer = None
            self._matrix = None
            self._snippet_categories = []
            return
        self._vectorizer = TfidfVectorizer(
            analyzer="char_wb", ngram_range=(3, 5), max_features=4000
        )
        self._matrix = self._vectorizer.fit_transform(snippets)
        self._snippet_categories = categories

    def predict(self, code: str, user_freq: dict[str, int]) -> list[dict]:
        lines = code.split("\n")
        warnings: list[dict] = []
        seen_lines: set[int] = set()

        for cat, patterns in RULES.items():
            user_count = user_freq.get(cat, 0)
            if user_count == 0:
                global_signal = True
                user_count = 1
            else:
                global_signal = False

            for pattern in patterns:
                for ln_idx, line in enumerate(lines):
                    if pattern.search(line) and ln_idx not in seen_lines:
                        likelihood = (
                            min(0.95, 0.45 + user_count * 0.12)
                            if not global_signal
                            else 0.38
                        )
                        warnings.append(
                            {
                                "line": ln_idx + 1,
                                "message": MESSAGES[cat].format(n=user_count),
                                "category": cat,
                                "likelihood": round(likelihood, 2),
                                "user_count": user_count,
                            }
                        )
                        seen_lines.add(ln_idx)
                        break

        if self._vectorizer is not None and self._matrix is not None:
            chunk_size = 10
            for chunk_start in range(0, len(lines), chunk_size):
                chunk = "\n".join(lines[chunk_start : chunk_start + chunk_size])
                if not chunk.strip():
                    continue
                vec = self._vectorizer.transform([chunk])
                sims = cosine_similarity(vec, self._matrix)[0]
                best_idx = int(np.argmax(sims))
                best_score = float(sims[best_idx])
                if best_score > 0.42:
                    cat = self._snippet_categories[best_idx]
                    user_count = user_freq.get(cat, 0)
                    ln = chunk_start + chunk_size // 2
                    if ln not in seen_lines:
                        likelihood = min(
                            0.96, best_score * 1.1 + user_count * 0.05
                        )
                        msg_tpl = MESSAGES.get(
                            cat, "Potential {cat} issue — review this block."
                        )
                        try:
                            msg = msg_tpl.format(n=max(user_count, 1))
                        except (KeyError, ValueError):
                            msg = f"Potential {cat} issue detected."
                        warnings.append(
                            {
                                "line": ln + 1,
                                "message": msg,
                                "category": cat,
                                "likelihood": round(likelihood, 2),
                                "user_count": max(user_count, 1),
                            }
                        )
                        seen_lines.add(ln)

        by_cat: dict[str, dict] = {}
        for w in warnings:
            c = w["category"]
            if c not in by_cat or w["likelihood"] > by_cat[c]["likelihood"]:
                by_cat[c] = w
        return list(by_cat.values())


_predictor = Predictor()


def get_predictor() -> Predictor:
    return _predictor
