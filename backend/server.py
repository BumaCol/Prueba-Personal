from fastapi import FastAPI, APIRouter, Request
from fastapi.responses import RedirectResponse
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from starlette.middleware.base import BaseHTTPMiddleware
import os
import logging
from pathlib import Path

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# Create the main app
app = FastAPI(title="LUUP API")

# Middleware to handle trailing slash redirects with HTTPS
class TrailingSlashMiddleware(BaseHTTPMiddleware):
    async def dispatch(self, request: Request, call_next):
        path = request.url.path
        # If path doesn't end with / and it's not a file request, redirect to path with /
        if not path.endswith('/') and '.' not in path.split('/')[-1]:
            # Check if route with trailing slash exists by trying the request
            response = await call_next(request)
            if response.status_code == 307:
                # Get the redirect location and ensure it uses HTTPS in production
                redirect_url = str(request.url)
                if not redirect_url.endswith('/'):
                    redirect_url += '/'
                # Force HTTPS if original request was HTTPS
                if request.headers.get('x-forwarded-proto') == 'https':
                    redirect_url = redirect_url.replace('http://', 'https://')
                return RedirectResponse(url=redirect_url, status_code=307)
            return response
        return await call_next(request)

# Create a router with the /api prefix
api_router = APIRouter(prefix="/api")

# Import routes
from routes import auth, events, staff, inventory, dashboard, incidents, admin, notifications, attendance_v2

# Include routers
api_router.include_router(auth.router, prefix="/auth", tags=["auth"])
api_router.include_router(events.router, prefix="/events", tags=["events"])
api_router.include_router(staff.router, prefix="/staff", tags=["staff"])
api_router.include_router(inventory.router, prefix="/inventory", tags=["inventory"])
api_router.include_router(dashboard.router, prefix="/dashboard", tags=["dashboard"])
api_router.include_router(incidents.router, prefix="/incidents", tags=["incidents"])
api_router.include_router(admin.router, prefix="/admin", tags=["admin"])
api_router.include_router(notifications.router, prefix="/notifications", tags=["notifications"])
api_router.include_router(attendance_v2.router, prefix="/attendance", tags=["attendance"])

# Include the router in the main app
app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

@app.on_event("shutdown")
async def shutdown_db_client():
    from database import client
    client.close()
