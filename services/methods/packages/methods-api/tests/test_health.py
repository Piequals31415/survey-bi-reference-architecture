import methods_core
from fastapi.testclient import TestClient
from methods_api.main import app


def test_health_reports_shared_methods_core():
    response = TestClient(app).get("/health")

    assert response.status_code == 200
    assert response.json() == {
        "status": "ok",
        "methods_core_version": methods_core.__version__,
    }
