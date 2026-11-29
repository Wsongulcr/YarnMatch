from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from database import Base, get_db
from main import app

# Base de données temporaire en mémoire pour les tests
SQLALCHEMY_DATABASE_URL = "sqlite:///:memory:"
engine = create_engine(
    SQLALCHEMY_DATABASE_URL,
    connect_args={"check_same_thread": False},
    poolclass=StaticPool,
)
TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base.metadata.create_all(bind=engine)


def override_get_db():
    db = TestingSessionLocal()
    try:
        yield db
    finally:
        db.close()


app.dependency_overrides[get_db] = override_get_db
client = TestClient(app)


def test_read_root():
    response = client.get("/")
    assert response.status_code == 200
    assert response.json()["message"] == "Serveur YarnMatch opérationnel"


def test_auth_flow():
    # 1. Inscription
    res_register = client.post(
        "/auth/register",
        json={"username": "alice", "email": "alice@test.fr", "password": "secret123"},
    )
    assert res_register.status_code == 201
    assert res_register.json()["username"] == "alice"

    # 2. Connexion (récupération du token JWT)
    res_login = client.post(
        "/auth/login",
        data={"username": "alice", "password": "secret123"},
    )
    assert res_login.status_code == 200
    token = res_login.json()["access_token"]
    assert token

    # 3. Accès à la route protégée /auth/me
    res_me = client.get("/auth/me", headers={"Authorization": f"Bearer {token}"})
    assert res_me.status_code == 200
    assert res_me.json()["email"] == "alice@test.fr"


def test_yarn_crud_and_meterage():
    # Connexion avec le compte créé dans le test précédent
    res_login = client.post(
        "/auth/login",
        data={"username": "alice", "password": "secret123"},
    )
    token = res_login.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    # 1. Ajout avec estimation par diamètre (sans étiquette)
    res_create_diameter = client.post(
        "/yarns/",
        headers=headers,
        json={
            "brand": "Phildar",
            "name": "Phil Coton",
            "material": "100% Coton",
            "diameter_mm": 3.0,
            "color_hex": "#4A7C59",
            "remaining_grams": 40,
        },
    )
    assert res_create_diameter.status_code == 201
    yarn_1 = res_create_diameter.json()
    assert yarn_1["remaining_meters"] > 0

    # 2. Ajout avec étiquette connue (calcul exact : 40g * 150m / 50g = 120m)
    res_create_exact = client.post(
        "/yarns/",
        headers=headers,
        json={
            "brand": "Drops",
            "name": "Baby Merino",
            "material": "Laine Mérinos",
            "diameter_mm": 2.5,
            "color_hex": "#D96B43",
            "remaining_grams": 40,
            "meters_per_50g": 150,
        },
    )
    assert res_create_exact.status_code == 201
    assert res_create_exact.json()["remaining_meters"] == 120

    # 3. Lecture du stock
    res_list = client.get("/yarns/", headers=headers)
    assert res_list.status_code == 200
    assert len(res_list.json()) == 2

    # 4. Suppression d'une pelote
    res_delete = client.delete(f"/yarns/{yarn_1['id']}", headers=headers)
    assert res_delete.status_code == 204