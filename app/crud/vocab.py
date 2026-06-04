from sqlalchemy.orm import Session
from app.models.vocab import Vocabulary
from app.schemas.vocab import VocabularyCreate, VocabularyUpdate
from uuid import UUID
from datetime import datetime, timedelta, date

def get_vocabularies(db: Session, status: str = None, search: str = None, created_date: date = None, skip: int = 0, limit: int = 100):
    query = db.query(Vocabulary)
    if status:
        query = query.filter(Vocabulary.status == status)
    if search:
        query = query.filter(Vocabulary.word.ilike(f"%{search}%") | Vocabulary.meaning.ilike(f"%{search}%"))
    if created_date:
        from datetime import time
        start_dt = datetime.combine(created_date, time.min)
        end_dt = datetime.combine(created_date, time.max)
        query = query.filter(Vocabulary.created_at >= start_dt, Vocabulary.created_at <= end_dt)
    return query.order_by(Vocabulary.word).offset(skip).limit(limit).all()

def get_due_vocabularies(db: Session, limit: int = 100):
    # Due vocabularies are those with status == "learning" (not mastered yet)
    return db.query(Vocabulary).filter(Vocabulary.status == "learning").order_by(Vocabulary.created_at.desc()).limit(limit).all()

def get_vocabulary(db: Session, vocab_id: UUID):
    return db.query(Vocabulary).filter(Vocabulary.id == vocab_id).first()

def get_vocabulary_by_word(db: Session, word: str):
    return db.query(Vocabulary).filter(Vocabulary.word == word).first()

def create_vocabulary(db: Session, vocab: VocabularyCreate):
    db_vocab = Vocabulary(**vocab.model_dump())
    db.add(db_vocab)
    db.commit()
    db.refresh(db_vocab)
    return db_vocab

def update_vocabulary(db: Session, vocab_id: UUID, vocab_update: VocabularyUpdate):
    db_vocab = get_vocabulary(db, vocab_id)
    if not db_vocab:
        return None
    for key, value in vocab_update.model_dump(exclude_unset=True).items():
        setattr(db_vocab, key, value)
    db.commit()
    db.refresh(db_vocab)
    return db_vocab

def review_vocabulary(db: Session, vocab_id: UUID, remembered: bool):
    db_vocab = get_vocabulary(db, vocab_id)
    if not db_vocab:
        return None
        
    db_vocab.status = "mastered" if remembered else "learning"
    db_vocab.srs_level = 5 if remembered else 1
    db_vocab.next_review_at = datetime.utcnow()
        
    db.commit()
    db.refresh(db_vocab)
    return db_vocab

def bulk_update_vocabularies_status(db: Session, vocab_ids: list, status: str):
    db.query(Vocabulary).filter(Vocabulary.id.in_(vocab_ids)).update({Vocabulary.status: status}, synchronize_session=False)
    db.commit()
    return len(vocab_ids)

def delete_vocabulary(db: Session, vocab_id: UUID):
    db_vocab = get_vocabulary(db, vocab_id)
    if not db_vocab:
        return None
    db.delete(db_vocab)
    db.commit()
    return db_vocab
