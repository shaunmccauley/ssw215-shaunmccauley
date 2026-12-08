import os
from unittest.mock import MagicMock, patch

import openai
import pytest

from schemas.review import ReviewDTO
from services.ai_service import AIServiceError, generate_review


ENTRY = {
    "problem_name": "Two Sum",
    "source": "LeetCode",
    "topic": "arrays",
    "difficulty": "Easy",
    "result": "Solved",
    "time_minutes": 15,
    "approach": "Use a hash map",
    "struggles": "Handling duplicate values",
}


@patch("services.ai_service.OpenAI")
def test_generate_review_returns_exactly_the_four_fields(mock_openai):
    expected = {
        "key_concept": "hash map lookup",
        "knowledge_gap": "duplicate handling",
        "takeaway": "check each complement",
        "area_for_review": "array traversal",
    }
    parsed_review = ReviewDTO.model_validate(expected)

    message = MagicMock()
    message.parsed = parsed_review
    message.refusal = None
    choice = MagicMock()
    choice.message = message
    completion = MagicMock()
    completion.choices = [choice]
    client = MagicMock()
    client.beta.chat.completions.parse.return_value = completion
    mock_openai.return_value = client

    with patch.dict(os.environ, {"OPENAI_API_KEY": "test-key"}, clear=True):
        result = generate_review(ENTRY)

    assert result == expected
    client.beta.chat.completions.parse.assert_called_once()
    assert (
        client.beta.chat.completions.parse.call_args.kwargs["response_format"]
        is ReviewDTO
    )
    mock_openai.assert_called_once_with(
        api_key="test-key",
        timeout=20.0,
        max_retries=0,
    )


@patch("services.ai_service.OpenAI")
def test_missing_key_raises_503_and_never_builds_a_client(mock_openai):
    with patch.dict(os.environ, {}, clear=True):
        with pytest.raises(AIServiceError) as error:
            generate_review(ENTRY)

    assert error.value.status_code == 503
    assert error.value.message == "AI service is not configured. Set OPENAI_API_KEY in .env."
    mock_openai.assert_not_called()


@patch("services.ai_service.OpenAI")
def test_provider_timeout_raises_502_with_fixed_message(mock_openai):
    client = MagicMock()
    client.beta.chat.completions.parse.side_effect = openai.APITimeoutError(
        request=MagicMock()
    )
    mock_openai.return_value = client

    with patch.dict(os.environ, {"OPENAI_API_KEY": "test-key"}, clear=True):
        with pytest.raises(AIServiceError) as error:
            generate_review(ENTRY)

    assert error.value.status_code == 502
    assert error.value.message == "The AI service timed out. Please try again."
    assert "sk-" not in error.value.message


@patch("services.ai_service.OpenAI")
def test_refusal_raises_502(mock_openai):
    message = MagicMock()
    message.parsed = None
    message.refusal = "This entry is outside the review scope."
    choice = MagicMock()
    choice.message = message
    completion = MagicMock()
    completion.choices = [choice]
    client = MagicMock()
    client.beta.chat.completions.parse.return_value = completion
    mock_openai.return_value = client

    with patch.dict(os.environ, {"OPENAI_API_KEY": "test-key"}, clear=True):
        with pytest.raises(AIServiceError) as error:
            generate_review(ENTRY)

    assert error.value.status_code == 502
    assert error.value.message == "The AI declined to review this entry."
