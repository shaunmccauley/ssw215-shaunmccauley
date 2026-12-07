from pydantic import BaseModel, ConfigDict, Field, field_validator


MAX_REVIEW_FIELD_LENGTH = 500


class ReviewDTO(BaseModel):
    model_config = ConfigDict(extra="forbid")

    key_concept: str = Field(
        description="The central concept or pattern demonstrated by the solution."
    )
    knowledge_gap: str = Field(
        description="A knowledge gap or misunderstanding revealed by the reflection."
    )
    takeaway: str = Field(
        description="The most important lesson to carry forward from this problem."
    )
    area_for_review: str = Field(
        description="A specific topic or skill the student should review further."
    )

    @field_validator(
        "key_concept",
        "knowledge_gap",
        "takeaway",
        "area_for_review",
    )
    @classmethod
    def validate_review_text(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("Review fields must not be empty.")
        if len(value) > MAX_REVIEW_FIELD_LENGTH:
            raise ValueError(
                f"Review fields must be {MAX_REVIEW_FIELD_LENGTH} characters or fewer."
            )
        return value
