from app.agent.orchestrator import AgentOrchestrator
from app.config import BACKEND_DIR, Settings


def test_settings_load_gemini_key_from_backend_env_regardless_of_cwd(monkeypatch, tmp_path):
    monkeypatch.chdir(tmp_path)
    settings = Settings()
    expected_key = None
    backend_env = BACKEND_DIR / ".env"
    if backend_env.is_file():
        for line in backend_env.read_text(encoding="utf-8").splitlines():
            if line.startswith("GEMINI_API_KEY="):
                expected_key = line.split("=", 1)[1].strip().strip('"').strip("'") or None
                break
    assert settings.gemini_api_key == expected_key
    assert settings.ai_available is bool(expected_key)


def test_empty_gemini_key_is_treated_as_missing():
    assert Settings._empty_to_none("") is None
    assert Settings._empty_to_none("   ") is None
    assert Settings._empty_to_none("'secret'") == "secret"


def test_gemini_model_candidates_prefer_configured_model():
    models = AgentOrchestrator._model_candidates_for("gemini-3.8-flash")
    assert models[0] == "gemini-3.8-flash"
    assert "gemini-3.5-flash-lite" in models


def test_quota_errors_are_retryable():
    assert AgentOrchestrator._is_retryable_model_error(RuntimeError("429 You exceeded your current quota"))
    assert not AgentOrchestrator._is_retryable_model_error(RuntimeError("invalid api key"))
