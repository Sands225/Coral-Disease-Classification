import io
import os
import uuid
from typing import Tuple

import aiofiles
from fastapi import HTTPException, UploadFile, status
from PIL import Image, ImageOps

from app.core.config import settings

# Allowed MIME types → magic byte signatures
_MAGIC_BYTES = {
    "image/jpeg": [(0, b"\xff\xd8\xff")],
    "image/png": [(0, b"\x89PNG\r\n\x1a\n")],
    "image/webp": [(0, b"RIFF"), (8, b"WEBP")],
}

ALLOWED_EXTENSIONS = {".jpg", ".jpeg", ".png", ".webp"}


class StorageService:
    """Handles file persistence for uploaded coral images."""

    def __init__(self, upload_dir: str | None = None) -> None:
        self.upload_dir = upload_dir or settings.UPLOAD_DIR
        os.makedirs(self.upload_dir, exist_ok=True)

    # ------------------------------------------------------------------
    # Public API
    # ------------------------------------------------------------------

    async def save_file(
        self,
        file: UploadFile,
        upload_id: int | str = 0,
    ) -> Tuple[str, str, int, int | None, int | None]:
        """Persist an uploaded image to disk (normalizing EXIF orientation if needed).

        Returns:
            Tuple of (relative_image_path, original_filename, file_size, width, height)
        """
        await self.validate_file(file)

        ext = os.path.splitext(file.filename or "image.jpg")[1].lower()
        unique_name = f"{upload_id}_{uuid.uuid4().hex}{ext}"
        dest_path = os.path.join(self.upload_dir, unique_name)

        # Read content
        await file.seek(0)
        content = await file.read()

        # Normalize EXIF orientation so browser display matches inference coordinates
        width, height = None, None
        try:
            with Image.open(io.BytesIO(content)) as img:
                orientation = img.getexif().get(274, 1)
                if orientation != 1:
                    transposed = ImageOps.exif_transpose(img)
                    fmt = img.format or (
                        "PNG" if ext == ".png" else "WEBP" if ext == ".webp" else "JPEG"
                    )
                    if fmt == "JPEG" and transposed.mode not in ("RGB", "L"):
                        transposed = transposed.convert("RGB")
                    buf = io.BytesIO()
                    transposed.save(buf, format=fmt)
                    content = buf.getvalue()
                    width, height = transposed.size
                else:
                    width, height = img.size
        except Exception:
            pass

        file_size = len(content)
        async with aiofiles.open(dest_path, "wb") as f:
            await f.write(content)

        return dest_path, file.filename or unique_name, file_size, width, height

    def get_file_path(self, image_path: str) -> str:
        """Return the filesystem path for a stored image."""
        if os.path.isabs(image_path):
            return image_path
        return os.path.join(self.upload_dir, os.path.basename(image_path))

    def delete_file(self, image_path: str) -> None:
        """Delete a stored image from disk (silent if already missing)."""
        try:
            path = image_path if os.path.isabs(image_path) else self.get_file_path(image_path)
            if os.path.exists(path):
                os.remove(path)
        except OSError:
            pass

    async def validate_file(self, file: UploadFile) -> None:
        """Validate content-type and magic bytes of an uploaded file.

        Raises:
            HTTPException 415 – unsupported media type.
            HTTPException 413 – file too large.
        """
        # Extension check
        filename = file.filename or ""
        ext = os.path.splitext(filename)[1].lower()
        if ext not in ALLOWED_EXTENSIONS:
            raise HTTPException(
                status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
                detail=f"File extension '{ext}' is not allowed. Use JPG, PNG or WEBP.",
            )

        # Read header bytes for magic check + size check
        await file.seek(0)
        header = await file.read(16)
        await file.seek(0)

        matched = False
        for mime, checks in _MAGIC_BYTES.items():
            if all(header[offset: offset + len(sig)] == sig for offset, sig in checks):
                matched = True
                break

        if not matched:
            raise HTTPException(
                status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
                detail="File content does not match a supported image format (JPEG, PNG, WEBP).",
            )

        # Size check: read the rest to get total size
        await file.seek(0)
        content = await file.read()
        await file.seek(0)
        if len(content) > settings.MAX_FILE_SIZE:
            raise HTTPException(
                status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
                detail=f"File size exceeds the {settings.MAX_FILE_SIZE // (1024*1024)} MB limit.",
            )
