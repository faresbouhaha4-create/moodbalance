"""Data access layer. Every query on private data is scoped by owner (user_id)."""

import uuid
from typing import Any

from fastapi import HTTPException, status
from sqlalchemy import Select, func, select
from sqlalchemy.orm import Session


class OwnedRepository[T]:
    """Generic repository enforcing that a user can only read/write their own rows.

    A row owned by another user is reported as 404 (not 403) so that resource
    existence is never disclosed across accounts.
    """

    model: type[T]

    def __init__(self, db: Session, user_id: uuid.UUID):
        self.db = db
        self.user_id = user_id

    def base_query(self) -> Select:
        return select(self.model).where(self.model.user_id == self.user_id)  # type: ignore[attr-defined]

    def get(self, obj_id: uuid.UUID) -> T:
        obj = self.db.scalar(self.base_query().where(self.model.id == obj_id))  # type: ignore[attr-defined]
        if obj is None:
            raise HTTPException(status.HTTP_404_NOT_FOUND, "Élément introuvable")
        return obj

    def add(self, obj: T) -> T:
        self.db.add(obj)
        self.db.commit()
        self.db.refresh(obj)
        return obj

    def save(self, obj: T) -> T:
        self.db.commit()
        self.db.refresh(obj)
        return obj

    def delete(self, obj: T) -> None:
        self.db.delete(obj)
        self.db.commit()

    def paginate(self, query: Select, limit: int, offset: int) -> tuple[list[T], int]:
        total = self.db.scalar(select(func.count()).select_from(query.order_by(None).subquery())) or 0
        items = list(self.db.scalars(query.limit(limit).offset(offset)).unique())
        return items, total

    def all(self, query: Select | None = None) -> list[Any]:
        return list(self.db.scalars(query if query is not None else self.base_query()).unique())
