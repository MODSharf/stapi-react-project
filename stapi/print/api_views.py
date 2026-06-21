from rest_framework import viewsets, status, serializers, pagination
from rest_framework.response import Response
from rest_framework.decorators import action
from rest_framework.permissions import IsAuthenticated, IsAdminUser, DjangoModelPermissions
from .permissions import CanChangeUserPermissions, CanViewObjectList
from django.shortcuts import get_object_or_404
from django.urls import reverse
from django.conf import settings
from django.template.loader import render_to_string
from weasyprint import HTML, CSS
from django.contrib.staticfiles.storage import staticfiles_storage
from django.utils import timezone
from django.utils.translation import gettext_lazy as _
from decimal import Decimal
from django.http import HttpResponse
from django.utils import translation
import os
import base64

from rest_framework.views import APIView
from rest_framework_simplejwt.authentication import JWTAuthentication

from django.contrib.auth.models import User, Permission, Group
from django.db import models
from django.db.models import Q
from datetime import datetime
import pandas as pd
import traceback
from io import BytesIO
from django.template.loader import render_to_string
from weasyprint import HTML, CSS
from collections import Counter

# استيراد النماذج
from .models import (
    Client, PrintJob, PaymentReceipt, Profile, Role, PhotographyPackage, 
    Photographer, PhotoSession, Alert, PrintJobItem, ImportantNote,
    PrintDescriptionOption, PrintTypeOption, PrintSizeOption, PrintMaterialOption,
    ServiceItem, SessionItem, SystemSetting, Expense
)
from .tasks import (
    generate_payment_receipt_pdf_task, generate_print_invoice_pdf_task,
    generate_photo_booking_receipt_pdf_task, generate_photo_invoice_pdf_task,
    generate_delivery_label_pdf_task
)
# استيراد Serializers
from .serializers import (
    ClientSerializer, PrintJobSerializer, PaymentReceiptSerializer, UserSerializer,
    ProfileSerializer, RoleSerializer, PhotographyPackageSerializer, PhotographerSerializer, PhotoSessionSerializer, AlertSerializer,
    PermissionSerializer, ContentTypeSerializer, GroupSerializer, PrintJobItemSerializer, ImportantNoteSerializer,
    PrintDescriptionOptionSerializer, PrintTypeOptionSerializer, PrintSizeOptionSerializer, PrintMaterialOptionSerializer,
    ServiceItemSerializer, SessionItemSerializer, ExpenseSerializer
)

# ===========================================================================
# ViewSets لخيارات عناصر الطباعة (جديد)
# ===========================================================================

class PrintDescriptionOptionViewSet(viewsets.ModelViewSet):
    queryset = PrintDescriptionOption.objects.all().order_by('name')
    serializer_class = PrintDescriptionOptionSerializer
    permission_classes = [IsAuthenticated, DjangoModelPermissions]

class PrintTypeOptionViewSet(viewsets.ModelViewSet):
    queryset = PrintTypeOption.objects.all().order_by('name')
    serializer_class = PrintTypeOptionSerializer
    permission_classes = [IsAuthenticated, DjangoModelPermissions]

class PrintSizeOptionViewSet(viewsets.ModelViewSet):
    queryset = PrintSizeOption.objects.all().order_by('name')
    serializer_class = PrintSizeOptionSerializer
    permission_classes = [IsAuthenticated, DjangoModelPermissions]

class PrintMaterialOptionViewSet(viewsets.ModelViewSet):
    queryset = PrintMaterialOption.objects.all().order_by('name')
    serializer_class = PrintMaterialOptionSerializer
    permission_classes = [IsAuthenticated, DjangoModelPermissions]

# ===========================================================================
# ViewSet للخدمات والأصناف (جديد)
# ===========================================================================
class ServiceItemViewSet(viewsets.ModelViewSet):
    queryset = ServiceItem.objects.all().order_by('name')
    serializer_class = ServiceItemSerializer
    permission_classes = [IsAuthenticated, DjangoModelPermissions]

# ===========================================================================
# View لإعدادات النظام (جديد)
# ===========================================================================
class SystemSettingsView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        settings_obj = SystemSetting.get_settings()
        settings_data = {
            "packages_enabled": settings_obj.packages_enabled,
            "custom_selection_enabled": settings_obj.custom_selection_enabled,
            "discount_cap": settings_obj.discount_cap,
        }
        return Response(settings_data)

    def post(self, request):
        print(f"DEBUG: SystemSettingsView POST received. User: {request.user}, Data: {request.data}")
        if not request.user.is_superuser:
            print("DEBUG: User is not superuser, blocking.")
            return Response({"detail": "فقط المدير يمكنه تعديل الإعدادات."}, status=status.HTTP_403_FORBIDDEN)
        
        settings_obj = SystemSetting.get_settings()
        data = request.data
        
        if "packages_enabled" in data:
            settings_obj.packages_enabled = data["packages_enabled"]
        if "custom_selection_enabled" in data:
            settings_obj.custom_selection_enabled = data["custom_selection_enabled"]
        if "discount_cap" in data:
            settings_obj.discount_cap = data["discount_cap"]
            
        settings_obj.save()
        print(f"DEBUG: Settings saved successfully. New Discount Cap: {settings_obj.discount_cap}")
        return Response({"detail": "تم حفظ الإعدادات بنجاح في قاعدة البيانات."})


from .permissions import CanChangeUserPermissions, CanViewObjectList


# ===========================================================================
# ViewSet لعرض جميع الصلاحيات المتاحة
# ===========================================================================
class PermissionViewSet(viewsets.ReadOnlyModelViewSet):
    serializer_class = PermissionSerializer
    permission_classes = [IsAuthenticated] # Allow any authenticated user to see the list of permissions
    pagination_class = None # Disable pagination for this viewset

    def get_queryset(self):
        # Filter permissions to only include those from the 'print' app
        return Permission.objects.filter(content_type__app_label='print').select_related('content_type').order_by('content_type__model', 'codename')


