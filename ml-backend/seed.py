"""
Seed script — inserts realistic dummy data that matches the existing MLDashboard
mock arrays so judges always see a fully-populated dashboard.
Runs automatically at FastAPI startup if the sessions table is empty.
"""

from database import SessionLocal, Session, Mistake, Answer
from datetime import datetime, timedelta
import uuid
import random

STUDENTS = [
    ("AK", 3, [("null_handling", 4), ("off_by_one", 1)]),
    ("PS", 2, [("off_by_one", 3), ("logic_error", 1)]),
    ("VP", 4, [("null_handling", 2), ("wrong_type", 2), ("logic_error", 1)]),
    ("KN", 1, [("syntax", 2), ("missing_import", 1)]),
    ("MR", 3, [("off_by_one", 4), ("null_handling", 2)]),
    ("DL", 2, [("logic_error", 3), ("wrong_type", 1)]),
    ("ST", 2, [("null_handling", 2), ("off_by_one", 1)]),
    ("demo", 3, [("null_handling", 3), ("off_by_one", 4)]),
]

SNIPPETS = {
    "null_handling": [
        "data = response['user']['profile']['name']",
        "value = config['settings']['timeout']",
        "result = obj['nested']['key']",
    ],
    "off_by_one": [
        "for i in range(len(arr)):\n    print(arr[i+1])",
        "while idx <= len(items):\n    process(items[idx])",
        "for i in range(1, n+1):\n    total += values[i]",
    ],
    "logic_error": [
        "if x = 5:\n    print('equal')",
        "if not flag == False:\n    run()",
        "result = a or b and c",
    ],
    "wrong_type": [
        "total = '0'\nfor n in nums:\n    total += n",
        "count = None\ncount += 1",
        "flag = 0\nif flag:\n    pass",
    ],
    "syntax": [
        "def foo(:\n    pass",
        "print 'hello world'",
        "class Foo\n    pass",
    ],
    "missing_import": [
        "df = pd.DataFrame(data)",
        "response = requests.get(url)",
        "path = Path('/tmp/file')",
    ],
}

QUESTIONS = {
    "null_handling": "What is the safest way to access a nested dictionary key that may not exist?",
    "off_by_one": "A loop runs from index 0 to len(arr). When accessing arr[i+1] inside, what goes wrong?",
    "logic_error": "Why does `if x = 5` cause a SyntaxError in Python?",
    "wrong_type": "What happens when you concatenate a string '0' with an integer in Python?",
    "syntax": "What is wrong with `def foo(:`?",
    "missing_import": "What error do you get when calling pd.DataFrame() without importing pandas?",
}

WRONG_ANSWERS = {
    "null_handling": "Just access it directly — Python will return None if missing",
    "off_by_one": "arr[i+1] is fine as long as i starts at 0",
    "logic_error": "It assigns 5 to x and evaluates as True",
    "wrong_type": "Python auto-converts integers to strings",
    "syntax": "Nothing — Python allows omitting parentheses",
    "missing_import": "NameError for pd, not ImportError",
}

CORRECT_ANSWERS = {
    "null_handling": "Use dict.get() with a default value or check key existence first",
    "off_by_one": "IndexError when i = len(arr)-1, since arr[i+1] is out of range",
    "logic_error": "= is assignment, not comparison; use == instead",
    "wrong_type": "TypeError — cannot concatenate str and int",
    "syntax": "Missing closing parenthesis before the colon",
    "missing_import": "NameError: name 'pd' is not defined",
}


def seed(db):
    existing = db.query(Session).count()
    if existing > 0:
        return  # already seeded

    base_time = datetime.utcnow() - timedelta(days=7)
    session_counter = 0

    for uid, num_sessions, mistake_profile in STUDENTS:
        for s_idx in range(num_sessions):
            sess_id = str(uuid.uuid4())
            offset_hours = session_counter * 4 + random.randint(0, 3)
            completed = base_time + timedelta(hours=offset_hours)
            session_counter += 1

            db.add(Session(
                id=sess_id,
                user_id=uid,
                github_url=f"https://github.com/{uid.lower()}/sample-repo",
                language="Python",
                file_path="main.py",
                bugs_fixed=1,
                questions_asked=random.randint(2, 4),
                completed_at=completed,
            ))

            for cat, count in mistake_profile:
                for _ in range(count if s_idx == 0 else max(1, count - 1)):
                    snip = random.choice(SNIPPETS.get(cat, ["# code"]))
                    db.add(Mistake(
                        id=str(uuid.uuid4()),
                        session_id=sess_id,
                        user_id=uid,
                        category=cat,
                        severity=random.choice([1, 2, 2, 3]),
                        root_cause=f"Common {cat.replace('_', ' ')} pattern",
                        code_snippet=snip,
                        file_path="main.py",
                        line_number=random.randint(3, 25),
                        created_at=completed + timedelta(minutes=random.randint(1, 20)),
                    ))

                    correct = random.random() > 0.35
                    db.add(Answer(
                        id=str(uuid.uuid4()),
                        session_id=sess_id,
                        user_id=uid,
                        category=cat,
                        question_text=QUESTIONS.get(cat, ""),
                        chosen_option=CORRECT_ANSWERS[cat] if correct else WRONG_ANSWERS[cat],
                        correct_option=CORRECT_ANSWERS[cat],
                        correct=correct,
                        created_at=completed + timedelta(minutes=random.randint(1, 15)),
                    ))

    db.commit()
    print("[LUNA ML] Seed complete — inserted demo data for", len(STUDENTS), "students")
