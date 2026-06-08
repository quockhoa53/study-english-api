from sqlalchemy.orm import Session
from app.models.vocab import Vocabulary
from app.schemas.vocab import VocabularyCreate, VocabularyUpdate
from uuid import UUID
from datetime import datetime, date

def get_vocabularies(db: Session, user_id: UUID, status: str = None, search: str = None, created_date: date = None, topic: str = None, skip: int = 0, limit: int = 100):
    query = db.query(Vocabulary).filter(Vocabulary.user_id == user_id)
    if status:
        query = query.filter(Vocabulary.status == status)
    if search:
        query = query.filter(Vocabulary.word.ilike(f"%{search}%") | Vocabulary.meaning.ilike(f"%{search}%"))
    if created_date:
        from datetime import time
        start_dt = datetime.combine(created_date, time.min)
        end_dt   = datetime.combine(created_date, time.max)
        query = query.filter(Vocabulary.created_at >= start_dt, Vocabulary.created_at <= end_dt)
    if topic:
        query = query.filter(Vocabulary.topic == topic)
    return query.order_by(Vocabulary.word).offset(skip).limit(limit).all()

def get_due_vocabularies(db: Session, user_id: UUID, limit: int = 100):
    return (
        db.query(Vocabulary)
        .filter(Vocabulary.user_id == user_id, Vocabulary.status == "learning")
        .order_by(Vocabulary.created_at.desc())
        .limit(limit)
        .all()
    )

def get_vocabulary(db: Session, vocab_id: UUID, user_id: UUID):
    return db.query(Vocabulary).filter(Vocabulary.id == vocab_id, Vocabulary.user_id == user_id).first()

def get_vocabulary_by_word(db: Session, word: str, user_id: UUID):
    return db.query(Vocabulary).filter(Vocabulary.word == word, Vocabulary.user_id == user_id).first()

def get_vocabulary_by_word_and_pos(db: Session, word: str, pos: str, user_id: UUID):
    return db.query(Vocabulary).filter(Vocabulary.word == word, Vocabulary.part_of_speech == pos, Vocabulary.user_id == user_id).first()

def create_vocabulary(db: Session, vocab: VocabularyCreate, user_id: UUID):
    db_vocab = Vocabulary(**vocab.model_dump(), user_id=user_id)
    db.add(db_vocab)
    db.commit()
    db.refresh(db_vocab)
    return db_vocab

def update_vocabulary(db: Session, vocab_id: UUID, vocab_update: VocabularyUpdate, user_id: UUID):
    db_vocab = get_vocabulary(db, vocab_id, user_id)
    if not db_vocab:
        return None
    for key, value in vocab_update.model_dump(exclude_unset=True).items():
        setattr(db_vocab, key, value)
    db.commit()
    db.refresh(db_vocab)
    return db_vocab

def review_vocabulary(db: Session, vocab_id: UUID, remembered: bool, user_id: UUID):
    db_vocab = get_vocabulary(db, vocab_id, user_id)
    if not db_vocab:
        return None
    db_vocab.status     = "mastered" if remembered else "learning"
    db_vocab.srs_level  = 5 if remembered else 1
    db_vocab.next_review_at = datetime.utcnow()
    db.commit()
    db.refresh(db_vocab)
    return db_vocab

def bulk_update_vocabularies_status(db: Session, vocab_ids: list, status: str, user_id: UUID):
    db.query(Vocabulary).filter(
        Vocabulary.id.in_(vocab_ids),
        Vocabulary.user_id == user_id   # security: only update own words
    ).update({Vocabulary.status: status}, synchronize_session=False)
    db.commit()
    return len(vocab_ids)

def delete_vocabulary(db: Session, vocab_id: UUID, user_id: UUID):
    db_vocab = get_vocabulary(db, vocab_id, user_id)
    if not db_vocab:
        return None
    db.delete(db_vocab)
    db.commit()
    return db_vocab

def get_vocab_topics(db: Session, user_id: UUID):
    results = db.query(Vocabulary.topic).filter(
        Vocabulary.user_id == user_id,
        Vocabulary.topic != None,
        Vocabulary.topic != ""
    ).distinct().order_by(Vocabulary.topic).all()
    return [r[0] for r in results]

