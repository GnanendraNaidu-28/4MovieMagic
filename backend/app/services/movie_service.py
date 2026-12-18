import logging
import re
from app.utils.errors import ApiError

log = logging.getLogger("moviemagic.movies")
MOV_ID_RE = re.compile(r"^mov-(\d+)$", re.IGNORECASE)


class MovieService:
    def __init__(self, movie_repo):
        self.repo = movie_repo

    def list_movies(
        self,
        search: str | None = None,
        status: str | None = None,
        language: str | None = None,
        genre: str | None = None,
    ) -> list[dict]:
        q = (search or "").strip().lower()
        status_f = (status or "").strip().lower()
        lang_f = (language or "").strip().lower()
        genre_f = (genre or "").strip().lower()

        if status_f and status_f != "all":
            items = self.repo.list_by_status(status_f)
        else:
            items = self.repo.list_all()

        out = []
        for m in items:
            m_status = (m.get("status") or "").lower()
            m_lang = (m.get("language") or "").lower()
            m_genres = m.get("genres") or []
            m_cast = m.get("cast") or []

            if status_f and status_f != "all" and m_status != status_f:
                continue
            if lang_f and lang_f != "all" and m_lang != lang_f:
                continue
            if genre_f and genre_f != "all" and not any(
                g.lower() == genre_f for g in m_genres
            ):
                continue
            if q:
                haystack = [
                    m.get("id", ""),
                    m.get("title", ""),
                    m.get("language", ""),
                    m.get("director", ""),
                    *m_genres,
                    *m_cast,
                ]
                if not any(q in str(h).lower() for h in haystack):
                    continue
            out.append(self._to_dto(m))

        out.sort(key=lambda x: x["id"])
        return out

    def get_movie(self, movie_id: str) -> dict:
        m = self.repo.find_by_id(movie_id)
        if not m:
            raise ApiError(404, f"Movie '{movie_id}' not found.")
        return self._to_dto(m)

    def create_movie(self, data: dict) -> dict:
        title = (data.get("title") or "").strip()
        language = (data.get("language") or "").strip()
        if not title:
            raise ApiError(400, "Movie title is required.")
        if not language:
            raise ApiError(400, "Movie language is required.")

        all_movies = self.repo.list_all()
        for existing in all_movies:
            if (
                existing.get("title", "").strip().lower() == title.lower()
                and existing.get("language", "").strip().lower() == language.lower()
            ):
                raise ApiError(409, f'"{title}" ({language}) already exists in the catalog.')

        req_id = (data.get("id") or "").strip()
        movie_id = req_id if req_id and not self.repo.find_by_id(req_id) else self._next_id(all_movies)

        doc = self._apply(movie_id, data)
        saved = self.repo.save(doc)
        log.info("Created movie id=%s title=%s", saved["id"], saved["title"])
        return self._to_dto(saved)

    def update_movie(self, movie_id: str, data: dict) -> dict:
        existing = self.repo.find_by_id(movie_id)
        if not existing:
            raise ApiError(404, f"Movie '{movie_id}' not found.")
        doc = self._apply(movie_id, data, existing=existing)
        saved = self.repo.save(doc)
        return self._to_dto(saved)

    def update_status(self, movie_id: str, status: str) -> dict:
        existing = self.repo.find_by_id(movie_id)
        if not existing:
            raise ApiError(404, f"Movie '{movie_id}' not found.")
        clean_status = (status or "").strip().lower()
        if clean_status not in {"now_showing", "upcoming"}:
            raise ApiError(400, "Status must be 'now_showing' or 'upcoming'.")
        existing["status"] = clean_status
        saved = self.repo.save(existing)
        return self._to_dto(saved)

    def delete_movie(self, movie_id: str) -> None:
        if not self.repo.find_by_id(movie_id):
            raise ApiError(404, f"Movie '{movie_id}' not found.")
        self.repo.delete(movie_id)

    def import_merge(self, entries: list[dict]) -> dict:
        existing = self.repo.list_all()
        by_id = {m["id"]: m for m in existing}
        by_key = {
            f"{m.get('title','').strip().lower()}::{m.get('language','').strip().lower()}"
            for m in existing
        }
        added = 0
        skipped = 0
        for raw in entries:
            if not isinstance(raw, dict):
                skipped += 1
                continue
            title = (raw.get("title") or "").strip()
            lang = (raw.get("language") or "").strip()
            key = f"{title.lower()}::{lang.lower()}"
            req_id = (raw.get("id") or "").strip()
            if not title or not lang or (req_id and req_id in by_id) or key in by_key:
                skipped += 1
                continue
            mid = req_id or self._next_id(list(by_id.values()))
            saved = self.repo.save(self._apply(mid, raw))
            by_id[saved["id"]] = saved
            by_key.add(key)
            added += 1
        return {"addedCount": added, "skippedCount": skipped, "totalCount": len(by_id)}

    def _next_id(self, existing: list[dict]) -> str:
        max_num = 100
        for m in existing:
            match = MOV_ID_RE.match(str(m.get("id", "")))
            if match:
                max_num = max(max_num, int(match.group(1)))
        return f"mov-{max_num + 1}"

    def _apply(self, movie_id: str, data: dict, existing: dict | None = None) -> dict:
        base = dict(existing or {})
        genres = data.get("genres")
        if not genres and isinstance(data.get("genre"), str):
            genres = [g.strip() for g in data["genre"].split(",") if g.strip()]
        cast = data.get("cast")
        if isinstance(cast, str):
            cast = [c.strip() for c in cast.split(",") if c.strip()]

        status = (data.get("status") or base.get("status") or "now_showing").strip().lower()
        if status not in {"now_showing", "upcoming"}:
            status = "now_showing"

        poster = (data.get("poster") or base.get("poster") or "images/posters/crimson-horizon.svg").strip()
        fallback = (data.get("fallbackPoster") or base.get("fallbackPoster") or poster).strip()

        return {
            "id": movie_id,
            "movieId": movie_id,
            "title": (data.get("title") or base.get("title") or "").strip(),
            "genres": list(genres or base.get("genres") or ["Drama"]),
            "language": (data.get("language") or base.get("language") or "English").strip(),
            "duration": (data.get("duration") or base.get("duration") or "2h 15m").strip(),
            "releaseDate": (data.get("releaseDate") or base.get("releaseDate") or "2026-12-01").strip(),
            "rating": (data.get("rating") or base.get("rating") or "U/A").strip(),
            "format": (data.get("format") or base.get("format") or "2D").strip(),
            "director": (data.get("director") or base.get("director") or "TBA").strip(),
            "poster": poster,
            "fallbackPoster": fallback,
            "trailerUrl": (data.get("trailerUrl") or base.get("trailerUrl") or "").strip(),
            "cast": list(cast or base.get("cast") or []),
            "description": (data.get("description") or base.get("description") or "").strip(),
            "status": status,
            "isFeatured": bool(data.get("isFeatured", base.get("isFeatured", False))),
            "isPopular": bool(data.get("isPopular", base.get("isPopular", False))),
            "isRecentlyReleased": bool(
                data.get("isRecentlyReleased", base.get("isRecentlyReleased", status == "now_showing"))
            ),
            "popularityRank": data.get("popularityRank", base.get("popularityRank")),
            "bookingTrend": (data.get("bookingTrend") or base.get("bookingTrend") or ("Coming Soon" if status == "upcoming" else "Now Running")),
        }

    @staticmethod
    def _to_dto(m: dict) -> dict:
        out = dict(m)
        out["id"] = m.get("id") or m.get("movieId")
        return out
