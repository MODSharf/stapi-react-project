#C:\Users\SAMAH\Downloads\api\stapi\print\views.py
from django.shortcuts import render

# print_management/views.py
from rest_framework import permissions
from drf_yasg.views import get_schema_view
from drf_yasg import openapi


# ... (يمكنك إضافة دوال الـ HTML التقليدية هنا لاحقًا إذا أردت)
# مثال:
# from django.shortcuts import render
# def dashboard(request):
#     return render(request, 'print_management/dashboard.html')



# print_management/views.py (لا يوجد تغييرات جوهرية، فقط للتأكد من وجوده)


# إعدادات توثيق Swagger/OpenAPI
schema_view = get_schema_view(
   openapi.Info(
      title="Creative Studio API",
      default_version='v1',
      description="API لإدارة العملاء، طلبات الطباعة، والإيصالات لاستوديو إبداعي.",
      terms_of_service="[https://www.google.com/policies/terms/](https://www.google.com/policies/terms/)",
      contact=openapi.Contact(email="contact@yourstudio.com"),
      license=openapi.License(name="BSD License"),
   ),
   public=True,
   permission_classes=(permissions.AllowAny,),
)

from django.http import FileResponse, Http404
from django.conf import settings
import os
import mimetypes

def serve_frontend_static(request, path):
    # Construct the absolute path to the file within the apps/build directory
    file_path = os.path.join(settings.BASE_DIR.parent, 'apps', 'build', path)
    print(f"Attempting to serve file: {file_path}")
    print(f"os.path.exists({file_path}): {os.path.exists(file_path)}")

    if not os.path.exists(file_path):
        raise Http404("File not found")

    # Determine content type
    content_type, encoding = mimetypes.guess_type(file_path)
    if content_type is None:
        content_type = 'application/octet-stream' # Default if type cannot be guessed

    response = FileResponse(open(file_path, 'rb'), content_type=content_type)
    return response
