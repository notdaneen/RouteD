"""Run with python -m uvicorn main:app --reload from this folder."""
from pathlib import Path
from fastapi import FastAPI, HTTPException
from fastapi.responses import FileResponse

app = FastAPI(title="RouteD")
ROOT = Path(__file__).resolve().parent

@app.get("/")
def home():
    return FileResponse(ROOT / "index.html")

@app.get("/{asset}")
def files(asset: str):
    if asset not in {"routed.svg", "weather.js", "style.css", "map.js", "engine.js", "app.js"}:
        raise HTTPException(status_code=404)
    return FileResponse(ROOT / asset)
