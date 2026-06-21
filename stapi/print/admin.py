# C:\Users\SAMAH\Downloads\api\stapi\print\admin.py

from django.contrib import admin
from django.contrib.auth.admin import UserAdmin as BaseUserAdmin # استيراد UserAdmin الأصلي
from django.contrib.auth.models import User
# استيراد النماذج الجديدة: PhotographyPackage, Photographer, PhotoSession
from .models import Client, PrintJob, PaymentReceipt, Profile, Role, PhotographyPackage, Photographer, PhotoSession, PrintJobItem, ImportantNote, PrintDescriptionOption, PrintTypeOption, PrintSizeOption, PrintMaterialOption

# ===========================================================================
# تسجيل النماذج في لوحة الإدارة
# ===========================================================================

admin.site.register(Role)

@admin.register(PrintDescriptionOption)
class PrintDescriptionOptionAdmin(admin.ModelAdmin):
    list_display = ('name', 'is_active', 'created_at')
    search_fields = ('name',)
    list_filter = ('is_active',)

@admin.register(PrintTypeOption)
class PrintTypeOptionAdmin(admin.ModelAdmin):
    list_display = ('name', 'is_active', 'created_at')
    search_fields = ('name',)
    list_filter = ('is_active',)

@admin.register(PrintSizeOption)
class PrintSizeOptionAdmin(admin.ModelAdmin):
    list_display = ('name', 'is_active', 'created_at')
    search_fields = ('name',)
    list_filter = ('is_active',)

@admin.register(PrintMaterialOption)
class PrintMaterialOptionAdmin(admin.ModelAdmin):
    list_display = ('name', 'is_active', 'created_at')
    search_fields = ('name',)
    list_filter = ('is_active',)

# تسجيل نموذج العميل
@admin.register(Client)
class ClientAdmin(admin.ModelAdmin):
    list_display = ('name', 'phone', 'email', 'created_at')
    search_fields = ('name', 'phone', 'email')
    list_filter = ('created_at',)
    ordering = ('-created_at',)

# تسجيل نموذج طلب الطباعة
class PrintJobItemInline(admin.TabularInline):
    model = PrintJobItem
    extra = 1 # Number of empty forms to display

@admin.register(PrintJob)
class PrintJobAdmin(admin.ModelAdmin):
    list_display = ('receipt_number', 'client', 'total_amount', 'paid_amount', 'remaining_amount', 'status', 'delivery_date', 'design_file_info', 'issued_by')
    list_filter = ('status', 'delivery_date')
    search_fields = ('receipt_number', 'client__name', 'notes', 'issued_by__username')
    raw_id_fields = ('client', 'issued_by')
    date_hierarchy = 'created_at'
    ordering = ('-created_at',)
    readonly_fields = ('remaining_amount', 'receipt_number', 'total_amount', 'paid_amount') # total_amount and paid_amount are properties now
    inlines = [PrintJobItemInline]

# تسجيل نموذج إيصال الدفع
@admin.register(PaymentReceipt)
class PaymentReceiptAdmin(admin.ModelAdmin):
    # تم إزالة 'booking' من list_display و raw_id_fields
    list_display = ('receipt_number', 'receipt_type', 'printing', 'total_amount', 'paid_amount', 'payment_method', 'issued_by', 'date_issued')
    list_filter = ('receipt_type', 'payment_method', 'date_issued')
    search_fields = ('receipt_number', 'issued_by', 'notes')
    raw_id_fields = ('printing',) # تم إزالة 'booking'
    ordering = ('-date_issued',)
    readonly_fields = ('date_issued',) # تاريخ الإصدار يتم تعيينه تلقائياً

# ===========================================================================
# تسجيل نماذج قسم التصوير الجديدة (جديد)
# ===========================================================================

@admin.register(PhotographyPackage)
class PhotographyPackageAdmin(admin.ModelAdmin):
    list_display = ('name', 'package_type', 'price', 'num_photos_digital', 'num_photos_printed', 'includes_album', 'includes_frame', 'is_active')
    search_fields = ('name', 'description')
    list_filter = ('package_type', 'is_active', 'includes_album', 'includes_frame')
    list_editable = ('price', 'is_active')
    ordering = ('name',)
    fields = (
        ('name', 'package_type'),
        ('price', 'is_active'),
        'description',
        ('num_photos_digital', 'num_photos_printed'),
        ('includes_album', 'includes_frame'),
    )

@admin.register(Photographer)
class PhotographerAdmin(admin.ModelAdmin):
    list_display = ('name', 'phone', 'email', 'specialization')
    search_fields = ('name', 'phone', 'email', 'specialization')
    ordering = ('name',)

@admin.register(PhotoSession)
class PhotoSessionAdmin(admin.ModelAdmin):
    list_display = ('receipt_number', 'client', 'package', 'photographer', 'session_date', 'total_amount', 'paid_amount', 'remaining_amount', 'status', 'issued_by')
    list_filter = ('status', 'session_date', 'package', 'photographer')
    search_fields = ('receipt_number', 'client__name', 'location', 'notes')
    raw_id_fields = ('client', 'package', 'photographer') # لتحسين الأداء
    date_hierarchy = 'session_date'
    ordering = ('-session_date', '-session_time')
    readonly_fields = ('remaining_amount', 'receipt_number', 'issued_by') # جعل هذه الحقول للقراءة فقط

# ===========================================================================
# دمج Profile مع User في لوحة الإدارة
# ===========================================================================

# تعريف Inline لنموذج Profile
class ProfileInline(admin.StackedInline):
    model = Profile
    can_delete = False
    verbose_name_plural = 'الملف الشخصي'
    filter_horizontal = ('roles',)

# إعادة تسجيل نموذج User في لوحة الإدارة لإضافة ProfileInline
class UserAdmin(BaseUserAdmin):
    inlines = (ProfileInline,)

    def get_roles(self, obj):
        return ", ".join([role.name for role in obj.profile.roles.all()])
    get_roles.short_description = 'الأدوار'

    def get_list_display(self, request):
        return BaseUserAdmin.list_display + ('get_roles',)


# إلغاء تسجيل UserAdmin الأصلي وإعادة تسجيله بنسختنا المخصصة
admin.site.unregister(User)
admin.site.register(User, UserAdmin)

@admin.register(ImportantNote)
class ImportantNoteAdmin(admin.ModelAdmin):
    list_display = ('name', 'user', 'created_at')
    search_fields = ('name', 'content', 'user__username')


# تسجيل نموذج Booking (إذا كان موجودًا)
# @admin.register(Booking)
# class BookingAdmin(admin.ModelAdmin):
#     list_display = ('client', 'booking_date', 'booking_time', 'service_type', 'total_amount', 'paid_amount', 'status')
#     list_filter = ('status', 'booking_date', 'service_type')
#     search_fields = ('client__name', 'notes')
#     raw_id_fields = ('client',)
#     date_hierarchy = 'booking_date'
#     ordering = ('-booking_date', '-booking_time')