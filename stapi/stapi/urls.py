# stapi/urls.py

from django.contrib import admin
from django.urls import path, include, re_path
from django.views.generic import TemplateView
from rest_framework.routers import DefaultRouter
from print import api_views
from print import views as print_views # Add this line
from print.views import schema_view
from rest_framework_simplejwt.views import TokenObtainPairView, TokenRefreshView
from django.conf import settings
from django.conf.urls.static import static



urlpatterns = [
    path('admin/', admin.site.urls),

    path('api/', include('print.urls')),
    path('api/token/', TokenObtainPairView.as_view(), name='token_obtain_pair'),
    path('api/token/refresh/', TokenRefreshView.as_view(), name='token_refresh'),
    path('api/token/blacklist/', api_views.LogoutView.as_view(), name='token_blacklist'),
    path('api/current-user/', api_views.CurrentUserView.as_view(), name='current_user'),
    path('swagger/', schema_view.with_ui('swagger', cache_timeout=0), name='schema-swagger-ui'),
    path('redoc/', schema_view.with_ui('redoc', cache_timeout=0), name='schema-redoc'),
]

# Serve static files in production with Waitress
if not settings.DEBUG:
    urlpatterns += [
        re_path(r'^static/(?P<path>.*)$', print_views.serve_frontend_static),
    ]


# This block is only for Django's development server, not for Waitress in production
if settings.DEBUG:
    urlpatterns += static(settings.STATIC_URL, document_root=settings.STATIC_ROOT)

urlpatterns += [
    re_path(r'^(?!api/|admin/|swagger/|redoc/).*$', TemplateView.as_view(template_name='index.html')),
]