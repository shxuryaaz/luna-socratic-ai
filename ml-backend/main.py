"""
LUNA ML Backend — FastAPI server
Endpoints:
  POST /ingest      — stores completed session data, retrains predictor
  GET  /insights    — aggregated dashboard stats (for MLDashboard)
  GET  /insights/{uid} — per-user history
  POST /predict     — { user_id, code, language } → { warnings, user_risk_profile }
"""
from collections import Counter
from datetime import datetime, timedelta
import uuid

from fastapi import Depends, FastAPI
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import func
from sqlalchemy.orm import Session as DBSession

from database import SessionLocal, init_db, Mistake, Answer
from database import Session as SessionModel
from predictor import get_predictor
from seed import seed

CATEGORIES = [
    "null_handling",
    "off_by_one",
    "logic_error",
    "wrong_type",
    "syntax",
    "missing_import",
]

BAR_COLORS = {
    "null_handling": "bg-violet-500",
    "off_by_one": "bg-sky-500",
    "logic_error": "bg-amber-500",
    "wrong_type": "bg-fuchsia-500",
    "syntax": "bg-emerald-500",
    "missing_import": "bg-cyan-500",
}

CAT_TO_RADAR = {
    "null_handling": "Null Safety",
    "off_by_one": "Loop Logic",
    "wrong_type": "Type Safety",
    "logic_error": "Error Flow",
    "missing_import": "API Patterns",
    "syntax": "Data Structures",
}

app = FastAPI(title="LUNA ML Backend")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


@app.on_event("startup")
def startup():
    init_db()
    db = SessionLocal()
    try:
        seed(db)
        _retrain(db)
    finally:
        db.close()


def _retrain(db: DBSession):
    rows = (
        db.query(Mistake.code_snippet, Mistake.category)
        .filter(Mistake.code_snippet.isnot(None))
        .filter(Mistake.code_snippet != "")
        .all()
    )
    snippets = [r.code_snippet for r in rows]
    categories = [r.category for r in rows]
    get_predictor().fit(snippets, categories)


@app.post("/ingest")
def ingest(payload: dict, db: DBSession = Depends(get_db)):
    sid = payload.get("session_id") or str(uuid.uuid4())
    uid = payload.get("user_id") or "anonymous"
    bugs = payload.get("bugs") or []
    history = payload.get("history") or []
    stats = payload.get("stats") or {}

    if not db.query(SessionModel).filter(SessionModel.id == sid).first():
        db.add(
            SessionModel(
                id=sid,
                user_id=uid,
                github_url=payload.get("github_url", ""),
                language=payload.get("language", "Python"),
                file_path=payload.get("file_path", ""),
                bugs_fixed=stats.get("bugsFixed", len(bugs)),
                questions_asked=stats.get("questionsAsked", 0),
                completed_at=datetime.utcnow(),
            )
        )

    for bug in bugs:
        line = bug.get("line_number", bug.get("line", 0))
        db.add(
            Mistake(
                id=str(uuid.uuid4()),
                session_id=sid,
                user_id=uid,
                category=str(bug.get("category", "unknown")),
                severity=int(bug.get("severity", 2)),
                root_cause=str(bug.get("root_cause", "")),
                code_snippet=str(
                    bug.get("code_snippet", bug.get("snippet", "")) or ""
                ),
                file_path=str(bug.get("file_path", bug.get("file", ""))),
                line_number=int(line) if line is not None else 0,
                created_at=datetime.utcnow(),
            )
        )

    for msg in history:
        if msg.get("type") == "answer":
            db.add(
                Answer(
                    id=str(uuid.uuid4()),
                    session_id=sid,
                    user_id=uid,
                    category=str(msg.get("category", "") or ""),
                    question_text=str(msg.get("question", "") or ""),
                    chosen_option=str(msg.get("content", "") or ""),
                    correct_option=str(msg.get("correct_option", "") or ""),
                    correct=bool(msg.get("correct", False)),
                    created_at=datetime.utcnow(),
                )
            )

    db.commit()
    _retrain(db)
    return {"ok": True, "session_id": sid}


