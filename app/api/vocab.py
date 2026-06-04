from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import List, Optional
from uuid import UUID
from datetime import date
from app.database import get_db
from app import schemas, crud

router = APIRouter(prefix="/vocab", tags=["vocab"])

@router.get("/", response_model=List[schemas.VocabularyResponse])
def read_vocabularies(
    status: Optional[str] = None,
    search: Optional[str] = None,
    created_date: Optional[date] = None,
    skip: int = 0,
    limit: int = 100,
    db: Session = Depends(get_db)
):
    return crud.get_vocabularies(db, status=status, search=search, created_date=created_date, skip=skip, limit=limit)

@router.get("/due", response_model=List[schemas.VocabularyResponse])
def read_due_vocabularies(limit: int = 100, db: Session = Depends(get_db)):
    return crud.get_due_vocabularies(db, limit=limit)

@router.get("/{vocab_id}", response_model=schemas.VocabularyResponse)
def read_vocabulary(vocab_id: UUID, db: Session = Depends(get_db)):
    db_vocab = crud.get_vocabulary(db, vocab_id)
    if not db_vocab:
        raise HTTPException(status_code=404, detail="Vocabulary not found")
    return db_vocab

@router.post("/", response_model=schemas.VocabularyResponse)
def create_vocabulary(vocab: schemas.VocabularyCreate, db: Session = Depends(get_db)):
    db_existing = crud.get_vocabulary_by_word(db, vocab.word)
    if db_existing:
        raise HTTPException(status_code=400, detail="Word already exists in your vocabulary list")
    return crud.create_vocabulary(db, vocab)

@router.put("/{vocab_id}", response_model=schemas.VocabularyResponse)
def update_vocabulary(vocab_id: UUID, vocab_update: schemas.VocabularyUpdate, db: Session = Depends(get_db)):
    db_vocab = crud.update_vocabulary(db, vocab_id, vocab_update)
    if not db_vocab:
        raise HTTPException(status_code=404, detail="Vocabulary not found")
    return db_vocab

@router.post("/bulk-status")
def bulk_update_status(req: schemas.VocabularyBulkStatusRequest, db: Session = Depends(get_db)):
    count = crud.bulk_update_vocabularies_status(db, req.ids, req.status)
    return {"status": "success", "updated_count": count}

@router.post("/{vocab_id}/review", response_model=schemas.VocabularyResponse)
def review_vocabulary(vocab_id: UUID, review_req: schemas.VocabularyReviewRequest, db: Session = Depends(get_db)):
    db_vocab = crud.review_vocabulary(db, vocab_id, review_req.remembered)
    if not db_vocab:
        raise HTTPException(status_code=404, detail="Vocabulary not found")
    return db_vocab

@router.delete("/{vocab_id}")
def delete_vocabulary(vocab_id: UUID, db: Session = Depends(get_db)):
    db_vocab = crud.delete_vocabulary(db, vocab_id)
    if not db_vocab:
        raise HTTPException(status_code=404, detail="Vocabulary not found")
    return {"status": "success", "message": "Vocabulary deleted"}