# ===========================================================================
# View لإدارة تسجيل الخروج (Logout)
# ===========================================================================
class LogoutView(APIView):
    authentication_classes = [JWTAuthentication]
    permission_classes = [IsAuthenticated]

    def post(self, request):
        try:
            # Logout with simple-jwt requires blacklisting the refresh token
            # The frontend should send the refresh token in the body
            refresh_token = request.data.get("refresh")
            if not refresh_token:
                return Response({"detail": _("Refresh token is required.")}, status=status.HTTP_400_BAD_REQUEST)
            
            from rest_framework_simplejwt.tokens import RefreshToken
            token = RefreshToken(refresh_token)
            token.blacklist()
            
            return Response(status=status.HTTP_204_NO_CONTENT)
        except Exception as e:
            return Response({'detail': str(e)}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

# ===========================================================================
# View لبيانات المستخدم الحالي (CurrentUserView) - مفصولة عن UserViewSet
# ===========================================================================
class CurrentUserView(APIView):
    authentication_classes = [JWTAuthentication]
    permission_classes = [IsAuthenticated]

    def get(self, request):
        serializer = UserSerializer(request.user)
        return Response(serializer.data)


import base64
import os

def _generate_report_synchronously(user, report_params):
    language = report_params.get('language', 'en')
    translation.activate(language)

    # Manual translations for Arabic
    ar_translations = {
        "Print Jobs Details Report": "تقرير تفاصيل مهام الطباعة",
        "Photo Sessions Details Report": "تقرير تفاصيل جلسات التصوير",
        "Financial Cashflow Report": "تقرير حركة الخزينة والمصروفات",
        "Reason": "السبب",
        "Method": "الطريقة",
        "Type": "النوع",
        "Income": "إيرادات",
        "Expense": "مصروفات",
        "Net Cash": "صافي الخزينة",
        "ID": "المعرف",
        "Receipt Number": "رقم الإيصال",
        "Client Name": "اسم العميل",
        "Total Amount": "المبلغ الإجمالي",
        "Paid Amount": "المبلغ المدفوع",
        "Remaining Amount": "المبلغ المتبقي",
        "Status": "الحالة",
        "Created At": "تاريخ الإنشاء",
        "Issued By": "صادر بواسطة",
        "Photographer": "المصور",
        "Package": "الباقة",
        "Session Date": "تاريخ الجلسة",
        "Report Statistics": "إحصائيات التقرير",
        "Totals": "المجاميع",
        "Total Income": "إجمالي الدخل",
        "Total Remaining": "إجمالي المتبقي",
        "Issued By Counts": "عدد الإصدارات حسب المستخدم",
        "User": "المستخدم",
        "Count": "العدد",
        "Photographer Counts": "عدد الجلسات حسب المصور",
        "Package Counts": "عدد الجلسات حسب الباقة",
        "Generated by": "تم إنشاؤه بواسطة",
        "on": "في",
    }

    def get_translation(text):
        if language == 'ar':
            return ar_translations.get(text, text)
        return text

    try:
        report_type = report_params.get('report_type')
        start_date = report_params.get('start_date')
        end_date = report_params.get('end_date')
        output_format = report_params.get('output_format', 'pdf')

        filters = Q(created_at__date__range=(start_date, end_date))

        if 'status' in report_params and report_params['status']:
            filters &= Q(status__in=report_params['status'])
        if 'client_ids' in report_params and report_params['client_ids']:
            filters &= Q(client__id__in=report_params['client_ids'])

        report_data = []
        report_title = ""
        file_name = f"report_{report_type}_{start_date.strftime('%Y-%m-%d')}_to_{end_date.strftime('%Y-%m-%d')}"

        if report_type == 'print_jobs_details':
            report_title = get_translation("Print Jobs Details Report")
            queryset = PrintJob.objects.filter(filters).select_related('client', 'issued_by').order_by('-created_at')
            for job in queryset:
                report_data.append({
                    get_translation('ID'): job.id,
                    get_translation('Receipt Number'): job.receipt_number,
                    get_translation('Client Name'): job.client.name,
                    get_translation('Total Amount'): float(job.total_amount),
                    get_translation('Paid Amount'): float(job.paid_amount),
                    get_translation('Remaining Amount'): float(job.remaining_amount),
                    get_translation('Status'): job.get_status_display(),
                    get_translation('Created At'): job.created_at.strftime('%Y-%m-%d %H:%M'),
                    get_translation('Issued By'): job.issued_by.username,
                })
            
        elif report_type == 'photo_sessions_details':
            report_title = get_translation("Photo Sessions Details Report")
            queryset = PhotoSession.objects.filter(filters).select_related('client', 'photographer', 'package', 'issued_by').order_by('-created_at')
            for session in queryset:
                report_data.append({
                    get_translation('ID'): session.id,
                    get_translation('Receipt Number'): session.receipt_number,
                    get_translation('Client Name'): session.client.name,
                    get_translation('Photographer'): session.photographer.name if session.photographer else 'N/A',
                    get_translation('Package'): session.package.name if session.package else 'N/A',
                    get_translation('Total Amount'): float(session.total_amount),
                    get_translation('Paid Amount'): float(session.paid_amount),
                    get_translation('Remaining Amount'): float(session.remaining_amount),
                    get_translation('Status'): session.get_status_display(),
                    get_translation('Session Date'): session.session_date.strftime('%Y-%m-%d'),
                    get_translation('Created At'): session.created_at.strftime('%Y-%m-%d %H:%M'),
                    get_translation('Issued By'): session.issued_by.username,
                })

        elif report_type == 'financial_cashflow':
            report_title = get_translation("Financial Cashflow Report")
            user_id = report_params.get('user_id')
            
            # 1. جلب الإيرادات (إيصالات الدفع)
            receipt_filters = Q(date_issued__date__range=(start_date, end_date))
            if user_id: receipt_filters &= Q(issued_by_id=user_id)
            
            receipts = PaymentReceipt.objects.filter(receipt_filters).select_related('issued_by')
            for r in receipts:
                report_data.append({
                    get_translation('Created At'): r.date_issued.strftime('%Y-%m-%d %H:%M'),
                    get_translation('Type'): get_translation('Income'),
                    get_translation('User'): r.issued_by.username if r.issued_by else 'N/A',
                    get_translation('Method'): r.payment_method,
                    get_translation('Reason'): f"إيصال #{r.receipt_number}",
                    get_translation('Paid Amount'): float(r.paid_amount),
                })
            
            # 2. جلب المصروفات
            expense_filters = Q(created_at__date__range=(start_date, end_date))
            if user_id: expense_filters &= Q(user_id=user_id)
            
            expenses = Expense.objects.filter(expense_filters).select_related('user')
            for e in expenses:
                report_data.append({
                    get_translation('Created At'): e.created_at.strftime('%Y-%m-%d %H:%M'),
                    get_translation('Type'): get_translation('Expense'),
                    get_translation('User'): e.user.username if e.user else 'N/A',
                    get_translation('Method'): e.payment_method,
                    get_translation('Reason'): e.reason,
                    get_translation('Paid Amount'): -float(e.amount), # المصروفات بالسالب في الحسابات
                })

        if not report_data:
            return None, None, None

        # Summary Calculation
        report_summary = {}
        if report_data:
            issued_by_list = [row[get_translation('Issued By')] for row in report_data if get_translation('Issued By') in row]
            total_income = sum(row[get_translation('Total Amount')] for row in report_data if get_translation('Total Amount') in row)
            total_remaining = sum(row[get_translation('Remaining Amount')] for row in report_data if get_translation('Remaining Amount') in row)
            
            report_summary = {
                'issued_by_counts': dict(Counter(issued_by_list)),
                'total_income': total_income,
                'total_remaining': total_remaining,
                'summary_title': get_translation('Report Statistics'),
                'totals_title': get_translation('Totals'),
                'total_income_label': get_translation('Total Income'),
                'total_remaining_label': get_translation('Total Remaining'),
                'issued_by_counts_title': get_translation('Issued By Counts'),
                'user_header': get_translation('User'),
                'count_header': get_translation('Count'),
            }

            if report_type == 'photo_sessions_details':
                photographers = [row[get_translation('Photographer')] for row in report_data if get_translation('Photographer') in row]
                packages = [row[get_translation('Package')] for row in report_data if get_translation('Package') in row]
                report_summary['photographer_counts'] = dict(Counter(photographers))
                report_summary['package_counts'] = dict(Counter(packages))
                report_summary['photographer_counts_title'] = get_translation('Photographer Counts')
                report_summary['photographer_header'] = get_translation('Photographer')
                report_summary['package_counts_title'] = get_translation('Package Counts')
                report_summary['package_header'] = get_translation('Package')

        df = pd.DataFrame(report_data)
        
        if output_format == 'csv':
            csv_buffer = BytesIO()
            df.to_csv(csv_buffer, index=False, encoding='utf-8-sig')
            csv_buffer.seek(0)
            return csv_buffer.getvalue(), 'text/csv', f"{file_name}.csv"

        elif output_format == 'excel':
            excel_buffer = BytesIO()
            df.to_excel(excel_buffer, index=False, engine='openpyxl')
            excel_buffer.seek(0)
            return excel_buffer.getvalue(), 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', f"{file_name}.xlsx"

        elif output_format == 'pdf':
            generation_timestamp = timezone.now().strftime('%Y-%m-%d %H:%M')

            # Embed logo
            logo_data_uri = None
            try:
                logo_path = os.path.join(settings.BASE_DIR, 'print', 'static', 'images', 'logo.png')
                with open(logo_path, "rb") as image_file:
                    encoded_string = base64.b64encode(image_file.read()).decode('utf-8')
                logo_data_uri = f"data:image/png;base64,{encoded_string}"
            except FileNotFoundError:
                pass # Logo will be missing, but report generation won't fail

            context = {
                'report_data': report_data, 
                'report_title': report_title, 
                'user': user,
                'report_summary': report_summary,
                'generated_by_label': get_translation('Generated by'),
                'on_label': get_translation('on'),
                'generation_timestamp': generation_timestamp,
                'logo_data_uri': logo_data_uri,
            }
            html_string = render_to_string('report_template.html', context)
            pdf_file = HTML(string=html_string).write_pdf()
            return pdf_file, 'application/pdf', f"{file_name}.pdf"
        
        return None, None, None
    finally:
        translation.deactivate()

# ===========================================================================
# View لتوليد التقارير (ReportGenerationView)
# ===========================================================================
from rest_framework import serializers # Import serializers for validation

class ReportGenerationView(APIView):
    authentication_classes = [JWTAuthentication]
    permission_classes = [IsAuthenticated]

    class ReportParametersSerializer(serializers.Serializer):
        report_type = serializers.CharField(required=True)
        start_date = serializers.DateField(required=True)
        end_date = serializers.DateField(required=True)
        output_format = serializers.ChoiceField(choices=['pdf', 'excel', 'csv'], required=True)
        # Optional filters - strictly optional
        status = serializers.ListField(child=serializers.CharField(), required=False, allow_null=True)
        client_ids = serializers.ListField(child=serializers.IntegerField(), required=False, allow_null=True)
        photographer_ids = serializers.ListField(child=serializers.IntegerField(), required=False, allow_null=True)
        payment_status = serializers.ListField(child=serializers.CharField(), required=False, allow_null=True)
        language = serializers.CharField(required=False, default='ar')
        user_id = serializers.IntegerField(required=False, allow_null=True)
        # Add more fields as needed based on the detailed parameters

    def post(self, request, *args, **kwargs):
        print(f"DEBUG: RAW Request Data received: {request.data}")
        serializer = self.ReportParametersSerializer(data=request.data)
        if not serializer.is_valid():
            print(f"DEBUG: Validation FAILED! Errors: {serializer.errors}")
            return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)
        
        print("DEBUG: Validation SUCCESS!")
        report_params = serializer.validated_data
        user = request.user

        file_content, content_type, filename = _generate_report_synchronously(user, report_params)

        if file_content is None:
            return Response({'detail': _('فشل توليد التقرير أو لا توجد بيانات.')}, status=status.HTTP_400_BAD_REQUEST)

        response = HttpResponse(file_content, content_type=content_type)
        response['Content-Disposition'] = f'attachment; filename="{filename}"'
        return response


