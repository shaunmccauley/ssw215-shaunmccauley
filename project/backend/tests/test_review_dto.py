import pytest
from pydantic import ValidationError

from schemas.review import ReviewDTO


REVIEW_FIELDS = (
    "key_concept",
    "knowledge_gap",
    "takeaway",
    "area_for_review",
)


def valid_payload():
    return {
        "key_concept": "pattern",
        "knowledge_gap": "invariant",
        "takeaway": "test edge cases",
        "area_for_review": "complexity",
    }


def test_each_field_accepts_500_characters_and_rejects_501():
    for field in REVIEW_FIELDS:
        accepted_payload = valid_payload()
        accepted_payload[field] = "x" * 500
        review = ReviewDTO.model_validate(accepted_payload)
        assert len(getattr(review, field)) == 500
        assert getattr(review, field) == "x" * 500

        rejected_payload = valid_payload()
        rejected_payload[field] = "x" * 501
        with pytest.raises(ValidationError):
            ReviewDTO.model_validate(rejected_payload)


def test_rejects_whitespace_only_and_extra_fields():
    for field in REVIEW_FIELDS:
        whitespace_payload = valid_payload()
        whitespace_payload[field] = " \t\n "
        with pytest.raises(ValidationError):
            ReviewDTO.model_validate(whitespace_payload)

    extra_payload = valid_payload()
    extra_payload["unexpected"] = "value"
    with pytest.raises(ValidationError):
        ReviewDTO.model_validate(extra_payload)


def test_strips_surrounding_whitespace():
    payload = valid_payload()
    payload["takeaway"] = "  keep the invariant clear  "

    review = ReviewDTO.model_validate(payload)

    assert review.takeaway == "keep the invariant clear"
