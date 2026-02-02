from starlette.middleware.base import BaseHTTPMiddleware
from starlette.responses import Response
from starlette.requests import Request

class TrailingSlashMiddleware(BaseHTTPMiddleware):
    async def dispatch(self, request: Request, call_next):
        # If path doesn't end with / and is not a file request, add trailing slash
        if not request.url.path.endswith('/') and '.' not in request.url.path.split('/')[-1]:
            # Add trailing slash to path
            new_path = request.url.path + '/'
            request.scope['path'] = new_path
            request.scope['raw_path'] = new_path.encode()
        
        response = await call_next(request)
        return response
