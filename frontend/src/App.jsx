import { useState, useEffect } from "react";
import "./App.css";

const API_URL = "http://127.0.0.1:8000";

export default function App() {
  const [token, setToken] = useState(localStorage.getItem("token") || "");
  const [user, setUser] = useState(null);
  const [isRegister, setIsRegister] = useState(false);

  // Formulaire Auth
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  // Inventaire
  const [yarns, setYarns] = useState([]);
  const [brand, setBrand] = useState("");
  const [name, setName] = useState("");
  const [material, setMaterial] = useState("Coton");
  const [diameterMm, setDiameterMm] = useState("3.0");
  const [colorHex, setColorHex] = useState("#D96B43");
  const [remainingGrams, setRemainingGrams] = useState("");
  const [metersPer50g, setMetersPer50g] = useState("");

  useEffect(() => {
    if (token) {
      fetchUserAndYarns(token);
    }
  }, [token]);

  async function fetchUserAndYarns(authToken) {
    try {
      const headers = { Authorization: `Bearer ${authToken}` };
      const [meRes, yarnsRes] = await Promise.all([
        fetch(`${API_URL}/auth/me`, { headers }),
        fetch(`${API_URL}/yarns/`, { headers }),
      ]);

      if (!meRes.ok) {
        handleLogout();
        return;
      }

      setUser(await meRes.json());
      if (yarnsRes.ok) {
        setYarns(await yarnsRes.json());
      }
    } catch {
      setError("Impossible de contacter le serveur FastAPI (vérifie qu'uvicorn tourne).");
    }
  }

  async function handleAuth(e) {
    e.preventDefault();
    setError("");
    setMessage("");

    try {
      if (isRegister) {
        const res = await fetch(`${API_URL}/auth/register`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ username, email, password }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.detail || "Erreur lors de l'inscription");

        setMessage("Compte créé ! Tu peux maintenant te connecter.");
        setIsRegister(false);
        setPassword("");
      } else {
        const formData = new URLSearchParams();
        formData.append("username", username);
        formData.append("password", password);

        const res = await fetch(`${API_URL}/auth/login`, {
          method: "POST",
          headers: { "Content-Type": "application/x-www-form-urlencoded" },
          body: formData,
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.detail || "Identifiants incorrects");

        localStorage.setItem("token", data.access_token);
        setToken(data.access_token);
      }
    } catch (err) {
      setError(err.message);
    }
  }

  function handleLogout() {
    localStorage.removeItem("token");
    setToken("");
    setUser(null);
    setYarns([]);
  }

  async function handleAddYarn(e) {
    e.preventDefault();
    setError("");

    const payload = {
      brand,
      name,
      material,
      diameter_mm: parseFloat(diameterMm),
      color_hex: colorHex,
      remaining_grams: parseInt(remainingGrams, 10),
    };
    if (metersPer50g) {
      payload.meters_per_50g = parseInt(metersPer50g, 10);
    }

    try {
      const res = await fetch(`${API_URL}/yarns/`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || "Erreur lors de l'ajout");

      setYarns([...yarns, data]);
      setBrand("");
      setName("");
      setRemainingGrams("");
      setMetersPer50g("");
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleDeleteYarn(id) {
    try {
      const res = await fetch(`${API_URL}/yarns/${id}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        setYarns(yarns.filter((y) => y.id !== id));
      }
    } catch {
      setError("Erreur lors de la suppression.");
    }
  }

  // --- ÉCRAN DE CONNEXION / INSCRIPTION ---
  if (!token) {
    return (
      <div className="auth-container">
        <div className="card auth-card">
          <h1>YarnMatch</h1>
          <p className="subtitle">
            {isRegister ? "Créer un compte" : "Connecte-toi à ton inventaire de laine"}
          </p>

          {error && <div className="alert error">{error}</div>}
          {message && <div className="alert success">{message}</div>}

          <form onSubmit={handleAuth} className="form-stack">
            <input
              type="text"
              placeholder="Nom d'utilisateur"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              required
            />
            {isRegister && (
              <input
                type="email"
                placeholder="Adresse email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            )}
            <input
              type="password"
              placeholder="Mot de passe"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
            <button type="submit" className="btn-primary">
              {isRegister ? "S'inscrire" : "Se connecter"}
            </button>
          </form>

          <button
            className="btn-link"
            onClick={() => {
              setIsRegister(!isRegister);
              setError("");
              setMessage("");
            }}
          >
            {isRegister
              ? "Déjà un compte ? Se connecter"
              : "Pas encore de compte ? S'inscrire"}
          </button>
        </div>
      </div>
    );
  }

  // --- ÉCRAN PRINCIPAL : MON STOCK DE PELOTES ---
  return (
    <div className="app-container">
      <header className="topbar">
        <div>
          <h1>YarnMatch</h1>
          <span className="user-badge">Connecté en tant que {user?.username}</span>
        </div>
        <button onClick={handleLogout} className="btn-secondary">
          Déconnexion
        </button>
      </header>

      {error && <div className="alert error">{error}</div>}

      <section className="card add-section">
        <h2>Ajouter une pelote</h2>
        <form onSubmit={handleAddYarn} className="yarn-form">
          <input
            type="text"
            placeholder="Marque (ex: Phildar)"
            value={brand}
            onChange={(e) => setBrand(e.target.value)}
            required
          />
          <input
            type="text"
            placeholder="Nom (ex: Phil Coton)"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
          />
          <input
            type="text"
            placeholder="Matière (ex: Coton, Laine)"
            value={material}
            onChange={(e) => setMaterial(e.target.value)}
            required
          />
          <input
            type="number"
            step="0.5"
            min="0.5"
            placeholder="Diamètre (mm)"
            value={diameterMm}
            onChange={(e) => setDiameterMm(e.target.value)}
            required
          />
          <input
            type="number"
            min="1"
            placeholder="Poids restant (g)"
            value={remainingGrams}
            onChange={(e) => setRemainingGrams(e.target.value)}
            required
          />
          <input
            type="number"
            min="1"
            placeholder="Mètres / 50g (optionnel)"
            value={metersPer50g}
            onChange={(e) => setMetersPer50g(e.target.value)}
          />
          <label className="color-picker">
            Couleur :
            <input
              type="color"
              value={colorHex}
              onChange={(e) => setColorHex(e.target.value)}
            />
          </label>
          <button type="submit" className="btn-primary">
            + Ajouter au stock
          </button>
        </form>
      </section>

      <section>
        <h2>Mon stock ({yarns.length} {yarns.length > 1 ? "pelotes" : "pelote"})</h2>
        {yarns.length === 0 ? (
          <p className="empty-state">Aucune pelote enregistrée pour le moment.</p>
        ) : (
          <div className="yarn-grid">
            {yarns.map((yarn) => (
              <div key={yarn.id} className="card yarn-card">
                <div
                  className="color-band"
                  style={{ backgroundColor: yarn.color_hex }}
                />
                <div className="yarn-content">
                  <div className="yarn-header">
                    <h3>{yarn.brand} — {yarn.name}</h3>
                    <button
                      onClick={() => handleDeleteYarn(yarn.id)}
                      className="btn-delete"
                      title="Supprimer"
                    >
                      ✕
                    </button>
                  </div>
                  <p className="yarn-meta">
                    {yarn.material} • <strong>{yarn.diameter_mm} mm</strong>
                  </p>
                  <div className="yarn-stats">
                    <span>{yarn.remaining_grams} g restants</span>
                    <span className="meters-badge">~{yarn.remaining_meters} m</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}