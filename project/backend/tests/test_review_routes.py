from unittest.mock import MagicMock, patch

import app
from services.ai_service import AIServiceError


ENTRY = {
    "id": 7,
    "problem_name": "Two Sum",
    "source": "LeetCode",
    "topic": "arrays",
    "difficulty": "Easy",
    "result": "Solved",
    "time_minutes": 15,
    "approach": "Use a hash map",
    "struggles": "Handling duplicate values",
    "ai_review": None,
    "created_at": "2026-12-07T12:00:00Z",
}
EMPTY_APPROACH_ENTRY = {**ENTRY, "approach": "   "}
REVIEW = {
    "key_concept": "hash map lookup",
    "knowledge_gap": "duplicate handling",
    "takeaway": "check each complement",
    "area_for_review": "array traversal",
}


@patch("app.save_review", new_callable=MagicMock)
@patch("app.generate_review", new_callable=MagicMock)
@patch("app.get_entry", new_callable=MagicMock)
def test_post_review_returns_preview_and_does_not_save(
    mock_get_entry,
    mock_generate_review,
    mock_save_review,
):
    mock_get_entry.return_value = ENTRY
    mock_generate_review.return_value = REVIEW
    client = app.app.test_client()

    response = client.post("/api/entries/7/review")

    assert response.status_code == 200
    assert response.get_json() == REVIEW
    mock_get_entry.assert_called_once_with(7)
    mock_generate_review.assert_called_once_with(ENTRY)
    mock_save_review.assert_not_called()


@patch("app.save_review", new_callable=MagicMock)
@patch("app.generate_review", new_callable=MagicMock)
@patch("app.get_entry", new_callable=MagicMock)
def test_post_review_with_empty_approach_returns_400_without_calling_the_llm(
    mock_get_entry,
    mock_generate_review,
    mock_save_review,
):
    mock_get_entry.return_value = EMPTY_APPROACH_ENTRY
    client = app.app.test_client()

    response = client.post("/api/entries/7/review")

    assert response.status_code == 400
    assert response.get_json() == {
        "error": "Add approach text to enable AI review."
    }
    mock_get_entry.assert_called_once_with(7)
    mock_generate_review.assert_not_called()
    mock_save_review.assert_not_called()


@patch("app.save_review", new_callable=MagicMock)
@patch("app.generate_review", new_callable=MagicMock)
@patch("app.get_entry", new_callable=MagicMock)
def test_post_review_returns_502_error_body_when_ai_fails(
    mock_get_entry,
    mock_generate_review,
    mock_save_review,
):
    error_message = "The AI service timed out. Please try again."
    mock_get_entry.return_value = ENTRY
    mock_generate_review.side_effect = AIServiceError(error_message, 502)
    client = app.app.test_client()

    response = client.post("/api/entries/7/review")

    assert response.status_code == 502
    assert response.get_json() == {"error": error_message}
    mock_get_entry.assert_called_once_with(7)
    mock_generate_review.assert_called_once_with(ENTRY)
    mock_save_review.assert_not_called()
