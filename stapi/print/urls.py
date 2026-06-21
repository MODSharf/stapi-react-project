# print_management/urls.py

from django.urls import path, include
from rest_framework.routers import DefaultRouter
from . import views # لـ schema_view
from . import api_views
from .api_views import (
    ClientViewSet, PrintJobViewSet, PaymentReceiptViewSet, UserViewSet, 
    CurrentUserView, LogoutView, RoleViewSet, PermissionViewSet, ProfileViewSet, 
    PhotographyPackageViewSet, PhotographerViewSet, PhotoSessionViewSet, AlertViewSet, 
    PrintJobItemViewSet, ReportGenerationView, ImportantNoteViewSet, CompanyInfoView,
    ServiceItemViewSet, SystemSettingsView
)

# إنشاء راوتر لـ API ViewSets
router = DefaultRouter()
router.register(r'clients', ClientViewSet)
router.register(r'printjobs', PrintJobViewSet)
router.register(r'paymentreceipts', PaymentReceiptViewSet)
router.register(r'users', UserViewSet)
router.register(r'packages', PhotographyPackageViewSet)
router.register(r'photographers', PhotographerViewSet)
router.register(r'photosessions', PhotoSessionViewSet)
router.register(r'alerts', AlertViewSet, basename='alert')
router.register(r'roles', RoleViewSet)
router.register(r'permissions', PermissionViewSet, basename='permission')
router.register(r'printjob-items', PrintJobItemViewSet)
router.register(r'important-notes', ImportantNoteViewSet)
router.register(r'services', ServiceItemViewSet)
router.register(r'expenses', api_views.ExpenseViewSet)



urlpatterns = [
    # مسارات الـ API (سيتم إضافة الـ ViewSets هنا)
    path('', include(router.urls)),
    # Explicit paths for Print Option ViewSets
    path('description-options/', api_views.PrintDescriptionOptionViewSet.as_view({'get': 'list', 'post': 'create'}), name='description-option-list'),
    path('description-options/<int:pk>/', api_views.PrintDescriptionOptionViewSet.as_view({'get': 'retrieve', 'put': 'update', 'patch': 'partial_update', 'delete': 'destroy'}), name='description-option-detail'),
    path('type-options/', api_views.PrintTypeOptionViewSet.as_view({'get': 'list', 'post': 'create'}), name='type-option-list'),
    path('type-options/<int:pk>/', api_views.PrintTypeOptionViewSet.as_view({'get': 'retrieve', 'put': 'update', 'patch': 'partial_update', 'delete': 'destroy'}), name='type-option-detail'),
    path('size-options/', api_views.PrintSizeOptionViewSet.as_view({'get': 'list', 'post': 'create'}), name='size-option-list'),
    path('size-options/<int:pk>/', api_views.PrintSizeOptionViewSet.as_view({'get': 'retrieve', 'put': 'update', 'patch': 'partial_update', 'delete': 'destroy'}), name='size-option-detail'),
    path('material-options/', api_views.PrintMaterialOptionViewSet.as_view({'get': 'list', 'post': 'create'}), name='material-option-list'),
    path('material-options/<int:pk>/', api_views.PrintMaterialOptionViewSet.as_view({'get': 'retrieve', 'put': 'update', 'patch': 'partial_update', 'delete': 'destroy'}), name='material-option-detail'),
    path('reports/generate/', ReportGenerationView.as_view(), name='report-generate'),
    path('company-info/', CompanyInfoView.as_view(), name='company-info'),
    path('system-settings/', SystemSettingsView.as_view(), name='system-settings'),
    path('daily-cash-balance/', api_views.DailyCashBalanceView.as_view(), name='daily-cash-balance'),

    # مسار لتوثيق Swagger/OpenAPI
    path('swagger/', views.schema_view.with_ui('swagger', cache_timeout=0), name='schema-swagger-ui'),
    path('redoc/', views.schema_view.with_ui('redoc', cache_timeout=0), name='schema-redoc'),

    # مسارات الواجهة الأمامية التقليدية (إذا كنت تخطط للاحتفاظ بها أو استخدامها لأغراض معينة)
    # path('printjobs/', views.printjob_list, name='printjob_list'),
    # path('printjobs/add/', views.add_printjob, name='add_printjob'),
    # path('receipt/<str:id_type>/<int:record_id>/', views.generate_receipt_pdf, name='generate_receipt_pdf'),
]
