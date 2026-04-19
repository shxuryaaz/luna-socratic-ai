from sqlalchemy import create_engine, Column, Text, Integer, Boolean, DateTime, ForeignKey
from sqlalchemy.orm import declarative_base, sessionmaker
from datetime import datetime
import os

DB_PATH = os.path.join(os.path.dirname(__file__), "luna.db")
engine = create_engine(f"sqlite:///{DB_PATH}", connect_args={"check_same_thread": False})
SessionLocal = sessionmaker(bind=engine)
Base = declarative_base()


class Session(Base):
    __tablename__ = "sessions"
    id              = Column(Text, primary_key=True)
    user_id         = Column(Text, nullable=False)
    github_url      = Column(Text)
    language        = Column(Text, default="Python")
    file_path       = Column(Text)
    bugs_fixed      = Column(Integer, default=0)
    questions_asked = Column(Integer, default=0)
    completed_at    = Column(DateTime, default=datetime.utcnow)


class Mistake(Base):
    __tablename__ = "mistakes"
    id           = Column(Text, primary_key=True)
    session_id   = Column(Text, ForeignKey("sessions.id"))
    user_id      = Column(Text, nullable=False)
    category     = Column(Text, nullable=False)
    severity     = Column(Integer, default=2)
    root_cause   = Column(Text)
    code_snippet = Column(Text)
    file_path    = Column(Text)
    line_number  = Column(Integer)
    created_at   = Column(DateTime, default=datetime.utcnow)


class Answer(Base):
    __tablename__ = "answers"
    id             = Column(Text, primary_key=True)
    session_id     = Column(Text, ForeignKey("sessions.id"))
    user_id        = Column(Text, nullable=False)
    category       = Column(Text)
    question_text  = Column(Text)
    chosen_option  = Column(Text)
    correct_option = Column(Text)
    correct        = Column(Boolean)
    created_at     = Column(DateTime, default=datetime.utcnow)


def init_db():
    Base.metadata.create_all(engine)
