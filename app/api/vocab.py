from fastapi import APIRouter, Depends, HTTPException, UploadFile, File
import re
from sqlalchemy.orm import Session
from typing import List, Optional
from uuid import UUID
from datetime import date
from app.database import get_db
from app import schemas, crud
from app.api.deps import get_current_active_user
from app.models.user import User

router = APIRouter(prefix="/vocab", tags=["vocab"])

@router.get("/", response_model=List[schemas.VocabularyResponse])
def read_vocabularies(
    status: Optional[str] = None,
    search: Optional[str] = None,
    created_date: Optional[date] = None,
    topic: Optional[str] = None,
    skip: int = 0,
    limit: int = 100,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    return crud.get_vocabularies(
        db, user_id=current_user.id, status=status, search=search, created_date=created_date, topic=topic, skip=skip, limit=limit
    )

@router.get("/due", response_model=List[schemas.VocabularyResponse])
def read_due_vocabularies(
    limit: int = 100,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    return crud.get_due_vocabularies(db, user_id=current_user.id, limit=limit)

@router.get("/topics", response_model=List[str])
def read_vocab_topics(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    return crud.get_vocab_topics(db, user_id=current_user.id)

@router.get("/{vocab_id}", response_model=schemas.VocabularyResponse)
def read_vocabulary(
    vocab_id: UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    db_vocab = crud.get_vocabulary(db, vocab_id, user_id=current_user.id)
    if not db_vocab:
        raise HTTPException(status_code=404, detail="Vocabulary not found")
    return db_vocab

@router.post("/", response_model=schemas.VocabularyResponse, status_code=201)
def create_vocabulary(
    vocab: schemas.VocabularyCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    db_existing = crud.get_vocabulary_by_word_and_pos(db, vocab.word, vocab.part_of_speech, user_id=current_user.id)
    if db_existing:
        raise HTTPException(status_code=400, detail="Word with this part of speech already exists in your vocabulary list")
    return crud.create_vocabulary(db, vocab, user_id=current_user.id)

@router.post("/upload")
async def upload_vocabulary(
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    content = await file.read()
    try:
        text = content.decode("utf-8")
    except UnicodeDecodeError:
        raise HTTPException(status_code=400, detail="File must be encoded in UTF-8")
        
    blocks = re.split(r'\n\s*\n', text.strip())
    added_count = 0
    
    for block in blocks:
        lines = block.strip().split('\n')
        if not lines:
            continue
            
        word_match = re.match(r'^\d+\.\s*(.+)', lines[0])
        if not word_match:
            continue
            
        word = word_match.group(1).strip()
        pos = ""
        meaning = ""
        context_sentence = ""
        context_meaning = ""
        
        for line in lines[1:]:
            if line.startswith('- Từ loại:'):
                pos = line.replace('- Từ loại:', '').strip()
            elif line.startswith('- Ý nghĩa:'):
                meaning = line.replace('- Ý nghĩa:', '').strip()
            elif line.startswith('- Câu mẫu:'):
                context_sentence = line.replace('- Câu mẫu:', '').strip()
            elif line.startswith('- Nghĩa câu mẫu:'):
                context_meaning = line.replace('- Nghĩa câu mẫu:', '').strip()
        
        # Check if exists
        db_existing = crud.get_vocabulary_by_word_and_pos(db, word, pos, user_id=current_user.id)
        if not db_existing:
            vocab_data = schemas.VocabularyCreate(
                word=word,
                part_of_speech=pos,
                meaning=meaning,
                context_sentence=context_sentence,
                context_meaning=context_meaning
            )
            crud.create_vocabulary(db, vocab_data, user_id=current_user.id)
            added_count += 1
            
    return {"status": "success", "added_count": added_count, "message": f"Successfully uploaded {added_count} words"}

@router.put("/{vocab_id}", response_model=schemas.VocabularyResponse)
def update_vocabulary(
    vocab_id: UUID,
    vocab_update: schemas.VocabularyUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    db_vocab = crud.update_vocabulary(db, vocab_id, vocab_update, user_id=current_user.id)
    if not db_vocab:
        raise HTTPException(status_code=404, detail="Vocabulary not found")
    return db_vocab

@router.post("/bulk-status")
def bulk_update_status(
    req: schemas.VocabularyBulkStatusRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    count = crud.bulk_update_vocabularies_status(db, req.ids, req.status, user_id=current_user.id)
    return {"status": "success", "updated_count": count}

@router.post("/{vocab_id}/review", response_model=schemas.VocabularyResponse)
def review_vocabulary(
    vocab_id: UUID,
    review_req: schemas.VocabularyReviewRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    db_vocab = crud.review_vocabulary(db, vocab_id, review_req.remembered, user_id=current_user.id)
    if not db_vocab:
        raise HTTPException(status_code=404, detail="Vocabulary not found")
    return db_vocab

@router.delete("/{vocab_id}")
def delete_vocabulary(
    vocab_id: UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    db_vocab = crud.delete_vocabulary(db, vocab_id, user_id=current_user.id)
    if not db_vocab:
        raise HTTPException(status_code=404, detail="Vocabulary not found")
    return {"status": "success", "message": "Vocabulary deleted"}
