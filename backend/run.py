import uvicorn
import os
import sys

# Ensure backend directory is in python sys.path
backend_dir = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, backend_dir)

if __name__ == "__main__":
    port = int(os.getenv("PORT", 8000))
    host = os.getenv("HOST", "127.0.0.1")
    env = os.getenv("ENVIRONMENT", "development").strip().lower()
    print(f"Starting Dr.Derma FastAPI backend on http://{host}:{port} (env={env})")
    if env != "production":
        print(f"Interactive Swagger Documentation available at http://{host}:{port}/docs")
    uvicorn.run("app.main:app", host=host, port=port, reload=False, proxy_headers=True)