# ===========================================================================
# ViewSet للمستخدمين (Users) - تم التعديل لصلاحيات أكثر مرونة
# ===========================================================================
class UserViewSet(viewsets.ModelViewSet):
    queryset = User.objects.all().select_related('profile').order_by('username')
    serializer_class = UserSerializer
    permission_classes = [IsAuthenticated, DjangoModelPermissions]

    def get_queryset(self):
        # Allow users with 'print.view_user_list' to see all users
        if self.request.user.has_perm('print.view_user_list'):
            return User.objects.all().select_related('profile').order_by('username')
        # Otherwise, users can only see their own profile
        return User.objects.filter(id=self.request.user.id).select_related('profile')

    def perform_create(self, serializer):
        roles_data = self.request.data.get('roles', [])
        # If trying to assign 'manager' role, check for 'print.change_user_roles' permission
        if 'manager' in roles_data and not self.request.user.has_perm('print.change_user_roles'):
            raise serializers.ValidationError({"detail": _("ليس لديك صلاحية لإنشاء مستخدم بدور مدير.")})
        serializer.save()

    def perform_update(self, serializer):
        # Check if the user is trying to update another user and if they have permission
        if self.get_object() != self.request.user and not self.request.user.has_perm('print.change_user_roles'):
            raise serializers.ValidationError({"detail": _("ليس لديك صلاحية لتعديل مستخدمين آخرين.")})

        if 'roles' in self.request.data:
            new_roles = self.request.data['roles']
            current_user_profile = self.get_object().profile if hasattr(self.get_object(), 'profile') else None
            current_user_roles = [role.name for role in current_user_profile.roles.all()] if current_user_profile else []

            # If not authorized to change roles, ensure no roles are changed
            if not self.request.user.has_perm('print.change_user_roles'):
                if set(new_roles) != set(current_user_roles):
                    raise serializers.ValidationError({"detail": _("ليس لديك صلاحية لتغيير دور المستخدم.")})
            else:
                # If the user is trying to remove their own manager role, ensure at least one manager remains
                if self.get_object() == self.request.user and 'manager' not in new_roles:
                    if User.objects.filter(profile__roles__name='manager').count() <= 1:
                        raise serializers.ValidationError({"detail": _("يجب أن يكون هناك مدير واحد على الأقل في النظام.")})
        serializer.save()

    def perform_destroy(self, instance):
        # Ensure at least one manager remains if trying to delete a manager
        if hasattr(instance, 'profile') and instance.profile.roles.filter(name='manager').exists():
            if User.objects.filter(profile__roles__name='manager').count() <= 1:
                raise serializers.ValidationError({"detail": _("لا يمكن حذف المدير الأخير في النظام.")})
        instance.delete()

