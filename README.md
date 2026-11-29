# YarnMatch

Application web de gestion d'inventaire de pelotes de laine (avec estimation automatique du métrage restant selon le poids et le diamètre du fil en mm) et de matching de patrons via l'API Ravelry.

## Stack technique
- **Back-end :** Python, FastAPI, SQLAlchemy, MySQL (Laragon), authentification JWT & hachage `bcrypt`
- **Front-end :** React (Vite)
- **Tests :** `pytest` & `httpx`

## Lancer le projet en local

### 1. Back-end (FastAPI)
1. Démarrer MySQL (Laragon) avec une base nommée `yarnmatch_db`.
2. Configurer un fichier `.env` à la racine avec `SECRET_KEY=...` (et les clés Ravelry).
3. Lancer le serveur :
   ```bash
   cd backend
   pip install fastapi uvicorn sqlalchemy pymysql pyjwt bcrypt python-multipart python-dotenv pytest httpx
   uvicorn main:app --reload