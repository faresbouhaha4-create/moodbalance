"""Operational commands.

    python -m app.maintenance rotate-encryption-key

Key rotation procedure (see docs/SECURITY_PRIVACY.md):
1. Generate a new key and set DATA_ENCRYPTION_KEY="NEW_KEY,OLD_KEY" (new key first), restart the API.
   New writes use NEW_KEY; existing rows stay readable with OLD_KEY.
2. Run this command: every encrypted column is re-encrypted under NEW_KEY, in batches.
3. Set DATA_ENCRYPTION_KEY="NEW_KEY" and restart. Keep OLD_KEY until backups made before step 2 expire.
"""

import sys

from sqlalchemy import Table, Text, select, type_coerce, update
from sqlalchemy.orm import Session

from app.core.security import reencrypt_text
from app.db.base import Base, EncryptedText
from app.db.session import SessionLocal

BATCH = 500


def encrypted_columns() -> list[tuple[Table, str]]:
    return [
        (table, column.name)
        for table in Base.metadata.sorted_tables
        for column in table.columns
        if isinstance(column.type, EncryptedText)
    ]


def rotate_encryption_key(db: Session) -> int:
    """Re-encrypt at the ciphertext level: plaintext never leaves the crypto layer."""
    count = 0
    for table, name in encrypted_columns():
        col = table.c[name]
        last_id = None
        while True:
            # Read and write raw ciphertext: type_coerce(…, Text) bypasses the decrypting TypeDecorator.
            query = select(table.c.id, type_coerce(col, Text)).where(col.is_not(None)).order_by(table.c.id).limit(BATCH)
            if last_id is not None:
                query = query.where(table.c.id > last_id)
            rows = db.execute(query).all()
            if not rows:
                break
            for row_id, ciphertext in rows:
                db.execute(
                    update(table)
                    .where(table.c.id == row_id)
                    .values({name: type_coerce(reencrypt_text(ciphertext), Text)})
                )
                count += 1
            db.commit()
            last_id = rows[-1][0]
    return count


if __name__ == "__main__":
    if len(sys.argv) < 2 or sys.argv[1] != "rotate-encryption-key":
        raise SystemExit(__doc__)
    with SessionLocal() as session:
        n = rotate_encryption_key(session)
    print(f"Re-encrypted {n} values")  # noqa: T201