# ===========================================================================
# ViewSet للعملاء
# ===========================================================================
class ClientViewSet(viewsets.ModelViewSet):
    queryset = Client.objects.all()
    serializer_class = ClientSerializer
    permission_classes = [IsAuthenticated, DjangoModelPermissions]
    filterset_fields = ['name', 'phone', 'email']

    def get_queryset(self):
        if self.request.user.has_perm('print.view_client'):
            queryset = super().get_queryset()

            search_term = self.request.query_params.get('search', None)
            if search_term:
                queryset = queryset.filter(
                    Q(name__icontains=search_term) |
                    Q(phone__icontains=search_term) |
                    Q(email__icontains=search_term)
                )
            return queryset
        return Client.objects.none() # Return empty if no permission

    def perform_create(self, serializer):
        serializer.save()

    def perform_update(self, serializer):
        serializer.save()

    def perform_destroy(self, instance):
        instance.delete()

    @action(detail=True, methods=['get'])
    def printjobs(self, request, pk=None):
        if not self.request.user.has_perm('print.view_printjob'):
            return Response({'detail': _('ليس لديك صلاحية لعرض طلبات الطباعة.')}, status=status.HTTP_403_FORBIDDEN)
        client = self.get_object()
        print_jobs = client.print_jobs.all()
        serializer = PrintJobSerializer(print_jobs, many=True)
        return Response(serializer.data)

    @action(detail=True, methods=['get'])
    def receipts(self, request, pk=None):
        if not self.request.user.has_perm('print.view_paymentreceipt'):
            return Response({'detail': _('ليس لديك صلاحية لعرض الإيصالات.')}, status=status.HTTP_403_FORBIDDEN)
        client = self.get_object()
        receipts = PaymentReceipt.objects.filter(Q(printing__client=client) | Q(photography_session__client=client))\
                               .select_related('printing', 'photography_session')\
                               .distinct().order_by('-date_issued')
        serializer = PaymentReceiptSerializer(receipts, many=True)
        return Response(serializer.data)

    @action(detail=True, methods=['get'], url_path='photosessions')
    def photosessions(self, request, pk=None):
        if not self.request.user.has_perm('print.view_photosession'):
            return Response({'detail': _('ليس لديك صلاحية لعرض جلسات التصوير.')}, status=status.HTTP_403_FORBIDDEN)
        client = self.get_object()
        photo_sessions = client.photo_sessions.all().order_by('-created_at')
        serializer = PhotoSessionSerializer(photo_sessions, many=True)
        return Response(serializer.data)

    @action(detail=True, methods=['get'], url_path='total-remaining-amount-combined')
    def total_remaining_amount_combined(self, request, pk=None):
        if not self.request.user.has_perm('print.view_client'): # Or a more specific permission for reports
            return Response({'detail': _('ليس لديك صلاحية لعرض ملخص المبالغ.')}, status=status.HTTP_403_FORBIDDEN)
        client = self.get_object()
        total_remaining_print_jobs = sum(job.remaining_amount for job in client.print_jobs.all())
        total_remaining_photo_sessions = sum(session.remaining_amount for session in client.photo_sessions.all())
        total_combined_remaining = total_remaining_print_jobs + total_remaining_photo_sessions
        return Response({'total_remaining_amount': total_combined_remaining})

# ===========================================================================
# ViewSet لعناصر طلب الطباعة (جديد)
# ===========================================================================
class PrintJobItemViewSet(viewsets.ModelViewSet):
    queryset = PrintJobItem.objects.all().select_related('print_job')
    serializer_class = PrintJobItemSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        # Allow users to view items only for print jobs they can access
        if self.request.user.has_perm('print.view_printjobitem'):
            return super().get_queryset()
        return PrintJobItem.objects.none()

    def perform_create(self, serializer):
        if not self.request.user.has_perm('print.add_printjobitem'):
            raise serializers.ValidationError({"detail": _("ليس لديك صلاحية لإنشاء عناصر طلبات طباعة.")}) # Changed from "ليس لديك صلاحية لإنشاء عناصر طلبات طباعة." to "ليس لديك صلاحية لإنشاء عناصر طلبات طباعة."
        serializer.save()

    def perform_update(self, serializer):
        if not self.request.user.has_perm('print.change_printjobitem'):
            raise serializers.ValidationError({"detail": _("ليس لديك صلاحية لتعديل عناصر طلبات الطباعة.")}) # Changed from "ليس لديك صلاحية لتعديل عناصر طلبات الطباعة." to "ليس لديك صلاحية لتعديل عناصر طلبات الطباعة."
        serializer.save()

    def perform_destroy(self, instance):
        if not self.request.user.has_perm('print.delete_printjobitem'):
            raise serializers.ValidationError({"detail": _("ليس لديك صلاحية لحذف عناصر طلبات الطباعة.")}) # Changed from "ليس لديك صلاحية لحذف عناصر طلبات الطباعة." to "ليس لديك صلاحية لحذف عناصر طلبات الطباعة."
        instance.delete()