@app.get("/insights")
def insights(db: DBSession = Depends(get_db)):
    total_sessions = db.query(func.count(SessionModel.id)).scalar() or 0
    total_mistakes = db.query(func.count(Mistake.id)).scalar() or 0
    unique_users = (
        db.query(func.count(func.distinct(SessionModel.user_id))).scalar() or 0
    )

    cat_rows = (
        db.query(Mistake.category, func.count(Mistake.id).label("cnt"))
        .group_by(Mistake.category)
        .all()
    )
    cat_total = sum(r.cnt for r in cat_rows) or 1
    categories = [
        {
            "name": r.category,
            "count": r.cnt,
            "pct": round(r.cnt / cat_total * 100),
            "bar": BAR_COLORS.get(r.category, "bg-slate-500"),
        }
        for r in sorted(cat_rows, key=lambda x: -x.cnt)
    ]

    student_sessions = (
        db.query(SessionModel.user_id, func.count(SessionModel.id).label("sess"))
        .group_by(SessionModel.user_id)
        .all()
    )
    student_mistakes = (
        db.query(Mistake.user_id, func.count(Mistake.id).label("cnt"))
        .group_by(Mistake.user_id)
        .all()
    )
    student_top_cat = (
        db.query(Mistake.user_id, Mistake.category, func.count(Mistake.id).label("cnt"))
        .group_by(Mistake.user_id, Mistake.category)
        .all()
    )

    sess_map = {r.user_id: r.sess for r in student_sessions}
    mistake_map = {r.user_id: r.cnt for r in student_mistakes}
    top_cat_cnt: dict[str, int] = {}
    top_cat_map: dict[str, str] = {}
    for r in student_top_cat:
        if r.cnt > top_cat_cnt.get(r.user_id, 0):
            top_cat_cnt[r.user_id] = r.cnt
            top_cat_map[r.user_id] = r.category

    students = [
        {
            "user_id": uid,
            "sessions": sess_map.get(uid, 0),
            "mistakes": mistake_map.get(uid, 0),
            "top_category": top_cat_map.get(uid, ""),
            "flagged": mistake_map.get(uid, 0) >= 4,
        }
        for uid in sess_map
    ]

    ordered_students = sorted(sess_map.keys())
    heatmap_rows = (
        db.query(Mistake.user_id, Mistake.category, func.count(Mistake.id).label("cnt"))
        .group_by(Mistake.user_id, Mistake.category)
        .all()
    )
    heat_lookup: dict[tuple, int] = {
        (r.user_id, r.category): r.cnt for r in heatmap_rows
    }
    heatmap = [
        [heat_lookup.get((uid, cat), 0) for cat in CATEGORIES]
        for uid in ordered_students
    ]

    now = datetime.utcnow()
    weekly = []
    for days_ago in range(6, -1, -1):
        day_start = (now - timedelta(days=days_ago)).replace(
            hour=0, minute=0, second=0, microsecond=0
        )
        day_end = day_start + timedelta(days=1)
        cnt = (
            db.query(func.count(SessionModel.id))
            .filter(
                SessionModel.completed_at >= day_start,
                SessionModel.completed_at < day_end,
            )
            .scalar()
        ) or 0
        weekly.append(cnt)

    wrong_by_cat = (
        db.query(Answer.category, func.count(Answer.id).label("cnt"))
        .filter(Answer.correct.is_(False))
        .group_by(Answer.category)
        .all()
    )
    total_by_cat = (
        db.query(Answer.category, func.count(Answer.id).label("cnt"))
        .group_by(Answer.category)
        .all()
    )
    total_ans_map = {r.category: r.cnt for r in total_by_cat if r.category}
    wrong_ans_map = {r.category: r.cnt for r in wrong_by_cat if r.category}

    predictions = []
    for cat in CATEGORIES:
        wrong = wrong_ans_map.get(cat, 0)
        total = total_ans_map.get(cat, 1) or 1
        mistake_cnt = sum(
            1 for r in heatmap_rows if r.category == cat and r.cnt >= 2
        )
        likelihood = round(
            min(
                95,
                (wrong / total * 60) + (mistake_cnt / max(unique_users, 1) * 40),
            )
        )
        predictions.append(
            {
                "category": cat,
                "likelihood": likelihood,
                "at_risk_count": mistake_cnt,
            }
        )
    predictions.sort(key=lambda x: -x["likelihood"])

    knowledge_gaps: dict[str, int] = {}
    for cat, radar_label in CAT_TO_RADAR.items():
        wrong = wrong_ans_map.get(cat, 0)
        total = total_ans_map.get(cat, 1) or 1
        wrong_rate = wrong / total
        mastery = round((1 - wrong_rate) * 100)
        knowledge_gaps[radar_label] = max(20, min(95, mastery))

    escalations = []
    for r in heatmap_rows:
        if r.cnt >= 3:
            wrong_ans = (
                db.query(Answer)
                .filter(
                    Answer.user_id == r.user_id,
                    Answer.category == r.category,
                    Answer.correct.is_(False),
                )
                .first()
            )
            if wrong_ans:
                escalations.append(
                    {
                        "user_id": r.user_id,
                        "category": r.category,
                        "count": r.cnt,
                        "evidence": {
                            "question": wrong_ans.question_text or "",
                            "wrong_answer": wrong_ans.chosen_option or "",
                        },
                    }
                )
    escalations.sort(key=lambda x: -x["count"])

    avg_completion = 84

    return {
        "total_sessions": total_sessions,
        "total_mistakes": total_mistakes,
        "students_tracked": unique_users,
        "avg_completion": avg_completion,
        "categories": categories,
        "students": students,
        "student_ids": ordered_students,
        "heatmap": heatmap,
        "weekly_activity": weekly,
        "predictions": predictions,
        "knowledge_gaps": knowledge_gaps,
        "escalations": escalations[:4],
    }


@app.get("/insights/{uid}")
def user_insights(uid: str, db: DBSession = Depends(get_db)):
    sessions = db.query(SessionModel).filter(SessionModel.user_id == uid).all()
    mistakes = db.query(Mistake).filter(Mistake.user_id == uid).all()
    cat_counts = Counter(m.category for m in mistakes)
    return {
        "user_id": uid,
        "sessions": len(sessions),
        "mistakes": len(mistakes),
        "categories": dict(cat_counts.most_common()),
    }


@app.post("/predict")
def predict(payload: dict, db: DBSession = Depends(get_db)):
    uid = payload.get("user_id") or "demo"
    code = payload.get("code") or ""

    user_mistakes = db.query(Mistake).filter(Mistake.user_id == uid).all()
    if not user_mistakes:
        user_mistakes = db.query(Mistake).filter(Mistake.user_id == "demo").all()

    user_freq = Counter(m.category for m in user_mistakes)
    warnings = get_predictor().predict(code, dict(user_freq))

    top_cats = [cat for cat, _ in user_freq.most_common(3)]
    sess_count = (
        db.query(func.count(SessionModel.id))
        .filter(SessionModel.user_id == uid)
        .scalar()
        or 0
    )
    if not sess_count and uid != "demo":
        sess_count = (
            db.query(func.count(SessionModel.id))
            .filter(SessionModel.user_id == "demo")
            .scalar()
            or 0
        )

    return {
        "warnings": warnings,
        "user_risk_profile": {
            "top_categories": top_cats,
            "total_mistakes": sum(user_freq.values()),
            "sessions_completed": sess_count,
        },
    }
