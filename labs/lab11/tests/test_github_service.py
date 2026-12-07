import base64
from unittest.mock import MagicMock, patch

from github_service import fetch_repository_readme


def test_fetch_repository_readme_limits_length_to_4000_characters():
    readme = "A" * 5000
    response = MagicMock()
    response.status_code = 200
    response.json.return_value = {
        "content": base64.b64encode(readme.encode("utf-8")).decode("ascii")
    }

    with patch("github_service.requests.get", return_value=response):
        result = fetch_repository_readme("owner", "repo")

    assert len(result) == 4000