# ===========================================================================
# ViewSet لطلبات الطباعة
# ===========================================================================
class PrintJobViewSet(viewsets.ModelViewSet):
    queryset = PrintJob.objects.all().select_related('client', 'issued_by').prefetch_related('items').order_by('-created_at')
    serializer_class = PrintJobSerializer
    permission_classes = [IsAuthenticated, DjangoModelPermissions]
    filterset_fields = ['status', 'client__name', 'receipt_number'] # Removed print_type and size

    def get_queryset(self):
        queryset = super().get_queryset()
        search_term = self.request.query_params.get('search', None)
        if search_term:
            queryset = queryset.filter(
                Q(receipt_number__icontains=search_term) |
                Q(client__name__icontains=search_term) |
                Q(notes__icontains=search_term)
            )
        return queryset

    def perform_create(self, serializer):
        # The serializer's create method now handles nested items and initial saving
        print_job = serializer.save(issued_by=self.request.user)

        # Refresh the print_job instance from the database to ensure properties are up-to-date
        print_job.refresh_from_db()

        # Initial payment handling (if any)
        initial_paid_amount = Decimal(str(self.request.data.get('paid_amount', 0))) # Get paid_amount from request data
        
        # Ensure initial_paid_amount does not exceed total_amount
        if initial_paid_amount > print_job.total_amount:
            initial_paid_amount = print_job.total_amount

        if initial_paid_amount > 0:
            PaymentReceipt.objects.create(
                receipt_type='printing',
                printing=print_job,
                total_amount=initial_paid_amount, # Set total_amount of receipt to initial_paid_amount
                paid_amount=initial_paid_amount,
                payment_method=self.request.data.get('payment_method', 'cash'), # Dynamically get payment_method
                notes='دفعة أولية عند إنشاء طلب الطباعة',
                issued_by=self.request.user
            )


    def perform_update(self, serializer):
        # The serializer's update method now handles nested items
        serializer.save()

    def perform_destroy(self, instance):
        instance.delete()

    @action(detail=True, methods=['post'], url_path='add-payment')
    def add_payment(self, request, pk=None):
        if not self.request.user.has_perm('print.add_paymentreceipt'):
            return Response({'detail': _('ليس لديك صلاحية لإضافة دفعات.')}, status=status.HTTP_403_FORBIDDEN)
        print_job = self.get_object()
        amount = request.data.get('amount')
        payment_method = request.data.get('payment_method', 'cash')
        notes = request.data.get('notes', '')

        if not amount or not isinstance(amount, (int, float, str)) or Decimal(str(amount)) <= 0:
            return Response({'detail': _('مبلغ الدفعة مطلوب ويجب أن يكون رقماً موجباً.')}, status=status.HTTP_400_BAD_REQUEST)

        amount = Decimal(str(amount))

        if amount > print_job.remaining_amount:
            return Response({'detail': _('المبلغ المدفوع ({amount}) يتجاوز المبلغ المتبقي ({remaining_amount}).').format(amount=amount, remaining_amount=print_job.remaining_amount)}, status=status.HTTP_400_BAD_REQUEST)

        try:
            PaymentReceipt.objects.create(
                receipt_type='printing',
                printing=print_job,
                total_amount=print_job.total_amount,
                paid_amount=amount,
                payment_method=payment_method,
                notes=notes,
                issued_by=request.user
            )

            # The paid_amount on PrintJob is now a property, so no need to update it directly
            # print_job.paid_amount += amount 
            if print_job.remaining_amount <= 0: # Check remaining_amount after new payment
                print_job.financial_status = 'completed' # Changed from 'paid' to 'completed'
            print_job.save() # Save to trigger financial_status update

            return Response({'detail': _('تمت إضافة الدفعة بنجاح.'), 'new_paid_amount': print_job.paid_amount}, status=status.HTTP_201_CREATED)
        except Exception as e:
            return Response({'detail': str(e)}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

    @action(detail=True, methods=['get'], url_path='payment-receipts')
    def payment_receipts_list(self, request, pk=None):
        print_job = self.get_object()
        receipts = print_job.payment_receipts.all().order_by('-date_issued')
        serializer = PaymentReceiptSerializer(receipts, many=True)
        return Response(serializer.data)

    @action(detail=True, methods=['post'], url_path='update-status')
    def update_status(self, request, pk=None):
        print_job = self.get_object()
        new_status = request.data.get('status')

        if not new_status:
            return Response({'detail': _('New status is required.')}, status=status.HTTP_400_BAD_REQUEST)

        # Validate new_status against STATUS_CHOICES
        valid_statuses = [choice[0] for choice in PrintJob.STATUS_CHOICES]
        if new_status not in valid_statuses:
            return Response({'detail': _('Invalid status provided.')}, status=status.HTTP_400_BAD_REQUEST)

        # Check permissions for status change
        if not self.request.user.has_perm('print.change_printjob'):
             return Response({'detail': _('ليس لديك صلاحية لتغيير حالة طلب الطباعة.')}, status=status.HTTP_403_FORBIDDEN)

        print_job.status = new_status
        print_job.save() # This will trigger the signal

        serializer = self.get_serializer(print_job)
        return Response(serializer.data)

    @action(detail=True, methods=['get'], url_path='generate-final-invoice')
    def generate_final_invoice(self, request, pk=None):
        if not self.request.user.has_perm('print.view_printjob'):
            return Response({'detail': _('ليس لديك صلاحية لإنشاء الفواتير.')}, status=status.HTTP_403_FORBIDDEN)
        print_job = self.get_object()
        if print_job.remaining_amount > 0:
            return Response({'detail': _('لا يمكن إنشاء فاتورة نهائية قبل دفع المبلغ بالكامل.')}, status=status.HTTP_400_BAD_REQUEST)

        pdf_file = generate_print_invoice_pdf_task(print_job.id)
        if pdf_file:
            response = HttpResponse(pdf_file, content_type='application/pdf')
            filename = f"فاتورة_طباعة_{print_job.receipt_number}.pdf"
            response['Content-Disposition'] = f'attachment; filename="{filename}"'
            return response
        return Response({'detail': _('فشل إنشاء الفاتورة.')}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

    @action(detail=True, methods=['post'], url_path='generate-delivery-label')
    def generate_delivery_label(self, request, pk=None):
        print_job = self.get_object()
        # Expecting recipient_name, recipient_phone, delivery_method, is_fragile from request.data
        override_data = request.data
        pdf_file = generate_delivery_label_pdf_task(print_job.id, override_data)
        if pdf_file:
            response = HttpResponse(pdf_file, content_type='application/pdf')
            filename = f"DeliveryLabel_{print_job.receipt_number}.pdf"
            response['Content-Disposition'] = f'attachment; filename="{filename}"'
            return response
        return Response({"detail": "فشل في إنشاء بطاقة التسليم."}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


class ExpenseViewSet(viewsets.ModelViewSet):
    queryset = Expense.objects.all().order_by('-created_at')
    serializer_class = ExpenseSerializer
    permission_classes = [IsAuthenticated]

    def perform_create(self, serializer):
        serializer.save(user=self.request.user)

# ===========================================================================
# ViewSet لإيصالات الدفع
# ===========================================================================
class PaymentReceiptViewSet(viewsets.ModelViewSet):
    queryset = PaymentReceipt.objects.all().select_related('printing', 'photography_session', 'issued_by').order_by('-date_issued')
    serializer_class = PaymentReceiptSerializer
    permission_classes = [IsAuthenticated]
    filterset_fields = ['receipt_type', 'payment_method', 'issued_by__username', 'receipt_number']

    def perform_create(self, serializer):
        if not self.request.user.has_perm('print.add_paymentreceipt'):
            raise serializers.ValidationError({"detail": _("ليس لديك صلاحية لإنشاء إيصالات دفع.")}) # Changed from "ليس لديك صلاحية لإنشاء إيصالات دفع." to "ليس لديك صلاحية لإنشاء إيصالات دفع."
        serializer.save(issued_by=self.request.user)

    def perform_update(self, serializer):
        if not self.request.user.has_perm('print.change_paymentreceipt'):
            raise serializers.ValidationError({"detail": _("ليس لديك صلاحية لتعديل إيصالات الدفع.")}) # Changed from "ليس لديك صلاحية لتعديل إيصالات الدفع." to "ليس لديك صلاحية لتعديل إيصالات الدفع."
        serializer.save()

    def perform_destroy(self, instance):
        if not self.request.user.has_perm('print.delete_paymentreceipt'):
            raise serializers.ValidationError({"detail": _("ليس لديك صلاحية لحذف إيصالات الدفع.")}) # Changed from "ليس لديك صلاحية لحذف إيصالات الدفع." to "ليس لديك صلاحية لحذف إيصالات الدفع."
        instance.delete()

    @action(detail=True, methods=['get'], url_path='generate-pdf-receipt')
    def generate_pdf_receipt(self, request, pk=None):
        if not self.request.user.has_perm('print.view_paymentreceipt'):
            return Response({'detail': _('ليس لديك صلاحية لعرض إيصالات الدفع.')}, status=status.HTTP_403_FORBIDDEN)
        receipt = self.get_object()

        pdf_file = generate_payment_receipt_pdf_task(receipt.id)
        if pdf_file:
            response = HttpResponse(pdf_file, content_type='application/pdf')
            filename = ""
            if receipt.receipt_type == 'printing' and receipt.printing:
                filename = f"ايصال_دفعة_طباعة_{receipt.receipt_number}.pdf"
            elif receipt.receipt_type == 'photography' and receipt.photography_session:
                filename = f"ايصال_دفعة_تصوير_{receipt.receipt_number}.pdf"
            else:
                filename = f"ايصال_دفعة_{receipt.receipt_number}.pdf" # Fallback
            response['Content-Disposition'] = f'attachment; filename="{filename}"'
            return response
        return Response({'detail': _('فشل إنشاء الإيصال.')}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

# ===========================================================================
# ViewSet لباقات التصوير
# ===========================================================================
class PhotographyPackageViewSet(viewsets.ModelViewSet):
    queryset = PhotographyPackage.objects.all().order_by('price')
    serializer_class = PhotographyPackageSerializer
    permission_classes = [IsAuthenticated, DjangoModelPermissions]
    
    # get_queryset method is no longer needed for permission filtering as DjangoModelPermissions handles it

    def perform_create(self, serializer):
        serializer.save()

    def perform_update(self, serializer):
        serializer.save()

    def perform_destroy(self, instance):
        instance.delete()


# ===========================================================================
# ViewSet للمصورين
# ===========================================================================
class PhotographerViewSet(viewsets.ModelViewSet):
    queryset = Photographer.objects.all().order_by('name')
    serializer_class = PhotographerSerializer
    permission_classes = [IsAuthenticated, DjangoModelPermissions]


# ===========================================================================
# ViewSet لجلسات التصوير
# ===========================================================================
class PhotoSessionViewSet(viewsets.ModelViewSet):
    queryset = PhotoSession.objects.all().select_related('client', 'package', 'photographer', 'issued_by').order_by('-created_at')
    serializer_class = PhotoSessionSerializer
    permission_classes = [IsAuthenticated, DjangoModelPermissions]
    filterset_fields = ['status', 'client__name', 'package__name', 'photographer__name', 'receipt_number', 'session_date']

    def get_queryset(self):
        queryset = super().get_queryset()
        search_term = self.request.query_params.get('search', None)
        if search_term:
            queryset = queryset.filter(
                Q(receipt_number__icontains=search_term) |
                Q(client__name__icontains=search_term) |
                Q(location__icontains=search_term) |
                Q(notes__icontains=search_term)
            )
        return queryset

    @action(detail=False, methods=['post'], url_path='quick-passport-sale')
    def quick_passport_sale(self, request):
        data = request.data
        name = data.get('client_name', 'عميل نقدي')
        phone = data.get('client_phone', '0000000000')
        gender = data.get('gender')
        
        # جلب أو إنشاء عميل
        client, created = Client.objects.get_or_create(
            name=name,
            defaults={'phone': phone, 'gender': gender}
        )
        if not created:
            client.phone = phone
            client.gender = gender
            client.save()
        
        amount = Decimal(str(data.get('amount', 50)))
        
        photo_session = PhotoSession.objects.create(
            client=client,
            total_amount=amount,
            status='delivered',
            issued_by=request.user,
            session_date=datetime.now().date()
        )
        
        PaymentReceipt.objects.create(
            receipt_type='photography',
            photography_session=photo_session,
            paid_amount=amount,
            total_amount=amount,
            payment_method=data.get('payment_method', 'cash'),
            issued_by=request.user
        )
        
        photo_session.update_financial_status()
        return Response({"detail": "تم تسجيل الباسبورت بنجاح."})

    def perform_create(self, serializer):
        photo_session = serializer.save(issued_by=self.request.user)
        photo_session.refresh_from_db()
        photo_session.update_financial_status()

    @action(detail=True, methods=['post'], url_path='add-payment')
    def add_payment(self, request, pk=None):
        if not self.request.user.has_perm('print.add_paymentreceipt'):
            return Response({'detail': _('ليس لديك صلاحية لإضافة دفعات.')}, status=status.HTTP_403_FORBIDDEN)
        photo_session = self.get_object()
        amount = request.data.get('amount')
        payment_method = request.data.get('payment_method', 'cash')
        notes = request.data.get('notes', '')

        if not amount or not isinstance(amount, (int, float, str)) or Decimal(str(amount)) <= 0:
            return Response({'detail': _('مبلغ الدفعة مطلوب ويجب أن يكون رقماً موجباً.')}, status=status.HTTP_400_BAD_REQUEST)

        amount = Decimal(str(amount))

        if amount > photo_session.remaining_amount:
            return Response({'detail': _('المبلغ المدفوع ({amount}) يتجاوز المبلغ المتبقي ({remaining_amount}).').format(amount=amount, remaining_amount=photo_session.remaining_amount)}, status=status.HTTP_400_BAD_REQUEST)

        try:
            PaymentReceipt.objects.create(
                receipt_type='photography',
                photography_session=photo_session,
                total_amount=photo_session.total_amount,
                paid_amount=amount,
                payment_method=payment_method,
                issued_by=self.request.user
            )
            photo_session.refresh_from_db()
            return Response({'detail': _('تمت إضافة الدفعة بنجاح.'), 'new_paid_amount': photo_session.paid_amount}, status=status.HTTP_201_CREATED)
        except Exception as e:
            return Response({'detail': str(e)}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

    @action(detail=True, methods=['get'], url_path='payment-receipts')
    def payment_receipts_list(self, request, pk=None):
        photo_session = self.get_object()
        receipts = photo_session.payment_receipts.all().order_by('-date_issued')
        serializer = PaymentReceiptSerializer(receipts, many=True)
        return Response(serializer.data)

    @action(detail=True, methods=['get'], url_path='generate-booking-receipt')
    def generate_booking_receipt(self, request, pk=None):
        if not self.request.user.has_perm('print.view_photosession'):
            return Response({'detail': _('ليس لديك صلاحية لإنشاء إيصالات الحجز.')}, status=status.HTTP_403_FORBIDDEN)
        photo_session = self.get_object()
        try:
            pdf_file = generate_photo_booking_receipt_pdf_task(photo_session.id)
            if pdf_file:
                response = HttpResponse(pdf_file, content_type='application/pdf')
                filename = f"ايصال_حجز_تصوير_{photo_session.receipt_number}.pdf"
                response['Content-Disposition'] = f'attachment; filename="{filename}"'
                return response
            return Response({'detail': _('فشل إنشاء الإيصال.')}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)
        except Exception as e:
            return Response({'detail': str(e)}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

    @action(detail=True, methods=['get'], url_path='generate-final-invoice')
    def generate_final_invoice(self, request, pk=None):
        if not self.request.user.has_perm('print.view_photosession'):
            return Response({'detail': _('ليس لديك صلاحية لإنشاء الفواتير.')}, status=status.HTTP_403_FORBIDDEN)
        photo_session = self.get_object()
        try:
            pdf_file = generate_photo_invoice_pdf_task(photo_session.id)
            if pdf_file:
                response = HttpResponse(pdf_file, content_type='application/pdf')
                filename = f"فاتورة_تصوير_{photo_session.receipt_number}.pdf"
                response['Content-Disposition'] = f'attachment; filename="{filename}"'
                return response
            return Response({'detail': _('فشل إنشاء الفاتورة.')}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)
        except Exception as e:
            return Response({'detail': str(e)}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

    @action(detail=True, methods=['patch'], url_path='update-status', permission_classes=[IsAuthenticated])
    def update_status(self, request, pk=None):
        photo_session = self.get_object()
        new_status = request.data.get('status')
        if new_status in dict(PhotoSession.STATUS_CHOICES):
            photo_session.status = new_status
            photo_session.save()
            return Response({'status': photo_session.status})
        return Response({'detail': 'Invalid status'}, status=status.HTTP_400_BAD_REQUEST)

    @action(detail=True, methods=['post'], url_path='add-payment')
    def add_payment(self, request, pk=None):
        photo_session = self.get_object()
        amount = Decimal(str(request.data.get('amount', 0)))
        PaymentReceipt.objects.create(
            receipt_type='photography', photography_session=photo_session,
            total_amount=photo_session.total_amount, paid_amount=amount,
            payment_method=request.data.get('payment_method', 'cash'),
            issued_by=request.user
        )
        photo_session.refresh_from_db()
        photo_session.update_financial_status()
        return Response({'detail': 'تمت إضافة الدفعة بنجاح.'})

    @action(detail=True, methods=['get'], url_path='payment-receipts')
    def payment_receipts_list(self, request, pk=None):
        photo_session = self.get_object()
        receipts = photo_session.payment_receipts.all().order_by('-date_issued')
        serializer = PaymentReceiptSerializer(receipts, many=True)
        return Response(serializer.data)

    @action(detail=True, methods=['get'], url_path='generate-booking-receipt')
    def generate_booking_receipt(self, request, pk=None):
        photo_session = self.get_object()
        pdf_file = generate_photo_booking_receipt_pdf_task(photo_session.id)
        if pdf_file:
            response = HttpResponse(pdf_file, content_type='application/pdf')
            response['Content-Disposition'] = f'attachment; filename="Booking_{photo_session.receipt_number}.pdf"'
            return response
        return Response({'detail': 'Error'}, status=500)

    @action(detail=True, methods=['get'], url_path='generate-final-invoice')
    def generate_final_invoice(self, request, pk=None):
        photo_session = self.get_object()
        pdf_file = generate_photo_invoice_pdf_task(photo_session.id)
        if pdf_file:
            response = HttpResponse(pdf_file, content_type='application/pdf')
            response['Content-Disposition'] = f'attachment; filename="Invoice_{photo_session.receipt_number}.pdf"'
            return response
        return Response({'detail': 'Error'}, status=500)

    @action(detail=True, methods=['patch'], url_path='update-status')
    def update_status(self, request, pk=None):
        photo_session = self.get_object()
        photo_session.status = request.data.get('status', photo_session.status)
        photo_session.save()
        return Response({'status': photo_session.status})

class DailyCashBalanceView(APIView):
    permission_classes = [IsAuthenticated]
    def get(self, request):
        from django.db import models
        date_str = request.query_params.get('date', datetime.now().strftime('%Y-%m-%d'))
        clean_date_str = date_str.split('/')[0].split('?')[0]
        try:
            query_date = datetime.strptime(clean_date_str, '%Y-%m-%d').date()
        except ValueError:
            query_date = datetime.now().date()
        
        receipts = PaymentReceipt.objects.filter(date_issued__date=query_date).select_related('issued_by')
        expenses = Expense.objects.filter(created_at__date=query_date).select_related('user')
        
        cash_in = receipts.filter(payment_method='cash').aggregate(total=models.Sum('paid_amount'))['total'] or 0
        bankak_in = receipts.filter(payment_method='bankak').aggregate(total=models.Sum('paid_amount'))['total'] or 0
        cash_out = expenses.filter(payment_method='cash').aggregate(total=models.Sum('amount'))['total'] or 0
        bankak_out = expenses.filter(payment_method='bankak').aggregate(total=models.Sum('amount'))['total'] or 0

        active_users = User.objects.filter(id__in=(set(receipts.values_list('issued_by', flat=True)) | set(expenses.values_list('user', flat=True)))).values('id', 'username')
        
        return Response({
            "summary": { "cash_in": cash_in, "cash_out": cash_out, "net_cash": cash_in - cash_out, "bankak_in": bankak_in, "bankak_out": bankak_out, "net_bankak": bankak_in - bankak_out, "total_expenses": cash_out + bankak_out },
            "receipts": [{"user": r.issued_by.username if r.issued_by else 'N/A', "amount": r.paid_amount, "method": r.payment_method, "time": r.date_issued.strftime('%H:%M')} for r in receipts],
            "expenses": [{"user": e.user.username if e.user else 'N/A', "amount": e.amount, "reason": e.reason, "method": e.payment_method, "time": e.created_at.strftime('%H:%M')} for e in expenses],
            "active_users": list(active_users)
        })

class ExpenseViewSet(viewsets.ModelViewSet):
    queryset = Expense.objects.all().order_by('-created_at')
    serializer_class = ExpenseSerializer
    permission_classes = [IsAuthenticated]
    def perform_create(self, serializer): serializer.save(user=self.request.user)

class RoleViewSet(viewsets.ModelViewSet):
    queryset = Role.objects.all().order_by('name')
    serializer_class = RoleSerializer
    permission_classes = [IsAuthenticated]

    @action(detail=True, methods=['get', 'put'], url_path='permissions')
    def permissions(self, request, pk=None):
        role = self.get_object()
        group, created = Group.objects.get_or_create(name=role.name)
        if request.method == 'GET':
            serializer = PermissionSerializer(group.permissions.all(), many=True)
            return Response(serializer.data)
        elif request.method == 'PUT':
            permission_codenames = request.data.get('permissions', [])
            group.permissions.clear()
            for codename in permission_codenames:
                try:
                    app_label, codename_only = codename.split('.')
                    permission = Permission.objects.get(codename=codename_only, content_type__app_label=app_label)
                    group.permissions.add(permission)
                except: pass
            return Response({'status': 'ok'})

class ProfileViewSet(viewsets.ModelViewSet):
    queryset = Profile.objects.all().select_related('user').order_by('user__username')
    serializer_class = ProfileSerializer
    permission_classes = [IsAdminUser]

class AlertPagination(pagination.PageNumberPagination):
    page_size = 10
    page_size_query_param = 'page_size'
    max_page_size = 100

class AlertViewSet(viewsets.ModelViewSet):
    queryset = Alert.objects.all().order_by('-created_at')
    serializer_class = AlertSerializer
    pagination_class = AlertPagination
    permission_classes = [IsAuthenticated]
    def get_queryset(self): return Alert.objects.all().order_by('-created_at')

    @action(detail=True, methods=['post'], url_path='mark-as-read')
    def mark_as_read(self, request, pk=None):
        alert = self.get_object()
        alert.is_read = True
        alert.save()
        return Response(status=204)

class ImportantNoteViewSet(viewsets.ModelViewSet):
    queryset = ImportantNote.objects.all().order_by('-created_at')
    serializer_class = ImportantNoteSerializer
    permission_classes = [IsAuthenticated]
    def perform_create(self, serializer): serializer.save(user=self.request.user)

class CompanyInfoView(APIView):
    permission_classes = []
    def get(self, request):
        company_info = settings.COMPANY_INFO.copy()
        logo_data_uri = None
        try:
            logo_path = os.path.join(settings.BASE_DIR, 'print', 'static', 'images', 'logo.png')
            with open(logo_path, "rb") as image_file:
                encoded_string = base64.b64encode(image_file.read()).decode('utf-8')
            logo_data_uri = f"data:image/png;base64,{encoded_string}"
        except: pass
        company_info['LOGO_DATA_URI'] = logo_data_uri
        return Response(company_info)
